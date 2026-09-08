const mongoose = require("mongoose");

const campaignSchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    name: { type: String, required: true, trim: true },
    venue: { type: String, required: true, trim: true },
    bloodBank: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["Whole Blood", "Platelets"],
      default: "Whole Blood",
    },
    status: {
      type: String,
      enum: ["Upcoming", "Completed", "Cancelled"],
      default: "Upcoming",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Campaign", campaignSchema);