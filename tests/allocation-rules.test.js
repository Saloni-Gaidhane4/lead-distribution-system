import { describe, expect, it } from "vitest";
import { ALLOCATION_RULES } from "../src/lib/allocation-rules.js";

describe("provider allocation rules", () => {
  it("assigns exactly three providers for every service", () => {
    for (const rule of Object.values(ALLOCATION_RULES)) {
      expect(rule.mandatory.length + rule.rotatingCount).toBe(3);
    }
  });

  it("defines the expected mandatory providers", () => {
    expect(ALLOCATION_RULES.HOME_SHIFTING.mandatory).toEqual([1]);
    expect(ALLOCATION_RULES.OFFICE_RELOCATION.mandatory).toEqual([5]);
    expect(ALLOCATION_RULES.VEHICLE_TRANSPORTATION.mandatory).toEqual([1, 4]);
  });

  it("defines unique rotating providers", () => {
    for (const rule of Object.values(ALLOCATION_RULES)) {
      expect(new Set(rule.rotating).size).toBe(rule.rotating.length);
    }
  });
});
