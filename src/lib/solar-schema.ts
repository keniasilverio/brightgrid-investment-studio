import { z } from "zod";

// Inputs sent to the external financial engine. The app never computes valuation figures.
export const solarAssumptionsSchema = z.object({
  location: z.string().min(1),
  capacity_kwp: z.number().positive(),
  cod: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  lifetime_years: z.number().int().min(1).max(50),
  specific_yield_kwh_kwp: z.number().positive().max(3000),
  degradation_pct: z.number().min(0).max(5),
  capex_eur_per_kwp: z.number().positive(),
  om_eur_per_kwp_yr: z.number().min(0),
  insurance_eur_per_kwp_yr: z.number().min(0),
  land_lease_eur_yr: z.number().min(0),
  other_opex_eur_yr: z.number().min(0),
  revenue_model: z.enum(["eeg_fit", "ppa", "merchant"]),
  fit_eur_mwh: z.number().min(0),
  ppa_eur_mwh: z.number().min(0),
  ppa_term_years: z.number().int().min(0).max(30),
  merchant_eur_mwh: z.number().min(0),
  eeg_regime_version: z.string().min(1),
  negative_price_rule_applies: z.boolean(),
  negative_price_hours_pct: z.number().min(0).max(100),
  inflation_pct: z.number().min(-5).max(20),
  opex_escalation_pct: z.number().min(-5).max(20),
  merchant_escalation_pct: z.number().min(-10).max(20),
  corporate_tax_pct: z.number().min(0).max(60),
  trade_tax_pct: z.number().min(0).max(30),
  depreciation_years: z.number().int().min(1).max(40),
  discount_rate_pct: z.number().min(0).max(30),
  debt_fraction_pct: z.number().min(0).max(99.9).default(0),
  debt_interest_rate_pct: z.number().min(0).max(50).default(5),
  debt_tenor_years: z.number().int().min(1).max(60).default(15),
});
export type SolarAssumptions = z.infer<typeof solarAssumptionsSchema>;

// Fictional example project (Brandenburg, 10 MWp). Not real data.
export const sampleAssumptions: SolarAssumptions = {
  location: "Brandenburg, DE (fictional)",
  capacity_kwp: 10000,
  cod: "2027-06-30",
  lifetime_years: 30,
  specific_yield_kwh_kwp: 1020,
  degradation_pct: 0.4,
  capex_eur_per_kwp: 620,
  om_eur_per_kwp_yr: 9,
  insurance_eur_per_kwp_yr: 2.5,
  land_lease_eur_yr: 45000,
  other_opex_eur_yr: 30000,
  revenue_model: "eeg_fit",
  fit_eur_mwh: 52,
  ppa_eur_mwh: 60,
  ppa_term_years: 10,
  merchant_eur_mwh: 65,
  eeg_regime_version: "EEG 2023 (§51) — configurable",
  negative_price_rule_applies: true,
  negative_price_hours_pct: 4,
  inflation_pct: 2,
  opex_escalation_pct: 2,
  merchant_escalation_pct: 1,
  corporate_tax_pct: 15.825,
  trade_tax_pct: 14,
  depreciation_years: 20,
  discount_rate_pct: 6.5,
  debt_fraction_pct: 65,
  debt_interest_rate_pct: 5,
  debt_tenor_years: 15,
};

export type FieldDef = {
  key: keyof SolarAssumptions;
  label: string;
  unit?: string;
  kind: "number" | "text" | "bool" | "select";
  options?: string[];
};

export const assumptionGroups: { title: string; fields: FieldDef[] }[] = [
  {
    title: "Site & timing",
    fields: [
      { key: "location", label: "Location", kind: "text" },
      { key: "capacity_kwp", label: "Installed capacity", unit: "kWp", kind: "number" },
      { key: "cod", label: "Commercial operation date", unit: "YYYY-MM-DD", kind: "text" },
      { key: "lifetime_years", label: "Project lifetime", unit: "years", kind: "number" },
    ],
  },
  {
    title: "Production",
    fields: [
      { key: "specific_yield_kwh_kwp", label: "Specific yield", unit: "kWh/kWp", kind: "number" },
      { key: "degradation_pct", label: "Annual degradation", unit: "%", kind: "number" },
    ],
  },
  {
    title: "CAPEX & OPEX",
    fields: [
      { key: "capex_eur_per_kwp", label: "CAPEX", unit: "€/kWp", kind: "number" },
      { key: "om_eur_per_kwp_yr", label: "O&M", unit: "€/kWp/yr", kind: "number" },
      { key: "insurance_eur_per_kwp_yr", label: "Insurance", unit: "€/kWp/yr", kind: "number" },
      { key: "land_lease_eur_yr", label: "Land lease", unit: "€/yr", kind: "number" },
      { key: "other_opex_eur_yr", label: "Other OPEX", unit: "€/yr", kind: "number" },
    ],
  },
  {
    title: "Revenue & EEG",
    fields: [
      { key: "revenue_model", label: "Revenue model", kind: "select", options: ["eeg_fit", "ppa", "merchant"] },
      { key: "fit_eur_mwh", label: "EEG tariff / anzulegender Wert", unit: "€/MWh", kind: "number" },
      { key: "ppa_eur_mwh", label: "PPA price", unit: "€/MWh", kind: "number" },
      { key: "ppa_term_years", label: "PPA term", unit: "years", kind: "number" },
      { key: "merchant_eur_mwh", label: "Merchant price (year 1)", unit: "€/MWh", kind: "number" },
      { key: "eeg_regime_version", label: "EEG regime version", kind: "text" },
      { key: "negative_price_rule_applies", label: "Negative-price rule applies", kind: "bool" },
      { key: "negative_price_hours_pct", label: "Hours with negative prices", unit: "%", kind: "number" },
    ],
  },
  {
    title: "Debt financing",
    fields: [
      { key: "debt_fraction_pct", label: "Debt financing share", unit: "% of CAPEX", kind: "number" },
      { key: "debt_interest_rate_pct", label: "Fixed annual debt interest rate", unit: "%", kind: "number" },
      { key: "debt_tenor_years", label: "Debt repayment tenor", unit: "years", kind: "number" },
    ],
  },
  {
    title: "Macro, tax & discounting",
    fields: [
      { key: "inflation_pct", label: "Inflation", unit: "%", kind: "number" },
      { key: "opex_escalation_pct", label: "OPEX escalation", unit: "%", kind: "number" },
      { key: "merchant_escalation_pct", label: "Merchant price escalation", unit: "%", kind: "number" },
      { key: "corporate_tax_pct", label: "Corporate tax (incl. Soli)", unit: "%", kind: "number" },
      { key: "trade_tax_pct", label: "Trade tax", unit: "%", kind: "number" },
      { key: "depreciation_years", label: "Depreciation period", unit: "years", kind: "number" },
      { key: "discount_rate_pct", label: "Discount rate", unit: "%", kind: "number" },
    ],
  },
];

