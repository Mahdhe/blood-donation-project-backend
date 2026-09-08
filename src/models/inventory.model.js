const mongoose = require("mongoose");
const { BLOOD_GROUPS } = require("./donorProfile.model");

const inventorySchema = new mongoose.Schema(
  {
    hospital: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
    },
    units: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

// One inventory document per hospital+bloodGroup combination
inventorySchema.index({ hospital: 1, bloodGroup: 1 }, { unique: true });

module.exports = mongoose.model("Inventory", inventorySchema);