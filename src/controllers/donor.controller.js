const DonorProfile = require("../models/donorProfile.model");
const BloodRequest = require("../models/bloodRequest.model");
const DonationRecord = require("../models/donationRecord.model");
const { checkEligibility } = require("../utils/eligibilityCheck");
const { sendStatusChangeEmail } = require("../utils/mailer");

const getOwnDonorProfile = async (userId) => {
  return DonorProfile.findOne({ user: userId });
};

/**
 * @route   GET /api/donor/eligibility
 * @access  Private (donor only)
 */
const getEligibility = async (req, res) => {
  try {
    const profile = await getOwnDonorProfile(req.user._id);
    if (!profile) {
      return res.status(404).json({ message: "Donor profile not found" });
    }

    const result = checkEligibility({
      age: profile.age,
      weight: profile.weight,
      lastDonationDate: profile.lastDonationDate,
    });

    res.status(200).json({
      eligible: result.eligible,
      reasons: result.reasons,
      profile: {
        bloodGroup: profile.bloodGroup,
        age: profile.age,
        weight: profile.weight,
        lastDonationDate: profile.lastDonationDate,
        isAvailable: profile.isAvailable,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to check eligibility", error: error.message });
  }
};

/**
 * @route   PATCH /api/donor/availability
 * Body: { isAvailable: true | false }
 * @access  Private (donor only)
 */
const toggleAvailability = async (req, res) => {
  try {
    const { isAvailable } = req.body;

    if (typeof isAvailable !== "boolean") {
      return res.status(400).json({ message: "isAvailable must be true or false" });
    }

    const profile = await DonorProfile.findOneAndUpdate(
      { user: req.user._id },
      { $set: { isAvailable } },
      { new: true }
    );

    if (!profile) {
      return res.status(404).json({ message: "Donor profile not found" });
    }

    res.status(200).json({
      message: `You are now marked as ${isAvailable ? "available" : "unavailable"} to donate`,
      profile,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to update availability", error: error.message });
  }
};

/**
 * @route   GET /api/donor/history
 * @access  Private (donor only)
 */
const getDonationHistory = async (req, res) => {
  try {
    const history = await DonationRecord.find({ donor: req.user._id })
      .populate("hospital", "name city")
      .sort({ date: -1 });

    res.status(200).json({ count: history.length, history });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch donation history", error: error.message });
  }
};

/**
 * @route   GET /api/donor/requests
 * @desc    Matching requests by bloodGroup, excluding ones this donor declined
 * @access  Private (donor only)
 */
const getMatchingRequests = async (req, res) => {
  try {
    const profile = await getOwnDonorProfile(req.user._id);
    if (!profile) {
      return res.status(404).json({ message: "Donor profile not found" });
    }

    const matchingRequests = await BloodRequest.find({
      bloodGroup: profile.bloodGroup,
      status: "pending",
      declinedBy: { $ne: req.user._id },
    })
      .populate("hospital", "name city address")
      .populate("recipient", "name city")
      .sort({ urgency: -1, createdAt: -1 });

    res.status(200).json({ count: matchingRequests.length, requests: matchingRequests });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch matching requests", error: error.message });
  }
};

/**
 * @route   PATCH /api/donor/requests/:id/respond
 * Body: { action: "accept" | "decline" }
 * @access  Private (donor only)
 */
const respondToRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body;

    if (!["accept", "decline"].includes(action)) {
      return res.status(400).json({ message: "action must be 'accept' or 'decline'" });
    }

    const request = await BloodRequest.findById(id).populate("recipient", "name email");
    if (!request) {
      return res.status(404).json({ message: "Blood request not found" });
    }

    if (request.status !== "pending") {
      return res.status(400).json({ message: `This request is already '${request.status}'` });
    }

    if (action === "decline") {
      if (!request.declinedBy.includes(req.user._id)) {
        request.declinedBy.push(req.user._id);
        await request.save();
      }
      return res.status(200).json({ message: "Request declined" });
    }

    // action === "accept"
    const profile = await getOwnDonorProfile(req.user._id);
    const eligibility = checkEligibility({
      age: profile.age,
      weight: profile.weight,
      lastDonationDate: profile.lastDonationDate,
    });

    if (!eligibility.eligible) {
      return res.status(400).json({
        message: "You are not currently eligible to donate",
        reasons: eligibility.reasons,
      });
    }

    request.status = "accepted";
    request.acceptedBy = req.user._id;
    await request.save();

    if (request.recipient?.email) {
      await sendStatusChangeEmail(request.recipient.email, request);
    }

    res.status(200).json({ message: "Request accepted successfully", request });
  } catch (error) {
    res.status(500).json({ message: "Failed to respond to request", error: error.message });
  }
};

module.exports = {
  getEligibility,
  toggleAvailability,
  getDonationHistory,
  getMatchingRequests,
  respondToRequest,
};