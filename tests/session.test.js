import { beforeAll, describe, expect, it } from "vitest";
import {
  createSessionToken,
  verifySessionToken,
} from "../src/lib/session.js";

beforeAll(() => {
  process.env.SESSION_SECRET =
    "test-session-secret-that-is-long-enough-for-hmac";
});

describe("provider session tokens", () => {
  it("creates and verifies a provider session", async () => {
    const token = await createSessionToken(
      "provider-test-id",
      "PROVIDER"
    );
    const session = await verifySessionToken(token);

    expect(session).toMatchObject({
      providerId: "provider-test-id",
      role: "PROVIDER",
    });
  });

  it("rejects a modified session token", async () => {
    const token = await createSessionToken("provider-test-id", "ADMIN");
    const modified = `${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`;

    expect(await verifySessionToken(modified)).toBeNull();
  });

  it("rejects malformed and missing tokens", async () => {
    expect(await verifySessionToken()).toBeNull();
    expect(await verifySessionToken("not-a-session")).toBeNull();
  });
});
