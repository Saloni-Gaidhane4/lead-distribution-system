import { describe, expect, it } from "vitest";
import crypto from "node:crypto";
import { verifyRazorpaySignature } from "../src/lib/razorpay.js";

describe("Razorpay signature verification", () => {
  it("accepts a valid signature", () => {
    const value = "order_test|payment_test";
    const secret = "test-secret";
    const signature = crypto
      .createHmac("sha256", secret)
      .update(value)
      .digest("hex");

    expect(
      verifyRazorpaySignature(value, signature, secret)
    ).toBe(true);
  });

  it("rejects an invalid signature", () => {
    expect(
      verifyRazorpaySignature(
        "order_test|payment_test",
        "invalid",
        "test-secret"
      )
    ).toBe(false);
  });
});