// Expected engine response. Anything that doesn't conform is treated as an engine error.
const num = z.number().finite();
export const valuationResponseSchema = z.object({
  engine_version: z.string().optional(),
  kpis: z.object({
    project_irr: num.nullable(),
    npv: num,
    lcoe_eur_mwh: num.nullable().optional(),
    payback_years: num.nullable().optional(),
    total_capex: num.optional(),
    equity_irr: num.nullable().optional(),
    discounted_payback_years: num.nullable().optional(),
  }),
  annual: z
    .array(
      z.object({
        year: z.number().int(),
        production_mwh: num.optional(),
        revenue: num,
        opex: num,
        ebitda: num.optional(),
        tax: num.optional(),
        free_cash_flow: num,
      }),
    )
    .min(1),
  warnings: z.array(z.string()).optional(),
});
export type ValuationResponse = z.infer<typeof valuationResponseSchema>;

export function parseEngineResponse(raw: unknown):
  | { ok: true; data: ValuationResponse }
  | { ok: false; error: string } {
  // The Python Phase 1 engine returns rows/npv_eur/project_irr, not kpis/annual.
  // Adapt field names only; all financial values originate in Python.
  if (raw && typeof raw === "object" && !Array.isArray(raw) && "rows" in raw) {
    const p = raw as Record<string, unknown>;
    const rows = Array.isArray(p["rows"]) ? p["rows"] : [];
    const normalized = {
      engine_version: typeof p["model"] === "string" ? p["model"] : "python-solar-phase-1",
      kpis: {
        project_irr: p["project_irr"],
        npv: p["npv_eur"],
        total_capex: p["initial_capex_eur"],
        lcoe_eur_mwh: p["lcoe_eur_mwh"] ?? null,
        payback_years: p["payback_years"] ?? null,
        equity_irr: p["equity_irr"] ?? null,
        discounted_payback_years: p["discounted_payback_years"] ?? null,
      },
      annual: rows.map((r) => {
        const x = r as Record<string, unknown>;
        return {
          year: x["year"],
          production_mwh: x["production_mwh"],
          revenue: x["revenue_eur"],
          opex: x["opex_eur"],
          ebitda: x["cashflow_eur"],
          tax: 0,
          free_cash_flow: x["cashflow_eur"],
        };
      }),
      warnings: [
        "Phase 1: unlevered, pre-tax, fixed-price valuation. Tax is not modeled; the tax column shows zero for this simplified model.",
        "EEG negative-price rules, COD, PPA term, inflation, price escalation are not modeled by the current Python engine. Debt uses a simplified fixed-rate annuity schedule without taxes, fees or DSRA.",
        ...((Array.isArray(p["limitations"]) ? p["limitations"] : []).filter((v): v is string => typeof v === "string")),
      ],
    };
    const adapted = valuationResponseSchema.safeParse(normalized);
    if (adapted.success) return { ok: true, data: adapted.data };
  }
  const r = valuationResponseSchema.safeParse(raw);
  if (r.success) return { ok: true, data: r.data };
  return {
    ok: false,
    error:
      "Engine response did not match the expected format: " +
      r.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
  };
}

export type RunStatus = "not_run" | "running" | "valid" | "error" | "stale";

export function runStatus(
  run: { status: string; assumptions_version: number } | null | undefined,
  currentVersion: number,
): RunStatus {
  if (!run) return "not_run";
  if (run.status === "running") return "running";
  if (run.status !== "valid") return "error";
  return run.assumptions_version === currentVersion ? "valid" : "stale";
}

export const kwpToMwp = (kwp: number) => kwp / 1000;
export const mwpToKwp = (mwp: number) => mwp * 1000;
