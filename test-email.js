require("dotenv").config();
const { sendEmail } = require("./src/utils/mailer");

sendEmail({
  to: "adhibfs5587@gmail.com", // send to yourself to verify
  subject: "Test Email from Blood Donation System",
  html: "<p>If you see this, your mailer is working correctly.</p>",
}).then(() => console.log("Test finished - check your inbox"));