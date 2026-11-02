import { describe, expect, it } from "vitest";
import { kwpToMwp, mwpToKwp, parseEngineResponse, runStatus, sampleAssumptions, solarAssumptionsSchema } from "@/lib/solar-schema";

describe("solar assumptions validation", () => {
  it("accepts the fictional sample project", () => {
    expect(solarAssumptionsSchema.safeParse(sampleAssumptions).success).toBe(true);
  });
  it("rejects zero capacity", () => {
    expect(solarAssumptionsSchema.safeParse({ ...sampleAssumptions, capacity_kwp: 0 }).success).toBe(false);
  });
  it("rejects a malformed COD", () => {
    expect(solarAssumptionsSchema.safeParse({ ...sampleAssumptions, cod: "30/06/2027" }).success).toBe(false);
  });
});

describe("engine response parsing", () => {
  it("accepts a conforming response", () => {
    const r = parseEngineResponse({ kpis: { project_irr: 0.07, npv: 1_000_000 }, annual: [{ year: 2027, revenue: 1, opex: 1, free_cash_flow: 0 }] });
    expect(r.ok).toBe(true);
  });
  it("rejects responses without annual cash flows", () => {
    expect(parseEngineResponse({ kpis: { project_irr: 0.07, npv: 1 }, annual: [] }).ok).toBe(false);
  });
  it("rejects non-numeric NPV", () => {
    expect(parseEngineResponse({ kpis: { project_irr: 0.07, npv: "1m" }, annual: [{ year: 1, revenue: 1, opex: 1, free_cash_flow: 1 }] }).ok).toBe(false);
  });
});

describe("run status", () => {
  it("is stale when inputs version moved on", () => {
    expect(runStatus({ status: "valid", assumptions_version: 2 }, 3)).toBe("stale");
  });
  it("is valid when versions match", () => {
    expect(runStatus({ status: "valid", assumptions_version: 3 }, 3)).toBe("valid");
  });
  it("is not_run without runs", () => {
    expect(runStatus(null, 1)).toBe("not_run");
  });
});

describe("unit conversion", () => {
  it("converts 10,000 kWp to 10 MWp and back", () => {
    expect(kwpToMwp(10000)).toBe(10);
    expect(mwpToKwp(10)).toBe(10000);
  });
});
