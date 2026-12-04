/** Published market observations; not a live feed. Sources are linked in the dashboard. */
export const annual = [
  {year:2023, hours:301, total:8760, price:95.18},
  {year:2024, hours:457, total:8784, price:78.51},
  {year:2025, hours:573, total:8760, price:89.32},
] as const;
export const quarterly = [
  {period:"Q1", previous:176, current:172, total:8640, source:"https://www.smard.de/page/en/topic-article/5892/220422/net-export-of-electricity-in-the-first-quarter"},
  {period:"Q2", previous:1380, current:1006, total:8736, source:"https://www.smard.de/page/home/topic-article/219708/221002/erzeugung-und-verbrauch-leicht-gestiegen"},
  {period:"Q3", previous:544, current:675, total:8832, source:"https://www.smard.de/page/en/topic-article/5892/222056/higher-generation-and-exports"},
] as const;
export const exposure = (production: number, share: number, support: number, replacement: number) => {
  if (![production, share, support, replacement].every(Number.isFinite) || production < 0 || share < 0 || share > 100 || support < 0) return null;
  const exposedMwh = production * share / 100;
  const baseRevenue = production * support;
  const delta = exposedMwh * (support - replacement);
  return { exposedMwh, baseRevenue, delta, remaining: baseRevenue - delta, lossPct: baseRevenue > 0 ? delta / baseRevenue * 100 : null };
};
