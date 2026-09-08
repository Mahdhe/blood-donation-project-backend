const express = require("express");
const {searchDonors,createRequest,getMyRequests,cancelRequest,} = require("../controllers/recipient.controller");
const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/rolecheck");

const router = express.Router();

router.use(protect, authorize("recipient"));

router.get("/donors/search", searchDonors);
router.post("/requests", createRequest);
router.get("/requests", getMyRequests);
router.patch("/requests/cancel/:id", cancelRequest);

module.exports = router;