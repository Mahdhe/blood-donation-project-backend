const User = require("../models/user.model");
const Hospital = require("../models/hospital.model");
const Inventory = require("../models/inventory.model");
const BloodRequest = require("../models/bloodRequest.model");
const DonorProfile = require("../models/donorProfile.model");

// ───────────── USER MANAGEMENT ─────────────

const getAllUsers = async (req, res) => {
  try {
    const { role } = req.query;
    const filter = role ? { role } : {};

    const users = await User.find(filter).populate("hospital", "name city").sort({ createdAt: -1 });

    res.status(200).json({ count: users.length, users });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch users", error: error.message });
  }
};

const toggleBlockUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({ message: "isActive must be true or false" });
    }

    if (id === req.user._id.toString()) {
      return res.status(400).json({ message: "You cannot block your own admin account" });
    }

    const user = await User.findByIdAndUpdate(id, { $set: { isActive } }, { new: true });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json({
      message: `User '${user.email}' has been ${isActive ? "unblocked" : "blocked"}`,
      user,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to update user status", error: error.message });
  }
};

const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (id === req.user._id.toString()) {
      return res.status(400).json({ message: "You cannot delete your own admin account" });
    }

    const userToDelete = await User.findById(id);
    if (!userToDelete) {
      return res.status(404).json({ message: "User not found" });
    }

    await User.findByIdAndDelete(id);

    res.status(200).json({ message: `User '${userToDelete.email}' deleted successfully` });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete user", error: error.message });
  }
};

// ───────────── STAFF APPROVAL ─────────────

const getPendingStaff = async (req, res) => {
  try {
    const pendingStaff = await User.find({ role: "staff", isApproved: false }).populate(
      "hospital",
      "name city"
    );

    res.status(200).json({ count: pendingStaff.length, pendingStaff });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch pending staff", error: error.message });
  }
};

const approveStaff = async (req, res) => {
  try {
    const { id } = req.params;

    const staffUser = await User.findOne({ _id: id, role: "staff" });
    if (!staffUser) {
      return res.status(404).json({ message: "Staff user not found" });
    }

    staffUser.isApproved = true;
    await staffUser.save();

    res.status(200).json({ message: `Staff account '${staffUser.email}' approved`, user: staffUser });
  } catch (error) {
    res.status(500).json({ message: "Failed to approve staff account", error: error.message });
  }
};

// ───────────── HOSPITAL MANAGEMENT ─────────────

const getHospitals = async (req, res) => {
  try {
    const hospitals = await Hospital.find().sort({ name: 1 });
    res.status(200).json({ count: hospitals.length, hospitals });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch hospitals", error: error.message });
  }
};

const createHospital = async (req, res) => {
  try {
    const { name, address, city, pincode, contact } = req.body;

    if (!name || !city) {
      return res.status(400).json({ message: "name and city are required" });
    }

    const hospital = await Hospital.create({ name, address, city, pincode, contact });

    res.status(201).json({ message: "Hospital created successfully", hospital });
  } catch (error) {
    res.status(500).json({ message: "Failed to create hospital", error: error.message });
  }
};

const updateHospital = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, address, city, pincode, contact } = req.body;

    const updatableFields = {};
    if (name !== undefined) updatableFields.name = name;
    if (address !== undefined) updatableFields.address = address;
    if (city !== undefined) updatableFields.city = city;
    if (pincode !== undefined) updatableFields.pincode = pincode;
    if (contact !== undefined) updatableFields.contact = contact;

    const hospital = await Hospital.findByIdAndUpdate(
      id,
      { $set: updatableFields },
      { new: true, runValidators: true }
    );

    if (!hospital) {
      return res.status(404).json({ message: "Hospital not found" });
    }

    res.status(200).json({ message: "Hospital updated successfully", hospital });
  } catch (error) {
    res.status(500).json({ message: "Failed to update hospital", error: error.message });
  }
};

// ───────────── DASHBOARD ─────────────

const getDashboard = async (req, res) => {
  try {
    const [totalDonors, totalRecipients, totalStaff, totalHospitals] = await Promise.all([
      User.countDocuments({ role: "donor" }),
      User.countDocuments({ role: "recipient" }),
      User.countDocuments({ role: "staff" }),
      Hospital.countDocuments(),
    ]);

    const requestStatusCounts = await BloodRequest.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const requestsByStatus = { pending: 0, accepted: 0, fulfilled: 0, cancelled: 0 };
    requestStatusCounts.forEach((entry) => {
      requestsByStatus[entry._id] = entry.count;
    });
    const totalRequests = Object.values(requestsByStatus).reduce((sum, n) => sum + n, 0);

    const stockByBloodGroup = await Inventory.aggregate([
      { $group: { _id: "$bloodGroup", totalUnits: { $sum: "$units" } } },
      { $sort: { _id: 1 } },
    ]);

    const availableDonorsCount = await DonorProfile.countDocuments({ isAvailable: true });

    res.status(200).json({
      userCounts: { totalDonors, totalRecipients, totalStaff, totalHospitals },
      availableDonorsCount,
      totalRequests,
      requestsByStatus,
      stockByBloodGroup: stockByBloodGroup.map((s) => ({ bloodGroup: s._id, totalUnits: s.totalUnits })),
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to build dashboard", error: error.message });
  }
};

module.exports = {getAllUsers,toggleBlockUser,deleteUser,getPendingStaff,approveStaff,getHospitals,createHospital,updateHospital,getDashboard};