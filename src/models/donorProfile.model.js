const mongoose = require("mongoose");

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const donorProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
    },
    age: {
      type: Number,
      required: true,
      min: 18,
      max: 65,
    },
    weight: {
      type: Number, // in kg
      required: true,
      min: 50,
    },
    lastDonationDate: {
      type: Date,
      default: null, 
    },
    isAvailable: {
      type: Boolean,
      default: true, 
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("DonorProfile", donorProfileSchema);
module.exports.BLOOD_GROUPS = BLOOD_GROUPS;