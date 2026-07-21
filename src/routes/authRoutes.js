const express = require("express");
const {register,login,getMe,getProfile,updateProfile,logout,deleteUser} = require("../controllers/auth.controller");
const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/rolecheck");

const router = express.Router();

// Public routes
router.post("/register", register);
router.post("/login", login);

// Private routes (any authenticated role)
router.get("/me", protect, getMe);
router.get("/profile", protect, getProfile);
router.put("/profile", protect, updateProfile);
router.post("/logout", protect, logout);
router.delete("/users/:id", protect, authorize("admin"), deleteUser);

module.exports = router;