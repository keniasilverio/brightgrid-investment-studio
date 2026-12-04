/** Plain-English documentation for the current Python solar engine.
 *  Never imply that a displayed but unsupported input affects the valuation.
 */
export const solarModuleGuide = {
  title: "Solar PV — Project Economics",
  summary: "Understand whether a solar power project creates value based on its expected energy production, electricity price, investment cost and operating expenses.",
  steps: [
    "Enter or import the project's technical and financial assumptions.",
    "Run the Python model to estimate annual electricity production, revenue, operating costs and unlevered cash flows.",
    "Review NPV and project IRR, compare assumptions and export a formula-linked Excel workbook for independent checking.",
  ],
  scope: "Current calculation: unlevered, pre-tax solar PV with a fixed electricity price and annual production degradation. Optional fixed-rate annuity debt financing is included for equity cash flow. EEG negative-price rules, BESS, taxes and price escalation are not calculated.",
};
export const groupHelp: Record<string, string> = {
  "Site & timing": "Define where the plant is located, its size and operating timeline. The current model uses capacity and lifetime; location and COD are informational only.",
  "Production": "Estimate the plant's electricity output. Annual production starts from capacity × specific yield and decreases with degradation.",
  "CAPEX & OPEX": "Describe the initial investment and recurring operating expenses. These costs reduce project cash flow and investment returns.",
  "Revenue & EEG": "Choose the assumed electricity price. The current engine uses a constant price only; EEG eligibility, negative-price curtailment and PPA expiry are not modeled.",
  "Debt financing": "Define how much CAPEX is funded by debt, the fixed interest rate and repayment tenor. Equity IRR reflects the remaining equity investment and annual debt service.",
  "Macro, tax & discounting": "Set the rate used to discount future cash flows. Taxes, inflation and price escalation are excluded from this calculation.",
};
export const fieldHelp: Record<string, { meaning: string; effect: string; supported: boolean }> = {
  location: { meaning: "The geographic location of the solar plant.", effect: "Recorded for project identification; no location-based calculation yet.", supported: false },
  capacity_kwp: { meaning: "Total installed DC solar panel capacity in kilowatt-peak (kWp).", effect: "Determines annual electricity production, initial CAPEX and capacity-based OPEX.", supported: true },
  cod: { meaning: "Commercial operation date: when the plant begins generating electricity.", effect: "Stored for reference. The current model uses operating years rather than calendar dates.", supported: false },
  lifetime_years: { meaning: "Number of operating years included in the projection.", effect: "Sets the number of annual cash flows used in NPV and IRR.", supported: true },
  specific_yield_kwh_kwp: { meaning: "Expected first-year electricity generated per kWp installed.", effect: "Capacity × specific yield ÷ 1,000 gives first-year production in MWh.", supported: true },
  degradation_pct: { meaning: "Expected annual decline in solar panel output, entered as a percentage.", effect: "Reduces production and revenue in later years.", supported: true },
  capex_eur_per_kwp: { meaning: "Upfront construction and investment cost per installed kWp.", effect: "Capacity × CAPEX per kWp gives the initial cash outflow.", supported: true },
  om_eur_per_kwp_yr: { meaning: "Annual operations and maintenance expense per installed kWp.", effect: "Reduces each year's operating cash flow.", supported: true },
  insurance_eur_per_kwp_yr: { meaning: "Annual insurance expense per installed kWp.", effect: "Included in the simplified annual OPEX calculation.", supported: true },
  land_lease_eur_yr: { meaning: "Annual payment for use of the project land.", effect: "Included in the simplified annual OPEX calculation.", supported: true },
  other_opex_eur_yr: { meaning: "Other recurring annual operating expenses.", effect: "Included in the simplified annual OPEX calculation.", supported: true },
  revenue_model: { meaning: "Select the source of the assumed electricity selling price: EEG FiT, PPA or merchant.", effect: "Selects the corresponding price input; contract-specific revenue mechanics are not yet modeled.", supported: true },
  fit_eur_mwh: { meaning: "Assumed EEG feed-in remuneration per MWh.", effect: "Used as the constant selling price only when EEG FiT is selected; EEG rules are not modeled.", supported: true },
  ppa_eur_mwh: { meaning: "Contracted electricity price under a power purchase agreement.", effect: "Used as the constant selling price only when PPA is selected.", supported: true },
  ppa_term_years: { meaning: "Length of the PPA contract.", effect: "Not applied yet: the current model does not switch prices after PPA expiry.", supported: false },
  merchant_eur_mwh: { meaning: "Assumed wholesale or merchant electricity price per MWh.", effect: "Used as the constant selling price only when merchant is selected.", supported: true },
  eeg_regime_version: { meaning: "Reference to the EEG legal regime applicable to the project.", effect: "Stored only. The engine does not interpret EEG legislation yet.", supported: false },
  negative_price_rule_applies: { meaning: "Whether the project may be subject to EEG negative-price provisions.", effect: "Not applied yet. This toggle does not change cash flows.", supported: false },
  negative_price_hours_pct: { meaning: "Illustrative share of hours with negative electricity prices.", effect: "Not applied yet. The current engine does not reduce revenue for negative-price periods.", supported: false },
  inflation_pct: { meaning: "General annual inflation assumption.", effect: "Not applied in the current fixed-price model.", supported: false },
  opex_escalation_pct: { meaning: "Expected annual growth in operating expenses.", effect: "Not applied yet: OPEX remains constant in the current model.", supported: false },
  merchant_escalation_pct: { meaning: "Expected annual change in merchant electricity prices.", effect: "Not applied yet: the selected price remains constant.", supported: false },
  corporate_tax_pct: { meaning: "Assumed corporate income tax rate.", effect: "Not applied yet: current cash flows and returns are pre-tax.", supported: false },
  trade_tax_pct: { meaning: "Assumed local trade tax rate.", effect: "Not applied yet: current cash flows and returns are pre-tax.", supported: false },
  depreciation_years: { meaning: "Number of years over which the asset is depreciated for accounting/tax purposes.", effect: "Not applied yet: depreciation and tax shields are excluded.", supported: false },
  debt_fraction_pct: { meaning: "Share of initial CAPEX financed with debt.", effect: "Determines initial equity investment and principal to repay.", supported: true },
  debt_interest_rate_pct: { meaning: "Annual fixed interest rate on outstanding debt.", effect: "Determines annual interest and debt service, reducing equity cash flow.", supported: true },
  debt_tenor_years: { meaning: "Number of years over which the debt is repaid.", effect: "Determines annual annuity repayments; the model uses the shorter of debt tenor and project lifetime.", supported: true },
  discount_rate_pct: { meaning: "Required rate of return used to convert future cash flows into today's value.", effect: "Determines NPV. IRR is calculated from cash flows and does not depend on the selected discount rate.", supported: true },
};
export const resultHelp: Record<string, string> = {
  "Project IRR": "The annualized return that makes the project's NPV equal to zero. Current calculation is before debt and tax.",
  NPV: "Present value of forecast operating cash flows minus the initial investment, discounted at the selected discount rate.",
  LCOE: "Discounted lifetime CAPEX and operating costs divided by discounted lifetime electricity production (€/MWh). Calculated by Python; excludes financing, taxes and decommissioning.",
  Payback: "Simple payback: years until cumulative undiscounted operating cash flow recovers initial CAPEX, including the fractional recovery year. Displays a dash if not recovered during the project lifetime.",
  "Discounted Payback": "Years required for discounted project operating cash flows to recover initial CAPEX. Uses the project discount rate and fractional-year interpolation; shows a dash if not recovered.",
  "Equity IRR": "Return on the initial equity contribution after annual fixed-rate debt interest and principal repayments. Pre-tax; excludes fees, DSRA and refinancing.",
  "Total CAPEX": "Initial investment: installed capacity × CAPEX per kWp.",
};
