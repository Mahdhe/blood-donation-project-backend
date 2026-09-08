const User = require("../models/user.model");
const DonorProfile = require("../models/donorProfile.model");
const generateToken = require("../utils/generateToken");
const { hashPassword, comparePassword } = require("../utils/auth.utils");

// POST /api/auth/register
const register = async (req, res) => {
  try {
    const { name, email, password, role, phone, city, pincode, hospital } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({ message: "Name, email, password, and role are required" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "Email already registered" });
    }

    // Hash raw password
    const hashedPassword = await hashPassword(password);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role,
      phone,
      city,
      pincode,
      hospital: role === "staff" ? hospital : undefined,
      isApproved: role === "staff" ? false : true,
    });

    if (role === "donor") {
      const { bloodGroup, age, weight } = req.body;
      if (!bloodGroup || !age || !weight) {
        await User.findByIdAndDelete(user._id);
        return res.status(400).json({
          message: "bloodGroup, age, and weight are required for donor registration",
        });
      }
      await DonorProfile.create({ user: user._id, bloodGroup, age, weight });
    }

        if (role === "staff") {
      return res.status(201).json({
        message: "Staff registration submitted. An admin must approve your account before you can log in.",
        user: { id: user._id, name: user.name, email: user.email, role: user.role },
      });
    }

    const token = generateToken(user._id, user.role);

    res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, city: user.city },
    });
  } catch (error) {
    res.status(500).json({ message: "Registration failed", error: error.message });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: "Account has been deactivated. Contact admin." });
    }

        if (user.role === "staff" && !user.isApproved) {
      return res.status(403).json({ message: "Your staff account is pending admin approval." });
    }

    const isMatch = await comparePassword(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = generateToken(user._id, user.role);

    res.status(200).json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, city: user.city },
    });
  } catch (error) {
    res.status(500).json({ message: "Login failed", error: error.message });
  }
};

// GET /api/auth/me
const getMe = async (req, res) => {
  res.status(200).json({ user: req.user });
};

// GET /api/auth/profile
const getProfile = async (req, res) => {
  try {
    res.status(200).json({ user: req.user });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch profile", error: error.message });
  }
};

// PUT /api/auth/profile
const updateProfile = async (req, res) => {
  try {
    const { name, phone, city, pincode } = req.body;

    const updatableFields = {};
    if (name !== undefined) updatableFields.name = name;
    if (phone !== undefined) updatableFields.phone = phone;
    if (city !== undefined) updatableFields.city = city;
    if (pincode !== undefined) updatableFields.pincode = pincode;

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updatableFields },
      { new: true, runValidators: true }
    );

    res.status(200).json({ message: "Profile updated successfully", user: updatedUser });
  } catch (error) {
    res.status(500).json({ message: "Profile update failed", error: error.message });
  }
};

// POST /api/auth/logout
const logout = async (req, res) => {
  res.status(200).json({ message: "Logged out successfully" });
};

//DELETE /api/auth/users/:id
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
module.exports = { register, login, getMe, getProfile, updateProfile, logout,deleteUser };