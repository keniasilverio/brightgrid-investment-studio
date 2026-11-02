export const fmtEur = (v: number | null | undefined) =>
  v == null ? "—" : new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(v);
export const fmtNum = (v: number | null | undefined, d = 0) =>
  v == null ? "—" : new Intl.NumberFormat("en-GB", { maximumFractionDigits: d, minimumFractionDigits: d }).format(v);
// IRR may come as a fraction (0.08) or percent (8); engine contract: fraction.
export const fmtPct = (v: number | null | undefined) => (v == null ? "—" : `${(v * 100).toFixed(2)}%`);
