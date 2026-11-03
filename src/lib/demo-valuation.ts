import type { ValuationResponse } from "@/lib/solar-schema";

/**
 * Static educational sample, NOT a financial-engine result.
 * Never persist as a valuation run or allow Excel export.
 */
export const demoValuation: ValuationResponse = {
  engine_version: "illustrative-demo-only",
  kpis: {
    project_irr: 0.087,
    npv: 1250000,
    lcoe_eur_mwh: 51.4,
    payback_years: 11.6,
    total_capex: 6200000,
  },
  annual: [
    { year: 2027, production_mwh: 10200, revenue: 714000, opex: 150000, ebitda: 564000, tax: 0, free_cash_flow: 564000 },
    { year: 2028, production_mwh: 10159, revenue: 711130, opex: 153000, ebitda: 558130, tax: 0, free_cash_flow: 558130 },
    { year: 2029, production_mwh: 10118, revenue: 708260, opex: 156060, ebitda: 552200, tax: 0, free_cash_flow: 552200 },
    { year: 2030, production_mwh: 10078, revenue: 705460, opex: 159181, ebitda: 546279, tax: 0, free_cash_flow: 546279 },
    { year: 2031, production_mwh: 10037, revenue: 702590, opex: 162365, ebitda: 540225, tax: 0, free_cash_flow: 540225 },
    { year: 2032, production_mwh: 9997, revenue: 699790, opex: 165612, ebitda: 534178, tax: 0, free_cash_flow: 534178 },
    { year: 2033, production_mwh: 9957, revenue: 696990, opex: 168924, ebitda: 528066, tax: 0, free_cash_flow: 528066 },
    { year: 2034, production_mwh: 9917, revenue: 694190, opex: 172303, ebitda: 521887, tax: 0, free_cash_flow: 521887 },
  ],
  warnings: ["Illustrative data only. KPI values are examples and have not been calculated or verified by the financial engine.", "No demo data is saved as a valuation run or eligible for Excel export."],
};
