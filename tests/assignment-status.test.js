import { describe, expect, it } from "vitest";
import { canTransitionAssignmentStatus } from "../src/lib/assignment-status.js";

describe("assignment status transitions", () => {
  it("allows pending leads to be accepted", () => {
    expect(canTransitionAssignmentStatus("PENDING", "ACCEPTED")).toBe(true);
  });

  it("allows accepted leads to be completed", () => {
    expect(canTransitionAssignmentStatus("ACCEPTED", "COMPLETED")).toBe(true);
  });

  it("rejects skipping or reversing states", () => {
    expect(canTransitionAssignmentStatus("PENDING", "COMPLETED")).toBe(false);
    expect(canTransitionAssignmentStatus("COMPLETED", "ACCEPTED")).toBe(false);
    expect(canTransitionAssignmentStatus("ACCEPTED", "PENDING")).toBe(false);
  });
});
