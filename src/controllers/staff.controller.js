const Inventory = require("../models/inventory.model");
const BloodRequest = require("../models/bloodRequest.model");
const DonationRecord = require("../models/donationRecord.model");
const DonorProfile = require("../models/donorProfile.model");
const User = require("../models/user.model");
const { BLOOD_GROUPS } = require("../models/donorProfile.model");
const { sendStatusChangeEmail } = require("../utils/mailer");

const LOW_STOCK_THRESHOLD = 5;

/**
 * Small helper: staff members are tied to one hospital (User.hospital).
 * Every staff route needs this, so it's centralized here.
 */
const requireStaffHospital = (req, res) => {
  if (!req.user.hospital) {
    res.status(400).json({
      message: "Your staff account is not linked to a hospital yet. Contact an admin.",
    });
    return null;
  }
  return req.user.hospital;
};

/**
 * @route   GET /api/staff/inventory
 * @desc    View all blood group stock levels for the staff's own hospital
 * @access  Private (staff only)
 */
const getInventory = async (req, res) => {
  try {
    const hospitalId = requireStaffHospital(req, res);
    if (!hospitalId) return;

    const inventory = await Inventory.find({ hospital: hospitalId }).sort({ bloodGroup: 1 });

    // Include blood groups that have no Inventory document yet, shown as 0 units
    const existingGroups = inventory.map((i) => i.bloodGroup);
    const missingGroups = BLOOD_GROUPS.filter((g) => !existingGroups.includes(g));

    const fullInventory = [
      ...inventory.map((i) => ({
        bloodGroup: i.bloodGroup,
        units: i.units,
        lowStock: i.units < LOW_STOCK_THRESHOLD,
      })),
      ...missingGroups.map((g) => ({ bloodGroup: g, units: 0, lowStock: true })),
    ].sort((a, b) => a.bloodGroup.localeCompare(b.bloodGroup));

    res.status(200).json({ inventory: fullInventory });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch inventory", error: error.message });
  }
};

/**
 * @route   GET /api/staff/inventory/low-stock
 * @desc    Only blood groups below the low-stock threshold (<5 units)
 * @access  Private (staff only)
 */
const getLowStock = async (req, res) => {
  try {
    const hospitalId = requireStaffHospital(req, res);
    if (!hospitalId) return;

    const inventory = await Inventory.find({
      hospital: hospitalId,
      units: { $lt: LOW_STOCK_THRESHOLD },
    }).sort({ units: 1 });

    const existingGroups = inventory.map((i) => i.bloodGroup);
    const missingGroups = BLOOD_GROUPS.filter((g) => !existingGroups.includes(g));

    const lowStock = [
      ...inventory.map((i) => ({ bloodGroup: i.bloodGroup, units: i.units })),
      ...missingGroups.map((g) => ({ bloodGroup: g, units: 0 })),
    ];

    res.status(200).json({ threshold: LOW_STOCK_THRESHOLD, count: lowStock.length, lowStock });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch low stock report", error: error.message });
  }
};

/**
 * @route   PATCH /api/staff/inventory
 * @desc    Add or deduct units for a blood group at the staff's hospital
 *          Body: { bloodGroup, units, action: "add" | "deduct" }
 * @access  Private (staff only)
 */
