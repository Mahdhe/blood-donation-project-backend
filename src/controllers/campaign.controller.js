const Campaign = require("../models/campaign.model");

/**
 * @route   GET /api/campaigns
 * @desc    Public list of all campaigns (for the marketing site's Campaigns page)
 * @access  Public
 */
const getCampaigns = async (req, res) => {
  try {
    const campaigns = await Campaign.find().sort({ date: -1 });
    res.status(200).json({ count: campaigns.length, campaigns });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch campaigns", error: error.message });
  }
};

/**
 * @route   POST /api/admin/campaigns
 * @access  Private (admin only)
 */
const createCampaign = async (req, res) => {
  try {
    const { date, name, venue, bloodBank, district, type, status } = req.body;

    if (!date || !name || !venue || !bloodBank || !district) {
      return res.status(400).json({
        message: "date, name, venue, bloodBank, and district are required",
      });
    }

    const campaign = await Campaign.create({ date, name, venue, bloodBank, district, type, status });
    res.status(201).json({ message: "Campaign created successfully", campaign });
  } catch (error) {
    res.status(500).json({ message: "Failed to create campaign", error: error.message });
  }
};

/**
 * @route   PUT /api/admin/campaigns/:id
 * @access  Private (admin only)
 */
const updateCampaign = async (req, res) => {
  try {
    const { id } = req.params;
    const { date, name, venue, bloodBank, district, type, status } = req.body;

    const updatableFields = {};
    if (date !== undefined) updatableFields.date = date;
    if (name !== undefined) updatableFields.name = name;
    if (venue !== undefined) updatableFields.venue = venue;
    if (bloodBank !== undefined) updatableFields.bloodBank = bloodBank;
    if (district !== undefined) updatableFields.district = district;
    if (type !== undefined) updatableFields.type = type;
    if (status !== undefined) updatableFields.status = status;

    const campaign = await Campaign.findByIdAndUpdate(
      id,
      { $set: updatableFields },
      { new: true, runValidators: true }
    );

    if (!campaign) {
      return res.status(404).json({ message: "Campaign not found" });
    }

    res.status(200).json({ message: "Campaign updated successfully", campaign });
  } catch (error) {
    res.status(500).json({ message: "Failed to update campaign", error: error.message });
  }
};

/**
 * @route   DELETE /api/admin/campaigns/:id
 * @access  Private (admin only)
 */
const deleteCampaign = async (req, res) => {
  try {
    const { id } = req.params;
    const campaign = await Campaign.findByIdAndDelete(id);

    if (!campaign) {
      return res.status(404).json({ message: "Campaign not found" });
    }

    res.status(200).json({ message: "Campaign deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete campaign", error: error.message });
  }
};

module.exports = { getCampaigns, createCampaign, updateCampaign, deleteCampaign };