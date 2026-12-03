import { describe, expect, it } from "vitest";
import { isStale, parseBpResults } from "@/lib/bp-schema";

const row = (key: string, n: number, style = "line") => ({ key, label: key, style, values: Array(n).fill(0) });
const block = (n: number) => ({
  periods: Array.from({ length: n }, (_, i) => ({ label: `FY${2027 + i}`, end: `${2027 + i}-12-31` })),
  statements: {
    income_statement: [row("revenue", n), row("net_income", n, "total")],
    balance_sheet: [row("cash", n), row("bs_check", n, "check")],
    cash_flow: [row("cash_close", n, "total")],
  },
});
const valid = {
  engine_version: "bp-1.0.0",
  sector: "generic",
  project_name: "Example",
  currency: "EUR",
  units: "thousands",
  views: [{ id: "COMPANY", name: "Example", frequencies: { annual: block(3) } }],
  kpis: [{ label: "Closing cash", value: 1, unit: "EUR" }],
  checks: [{ name: "Balance sheet balances", ok: true, detail: "", severity: "error" }],
  warnings: [],
  schedules: [],
};

describe("business plan results contract", () => {
  it("accepts a well-formed engine response", () => {
    expect(parseBpResults(valid).ok).toBe(true);
  });

  it("rejects rows whose values do not match the periods", () => {
    const bad = structuredClone(valid);
    bad.views[0]!.frequencies.annual.statements.balance_sheet[0]!.values = [1, 2];
    expect(parseBpResults(bad).ok).toBe(false);
  });

  it("rejects an unknown sector", () => {
    expect(parseBpResults({ ...valid, sector: "retail" }).ok).toBe(false);
  });

  it("flags results from an older input version as stale", () => {
    expect(isStale({ input_version_id: "a" }, "b")).toBe(true);
    expect(isStale({ input_version_id: "a" }, "a")).toBe(false);
    expect(isStale(null, "a")).toBe(false);
  });
});
