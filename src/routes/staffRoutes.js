const express = require("express");
const {
  getInventory,
  getLowStock,
  updateInventory,
  getRequests,
  fulfillRequest,
  recordDonation,
} = require("../controllers/staff.controller");
const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/rolecheck");

const router = express.Router();

// Every staff route requires login AND the "staff" role
router.use(protect, authorize("staff"));

router.get("/inventory", getInventory);
router.get("/inventory/low-stock", getLowStock);
router.patch("/inventory", updateInventory);

router.get("/requests", getRequests);
router.patch("/requests/:id/fulfill", fulfillRequest);

router.post("/donations", recordDonation);

module.exports = router;