const express = require("express");
const { getHospitalsList, hospitalHasStaff } = require("../controllers/hospital.controller");
const protect = require("../middleware/auth.middleware");

const router = express.Router();

router.get("/", getHospitalsList);
router.get("/", protect, getHospitalsList);
router.get("/:id/has-staff", protect, hospitalHasStaff);

module.exports = router;