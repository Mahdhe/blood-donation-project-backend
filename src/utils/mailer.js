const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: false, // true for port 465, false for other ports like 587
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

/**
 * Sends an email. Failures are logged but never thrown, so a mail
 * outage never breaks the core request/donation flow.
 */
const sendEmail = async ({ to, subject, html }) => {
  try {
    await transporter.sendMail({
      from: `"Blood Donation System" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    });
    console.log(`Email sent successfully to ${to}`);
  } catch (error) {
    console.error(`Email failed to send to ${to}:`, error.message);
  }
};

const sendMatchingRequestEmail = (donorEmail, request) => {
  return sendEmail({
    to: donorEmail,
    subject: `Blood Request Match: ${request.bloodGroup} needed`,
    html: `
      <p>Hello,</p>
      <p>A ${request.urgency === "urgent" ? "<strong>URGENT</strong>" : ""} 
      request for <strong>${request.bloodGroup}</strong> blood 
      (${request.unitsNeeded} unit(s)) matches your profile.</p>
      <p>Please log in to the Blood Donation System to accept or decline this request.</p>
    `,
  });
};

const sendStatusChangeEmail = (recipientEmail, request) => {
  return sendEmail({
    to: recipientEmail,
    subject: `Your Blood Request is now: ${request.status}`,
    html: `
      <p>Hello,</p>
      <p>Your blood request for <strong>${request.bloodGroup}</strong> 
      (${request.unitsNeeded} unit(s)) has been updated to status: 
      <strong>${request.status}</strong>.</p>
      <p>Log in to the Blood Donation System for more details.</p>
    `,
  });
};

module.exports = { sendEmail, sendMatchingRequestEmail, sendStatusChangeEmail };