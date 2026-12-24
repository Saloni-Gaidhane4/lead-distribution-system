import crypto from "node:crypto";

export function verifyRazorpaySignature(value, signature, secret) {
  if (!value || !signature || !secret) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(value)
    .digest("hex");

  const supplied = Buffer.from(signature);
  const calculated = Buffer.from(expected);

  return (
    supplied.length === calculated.length &&
    crypto.timingSafeEqual(supplied, calculated)
  );
}
