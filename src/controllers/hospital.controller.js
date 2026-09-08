const Hospital = require("../models/hospital.model");
const User = require("../models/user.model");

// GET /api/hospitals

const getHospitalsList = async (req, res) => {
  try {
    const hospitals = await Hospital.find().select("name city address").sort({ name: 1 });
    res.status(200).json({ count: hospitals.length, hospitals });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch hospitals", error: error.message });
  }
};

// GET /api/hospitals/:id/has-staff

const hospitalHasStaff = async (req, res) => {
  try {
    const { id } = req.params;
    const staffCount = await User.countDocuments({
      role: "staff",
      hospital: id,
      isApproved: true,
      isActive: true,
    });

    res.status(200).json({ hasStaff: staffCount > 0, staffCount });
  } catch (error) {
    res.status(500).json({ message: "Failed to check hospital staffing", error: error.message });
  }
};

module.exports = { getHospitalsList, hospitalHasStaff };