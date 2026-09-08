const express = require("express");
const {getEligibility,toggleAvailability,getDonationHistory,getMatchingRequests,respondToRequest} = require("../controllers/donor.controller");
const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/rolecheck");

const router = express.Router();

// Every donor route requires login AND the "donor" role
router.use(protect, authorize("donor"));

router.get("/eligibility", getEligibility);
router.patch("/availability", toggleAvailability);
router.get("/history", getDonationHistory);
router.get("/requests", getMatchingRequests);
router.patch("/requests/:id/respond", respondToRequest);

module.exports = router;