const express = require("express");
const {getAllUsers,toggleBlockUser,deleteUser,getPendingStaff,approveStaff,getHospitals,createHospital,updateHospital,getDashboard,} = require("../controllers/admin.controller");
const {createCampaign,updateCampaign,deleteCampaign,} = require("../controllers/campaign.controller"); 
const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/rolecheck");

const router = express.Router();

router.use(protect, authorize("admin"));

// User management
router.get("/users", getAllUsers);
router.patch("/users/block/:id", toggleBlockUser);
router.delete("/users/:id", deleteUser);

// Staff approval gatekeeping
router.get("/staff/pending", getPendingStaff);
router.patch("/staff/approve/:id", approveStaff);

// Hospital / blood bank management
router.get("/hospitals", getHospitals);
router.post("/hospitals", createHospital);
router.put("/hospitals/:id", updateHospital);

// Dashboard
router.get("/dashboard", getDashboard);

// Campaign management
router.post("/campaigns", createCampaign);
router.put("/campaigns/:id", updateCampaign);
router.delete("/campaigns/:id", deleteCampaign);


module.exports = router;