const updateInventory = async (req, res) => {
  try {
    const hospitalId = requireStaffHospital(req, res);
    if (!hospitalId) return;

    const { bloodGroup, units, action } = req.body;

    if (!bloodGroup || !units || !["add", "deduct"].includes(action)) {
      return res.status(400).json({
        message: "bloodGroup, units, and action ('add' or 'deduct') are required",
      });
    }

    if (units <= 0) {
      return res.status(400).json({ message: "units must be a positive number" });
    }

    let inventory = await Inventory.findOne({ hospital: hospitalId, bloodGroup });

    if (!inventory) {
      if (action === "deduct") {
        return res.status(400).json({ message: "Cannot deduct - no stock exists for this blood group yet" });
      }
      inventory = await Inventory.create({ hospital: hospitalId, bloodGroup, units: 0 });
    }

    if (action === "deduct" && inventory.units < units) {
      return res.status(400).json({
        message: `Cannot deduct ${units} units - only ${inventory.units} available`,
      });
    }

    inventory.units = action === "add" ? inventory.units + units : inventory.units - units;
    await inventory.save();

    res.status(200).json({
      message: `${units} unit(s) ${action === "add" ? "added to" : "deducted from"} ${bloodGroup} stock`,
      inventory,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to update inventory", error: error.message });
  }
};

/**
 * @route   GET /api/staff/requests?status=pending
 * @desc    View blood requests raised for the staff's own hospital.
 *          status query param is optional (pending/accepted/fulfilled/cancelled)
 * @access  Private (staff only)
 */
const getRequests = async (req, res) => {
  try {
    const hospitalId = requireStaffHospital(req, res);
    if (!hospitalId) return;

    const { status } = req.query;
    const filter = { hospital: hospitalId };
    if (status) filter.status = status;

    const requests = await BloodRequest.find(filter)
      .populate("recipient", "name phone city")
      .populate("acceptedBy", "name phone")
      .sort({ urgency: -1, createdAt: -1 });

    res.status(200).json({ count: requests.length, requests });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch requests", error: error.message });
  }
};

/**
 * @route   PATCH /api/staff/requests/:id/fulfill
 * @desc    Verify stock is available and mark a request as fulfilled.
 *          Deducts the required units from inventory and emails the recipient.
 * @access  Private (staff only)
 */
const fulfillRequest = async (req, res) => {
  try {
    const hospitalId = requireStaffHospital(req, res);
    if (!hospitalId) return;

    const { id } = req.params;

    const request = await BloodRequest.findOne({ _id: id, hospital: hospitalId }).populate(
      "recipient",
      "name email"
    );

    if (!request) {
      return res.status(404).json({ message: "Request not found at your hospital" });
    }

    if (["fulfilled", "cancelled"].includes(request.status)) {
      return res.status(400).json({ message: `This request is already '${request.status}'` });
    }

    const inventory = await Inventory.findOne({ hospital: hospitalId, bloodGroup: request.bloodGroup });

    if (!inventory || inventory.units < request.unitsNeeded) {
      return res.status(400).json({
        message: `Insufficient stock: need ${request.unitsNeeded} unit(s) of ${request.bloodGroup}, have ${inventory?.units || 0}`,
      });
    }

    // Deduct stock and mark fulfilled
    inventory.units -= request.unitsNeeded;
    await inventory.save();

    request.status = "fulfilled";
    await request.save();

    if (request.recipient?.email) {
      await sendStatusChangeEmail(request.recipient.email, request);
    }

    res.status(200).json({ message: "Request marked as fulfilled", request, inventory });
  } catch (error) {
    res.status(500).json({ message: "Failed to fulfill request", error: error.message });
  }
};

/**
 * @route   POST /api/staff/donations
 * @desc    Record a completed donation. Updates the donor's history
 *          (DonationRecord), their DonorProfile.lastDonationDate, and
 *          adds the donated units to the staff's hospital inventory.
 *          Body: { donorEmail, bloodGroup, unitsDonated, relatedRequest? }
 * @access  Private (staff only)
 */
const recordDonation = async (req, res) => {
  try {
    const hospitalId = requireStaffHospital(req, res);
    if (!hospitalId) return;

    const { donorEmail, bloodGroup, unitsDonated, relatedRequest } = req.body;

    if (!donorEmail || !bloodGroup || !unitsDonated) {
      return res.status(400).json({
        message: "donorEmail, bloodGroup, and unitsDonated are required",
      });
    }

    const donorUser = await User.findOne({ email: donorEmail, role: "donor" });
    if (!donorUser) {
      return res.status(404).json({ message: "No donor found with that email" });
    }

    const donorProfile = await DonorProfile.findOne({ user: donorUser._id });
    if (!donorProfile) {
      return res.status(404).json({ message: "Donor profile not found" });
    }

    // 1. Create the donation history record
    const donationRecord = await DonationRecord.create({
      donor: donorUser._id,
      hospital: hospitalId,
      bloodGroup,
      unitsDonated,
      relatedRequest: relatedRequest || null,
      recordedBy: req.user._id,
    });

    // 2. Update the donor's lastDonationDate (starts their 90-day cooldown)
    donorProfile.lastDonationDate = new Date();
    await donorProfile.save();

    // 3. Add the donated units to this hospital's inventory
    let inventory = await Inventory.findOne({ hospital: hospitalId, bloodGroup });
    if (!inventory) {
      inventory = await Inventory.create({ hospital: hospitalId, bloodGroup, units: 0 });
    }
    inventory.units += unitsDonated;
    await inventory.save();

    res.status(201).json({
      message: "Donation recorded successfully",
      donationRecord,
      updatedInventory: inventory,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to record donation", error: error.message });
  }
};

module.exports = {
  getInventory,
  getLowStock,
  updateInventory,
  getRequests,
  fulfillRequest,
  recordDonation,
};