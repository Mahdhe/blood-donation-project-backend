const MIN_AGE = 18;
const MAX_AGE = 65;
const MIN_WEIGHT = 50;
const MIN_GAP_DAYS = 90;

const checkEligibility = ({ age, weight, lastDonationDate }) => {
  const reasons = [];

  if (age < MIN_AGE || age > MAX_AGE) {
    reasons.push(`Age must be between ${MIN_AGE} and ${MAX_AGE}`);
  }

  if (weight < MIN_WEIGHT) {
    reasons.push(`Weight must be at least ${MIN_WEIGHT}kg`);
  }

  if (lastDonationDate) {
    const daysSinceLastDonation =
      (Date.now() - new Date(lastDonationDate).getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceLastDonation < MIN_GAP_DAYS) {
      const daysLeft = Math.ceil(MIN_GAP_DAYS - daysSinceLastDonation);
      reasons.push(`Must wait ${daysLeft} more day(s) since last donation`);
    }
  }

  return { eligible: reasons.length === 0, reasons };
};

module.exports = { checkEligibility, MIN_AGE, MAX_AGE, MIN_WEIGHT, MIN_GAP_DAYS };