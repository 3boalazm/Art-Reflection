import { describe, expect, it } from "vitest";

import { seedShippingZones } from "@/lib/shipping/seed-zones";

import { GOVERNORATES, findGovernorate } from "./governorates";

describe("governorates", () => {
  it("lists all 27 with unique ISO codes and both names", () => {
    expect(GOVERNORATES).toHaveLength(27);
    expect(new Set(GOVERNORATES.map((item) => item.code)).size).toBe(27);
    for (const item of GOVERNORATES) {
      expect(item.code).toMatch(/^EG-[A-Z]{1,3}$/);
      expect(item.name.en.length).toBeGreaterThan(0);
      expect(item.name.ar.length).toBeGreaterThan(0);
    }
  });

  it("puts every governorate in exactly one seeded zone", () => {
    const zoneCodes = new Set(seedShippingZones.map((zone) => zone.code));
    for (const item of GOVERNORATES) {
      expect(zoneCodes.has(item.zoneCode), item.code).toBe(true);
    }
  });

  it("finds by code and rejects unknown codes", () => {
    expect(findGovernorate("EG-C")?.name.en).toBe("Cairo");
    expect(findGovernorate("EG-XX")).toBeUndefined();
  });
});
