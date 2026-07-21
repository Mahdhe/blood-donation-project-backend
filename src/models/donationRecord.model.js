const mongoose = require("mongoose");

const donationRecordSchema = new mongoose.Schema(
  {
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    hospital: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
    },
    bloodGroup: {
      type: String,
      required: true,
    },
    unitsDonated: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
    },
    date: {
      type: Date,
      default: Date.now,
    },
    relatedRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BloodRequest",
      default: null,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", // staff member who recorded it
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("DonationRecord", donationRecordSchema);