const mongoose = require("mongoose");

const hospitalSchema = new mongoose.Schema(
  {
    name: { 
        type: String, 
        required: true, 
        trim: true },
    address: { 
        type: String, 
        required: true },
    city: { 
        type: String, 
        required: true, 
        trim: true },
    pincode: { 
        type: String, 
        trim: true },
    contact: { 
        type: String, 
        required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Hospital", hospitalSchema);