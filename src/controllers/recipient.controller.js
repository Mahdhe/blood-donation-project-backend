const DonorProfile = require("../models/donorProfile.model");
const BloodRequest = require("../models/bloodRequest.model");
const Hospital = require("../models/hospital.model");
const { sendMatchingRequestEmail } = require("../utils/mailer");

/**
 * @route   GET /api/recipient/donors/search?bloodGroup=O+&city=Kandy
 * @access  Private (recipient only)
 */
const searchDonors = async (req, res) => {
  try {
    const { bloodGroup, city } = req.query;

    if (!bloodGroup) {
      return res.status(400).json({ message: "bloodGroup query parameter is required" });
    }

    const donorProfiles = await DonorProfile.find({
      bloodGroup,
      isAvailable: true,
    }).populate({
      path: "user",
      select: "name phone city pincode",
      match: city ? { city: new RegExp(`^${city}$`, "i") } : {},
    });

    const donors = donorProfiles
      .filter((profile) => profile.user)
      .map((profile) => ({
        donorId: profile.user._id,
        name: profile.user.name,
        phone: profile.user.phone,
        city: profile.user.city,
        pincode: profile.user.pincode,
        bloodGroup: profile.bloodGroup,
      }));

    res.status(200).json({ count: donors.length, donors });
  } catch (error) {
    res.status(500).json({ message: "Failed to search donors", error: error.message });
  }
};

/**
 * @route   POST /api/recipient/requests
 * Body: { bloodGroup, unitsNeeded, urgency, hospitalName, reason }
 * @access  Private (recipient only)
 */
const createRequest = async (req, res) => {
  try {
    const { bloodGroup, unitsNeeded, urgency, hospitalId, reason } = req.body;

    if (!bloodGroup || !unitsNeeded || !hospitalId) {
      return res.status(400).json({
        message: "bloodGroup, unitsNeeded, and hospitalId are required",
      });
    }

    const hospital = await Hospital.findById(hospitalId);
    if (!hospital) {
      return res.status(400).json({
        message: "Invalid hospital selected. Choose one from GET /api/hospitals.",
      });
    }

    const request = await BloodRequest.create({
      recipient: req.user._id,
      bloodGroup,
      unitsNeeded,
      urgency: urgency === "urgent" ? "urgent" : "normal",
      hospital: hospital._id,
      reason,
    });

    const matchingDonors = await DonorProfile.find({
      bloodGroup,
      isAvailable: true,
    }).populate("user", "name email");

    await Promise.all(
      matchingDonors
        .filter((profile) => profile.user?.email)
        .map((profile) => sendMatchingRequestEmail(profile.user.email, request))
    );

    const populatedRequest = await request.populate("hospital", "name city");

    res.status(201).json({
      message: "Blood request raised successfully",
      notifiedDonors: matchingDonors.length,
      request: populatedRequest,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to create blood request", error: error.message });
  }
};  

/**
 * @route   GET /api/recipient/requests
 * @access  Private (recipient only)
 */
const getMyRequests = async (req, res) => {
  try {
    const requests = await BloodRequest.find({ recipient: req.user._id })
      .populate("hospital", "name city address")
      .populate("acceptedBy", "name phone")
      .sort({ createdAt: -1 });

    res.status(200).json({ count: requests.length, requests });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch your requests", error: error.message });
  }
};

/**
 * @route   PATCH /api/recipient/requests/:id/cancel
 * @access  Private (recipient only)
 */
const cancelRequest = async (req, res) => {
  try {
    const { id } = req.params;

    const request = await BloodRequest.findOne({ _id: id, recipient: req.user._id });
    if (!request) {
      return res.status(404).json({ message: "Request not found" });
    }

    if (request.status !== "pending") {
      return res.status(400).json({
        message: `Only pending requests can be cancelled (this one is '${request.status}')`,
      });
    }

    request.status = "cancelled";
    await request.save();

    res.status(200).json({ message: "Request cancelled", request });
  } catch (error) {
    res.status(500).json({ message: "Failed to cancel request", error: error.message });
  }
};

module.exports = { searchDonors, createRequest, getMyRequests, cancelRequest };