import { describe, expect, it, vi } from "vitest";
import { withSerializationRetry } from "../src/lib/transaction-retry.js";

describe("serializable transaction retry", () => {
  it("retries transient write conflicts and returns a later success", async () => {
    const operation = vi
      .fn()
      .mockRejectedValueOnce({ code: "P2034" })
      .mockResolvedValueOnce("committed");

    await expect(withSerializationRetry(operation)).resolves.toBe("committed");
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it("does not retry unrelated database errors", async () => {
    const error = { code: "P2002" };
    const operation = vi.fn().mockRejectedValue(error);

    await expect(withSerializationRetry(operation)).rejects.toBe(error);
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("surfaces a conflict after the retry limit", async () => {
    const error = { code: "P2034" };
    const operation = vi.fn().mockRejectedValue(error);

    await expect(withSerializationRetry(operation, 2)).rejects.toBe(error);
    expect(operation).toHaveBeenCalledTimes(2);
  });
});
