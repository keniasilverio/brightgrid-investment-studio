import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Play, Save, Download, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/StatusBadge";
import { assumptionGroups, runStatus, solarAssumptionsSchema, type SolarAssumptions, type ValuationResponse } from "@/lib/solar-schema";
import { exportExcel, runValuation, downloadSolarTemplate, importSolarTemplate } from "@/lib/engine.functions";
import { fmtEur, fmtNum, fmtPct } from "@/lib/format";
import { demoValuation } from "@/lib/demo-valuation";
import { fieldHelp, groupHelp, resultHelp, solarModuleGuide } from "@/lib/solar-help";
import { usePrefs } from "@/lib/prefs";

const projectQuery = (id: string) =>
  queryOptions({
    queryKey: ["project", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("projects").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });
const runsQuery = (id: string) =>
  queryOptions({
    queryKey: ["runs", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("valuation_runs")
        .select("id, status, error, outputs, assumptions_version, engine_version, created_at")
        .eq("project_id", id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

export const Route = createFileRoute("/_authenticated/projects/$id")({
  head: () => ({ meta: [{ title: "Project — CFO AI" }, { name: "description", content: "Solar project assumptions and valuation." }] }),
  loader: async ({ context, params }) => {
    await Promise.all([context.queryClient.ensureQueryData(projectQuery(params.id)), context.queryClient.ensureQueryData(runsQuery(params.id))]);
  },
  component: ProjectPage,
});

function ProjectPage() {
  const { id } = Route.useParams();
  const { t } = usePrefs();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: project } = useSuspenseQuery(projectQuery(id));
  const { data: runs } = useSuspenseQuery(runsQuery(id));
  const [form, setForm] = useState<Record<string, unknown>>(project.assumptions as Record<string, unknown>);
  const [dirty, setDirty] = useState(false);
  const [running, setRunning] = useState(false);
  const [selectedRun, setSelectedRun] = useState<string | null>(null);
  const [showDemo, setShowDemo] = useState(false);
  const run = useServerFn(runValuation);
  const exp = useServerFn(exportExcel);
  const getTemplate = useServerFn(downloadSolarTemplate);
  const importTemplate = useServerFn(importSolarTemplate);
  const uploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setForm(project.assumptions as Record<string, unknown>); setDirty(false); }, [project.assumptions_version]);

  const latest = runs[0];
  const shown = runs.find((r) => r.id === selectedRun) ?? runs.find((r) => r.status === "valid");
  const status = running ? "running" : runStatus(latest, project.assumptions_version);
  const parsed = solarAssumptionsSchema.safeParse(form);
  const issues = parsed.success ? {} : Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]));

  async function save() {
    if (!parsed.success) { toast.error("Fix invalid inputs before saving."); return false; }
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("projects").update({ assumptions: parsed.data, location: parsed.data.location }).eq("id", id);
    if (error) { toast.error(error.message); return false; }
    await supabase.from("audit_log").insert({ owner_id: u.user!.id, project_id: id, action: "assumptions_updated", details: {} });
    await qc.invalidateQueries({ queryKey: ["project", id] });
    toast.success("Assumptions saved (new version).");
    return true;
  }

  async function doRun() {
    if (dirty && !(await save())) return;
    setRunning(true);
    try {
      const r = await run({ data: { projectId: id } });
      if (r.ok) { toast.success("Valuation completed by engine."); setSelectedRun(r.runId); }
      else toast.error(r.error);
    } catch (e) {
      toast.error("Valuation request failed.");
    } finally {
      setRunning(false);
      qc.invalidateQueries({ queryKey: ["runs", id] });
    }
  }

  async function doExport() {
    if (!shown) return;
    const r = await exp({ data: { runId: shown.id } });
    if (!r.ok) { toast.error(r.error); return; }
    const bytes = Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a");
    a.href = url; a.download = `${project.name.replace(/\W+/g, "_")}_valuation.xlsx`; a.click();
    URL.revokeObjectURL(url);
  }

  function saveXlsx(base64: string, filename: string) {
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function downloadTemplate() {
    try {
      const response = await getTemplate();
      if (!response.ok) { toast.error(response.error); return; }
      saveXlsx(response.base64, "cfo_ai_solar_input_template.xlsx");
    } catch { toast.error("Could not download the Excel input template."); }
  }

  async function uploadTemplate(file: File) {
    if (!file.name.toLowerCase().endsWith(".xlsx") || file.size > 4 * 1024 * 1024) {
      toast.error("Upload a .xlsx template under 4 MB.");
      return;
    }
    try {
      const buffer = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (const byte of buffer) binary += String.fromCharCode(byte);
      const response = await importTemplate({ data: { base64: btoa(binary), filename: file.name } });
      if (!response.ok) { toast.error(response.error); return; }
      const a = response.inputs;
      setForm(prev => ({
        ...prev,
        capacity_kwp: a.capacity_kwp,
        specific_yield_kwh_kwp: a.specific_yield_kwh_kwp,
        capex_eur_per_kwp: a.capex_eur_kwp,
        degradation_pct: a.degradation * 100,
        discount_rate_pct: a.discount_rate * 100,
        lifetime_years: a.years,
        revenue_model: "merchant",
        merchant_eur_mwh: a.price_eur_mwh,
        om_eur_per_kwp_yr: a.opex_eur_kwp_year,
        insurance_eur_per_kwp_yr: 0,
        land_lease_eur_yr: 0,
        other_opex_eur_yr: 0,
      }));
      setDirty(true);
      toast.success("Excel inputs imported. Review and save before running valuation.");
      toast.warning("Only Phase 1 inputs were imported. Advanced assumptions remain outside the current Python model.");
    } catch { toast.error("Excel import failed."); }
  }

  async function remove() {
    if (!confirm("Delete this project and all its runs?")) return;
    await supabase.from("projects").delete().eq("id", id);
    await qc.invalidateQueries({ queryKey: ["projects"] });
    navigate({ to: "/projects" });
  }

  const set = (k: string, v: unknown) => { setForm((f) => ({ ...f, [k]: v })); setDirty(true); };
  const out = shown?.status === "valid" ? (shown.outputs as ValuationResponse) : null;

  return (
    <div className="p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{project.name}</h1>
          <div className="mt-1 flex items-center gap-3 text-sm text-muted-foreground">
            <span>Inputs v{project.assumptions_version}{dirty && " · unsaved changes"}</span>
            <StatusBadge status={status} />
          </div>
        </div>
        <div className="flex gap-2">
          <input ref={uploadRef} type="file" accept=".xlsx" className="hidden" aria-label="Import Excel input template" onChange={(e) => { const file = e.target.files?.[0]; if (file) void uploadTemplate(file); e.target.value = ""; }} />
          <Button variant="outline" onClick={downloadTemplate}>Download input template</Button>
          <Button variant="outline" onClick={() => uploadRef.current?.click()}>Import Excel</Button>
          <Button variant="outline" onClick={save} disabled={!dirty}><Save className="mr-1 h-4 w-4" />{t("Save assumptions")}</Button>
          <Button onClick={doRun} disabled={running || !parsed.success}><Play className="mr-1 h-4 w-4" />{t("Run valuation")}</Button>
          <Button variant="ghost" size="icon" onClick={remove} aria-label="Delete project"><Trash2 className="h-4 w-4" /></Button>
        </div>
      </div>
      {latest?.status === "error" && !running && (
        <div className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
          <strong>Last run failed:</strong> {latest.error}
        </div>
      )}

      <section className="mt-5 rounded-xl border bg-card p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">What this module does</p>
        <h2 className="mt-1 text-xl font-semibold">{solarModuleGuide.title}</h2>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">{solarModuleGuide.summary}</p>
        <ol className="mt-4 grid gap-3 md:grid-cols-3">{solarModuleGuide.steps.map((step, i) => (
          <li key={step} className="rounded-lg border bg-muted/30 p-3 text-sm"><span className="mb-1 block text-xs font-semibold text-primary">Step {i + 1}</span>{step}</li>
        ))}</ol>
        <p className="mt-4 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs">{solarModuleGuide.scope}</p>
      </section>
      <Tabs defaultValue="results" className="mt-6">
        <TabsList>
          <TabsTrigger value="results">{t("Results")}</TabsTrigger>
          <TabsTrigger value="assumptions">{t("Assumptions")}</TabsTrigger>
          <TabsTrigger value="history">{t("Run history")}</TabsTrigger>
        </TabsList>

        <TabsContent value="assumptions" className="mt-4 grid gap-6 lg:grid-cols-2">
          {assumptionGroups.filter(g => g.fields.some(f => fieldHelp[f.key]?.supported || f.key === "location")).map((g) => (
            <section key={g.title} className="rounded-lg border bg-card">
              <div className="border-b px-4 py-3"><h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.title}</h2><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{groupHelp[g.title]}</p></div>
              <table className="w-full text-sm">
                <tbody>
                  {g.fields.filter(f => fieldHelp[f.key]?.supported || f.key === "location").map((f) => (
                    <tr key={f.key} className="border-b last:border-0">
                      <td className="px-4 py-2 align-top"><span className="font-medium">{f.label}</span>{fieldHelp[f.key] && <><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{fieldHelp[f.key]?.meaning}</p><p className="mt-1 text-xs leading-relaxed"><span className="font-medium">Calculation impact:</span> {fieldHelp[f.key]?.effect}</p>{!fieldHelp[f.key]?.supported && <span className="mt-1 inline-block rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground">Not yet calculated</span>}</>}{issues[f.key] && <div className="text-xs text-destructive">{issues[f.key]}</div>}</td>
                      <td className="w-20 text-xs text-muted-foreground">{f.unit}</td>
                      <td className="w-56 px-3 py-1.5">
                        {f.kind === "bool" ? (
                          <Switch checked={Boolean(form[f.key])} onCheckedChange={(v) => set(f.key, v)} />
                        ) : f.kind === "select" ? (
                          <select className="h-8 w-full rounded-md border bg-background px-2 text-sm" value={String(form[f.key] ?? "")} onChange={(e) => set(f.key, e.target.value)}>
                            {f.options!.map((o) => <option key={o} value={o}>{o}</option>)}
                          </select>
                        ) : (
                          <Input
                            className="num h-8 text-right"
                            value={String(form[f.key] ?? "")}
                            onChange={(e) => set(f.key, f.kind === "number" ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value)}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
          <p className="text-xs text-muted-foreground lg:col-span-2">
            The engine uses a constant selected electricity price. EEG negative-price rules, contract expiry, taxes and escalation are not calculated.
          </p>
        </TabsContent>

        <TabsContent value="results" className="mt-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3">
            <div><p className="text-sm font-semibold">Understanding the results</p><p className="text-xs text-muted-foreground">Run your own valuation to see calculated results. An optional fictional example is available for learning.</p></div>
            <Button variant="outline" size="sm" onClick={() => setShowDemo(v => !v)}>{showDemo ? "Hide demo" : "Show demo"}</Button>
          </div>
          {!out && !showDemo ? (
            <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
              No valid engine results yet. Results appear only after the financial engine returns a valid valuation.
            </div>
          ) : out ? (
            <Results out={out} stale={shown!.assumptions_version !== project.assumptions_version} runAt={shown!.created_at} engine={shown!.engine_version} onExport={doExport} />
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm"><strong>Demo Data — Illustrative Only.</strong> These figures are fictional examples, not Python engine calculations. They cannot be exported as an audited financial model. Import your Excel template and run a valuation to see actual calculated results.</div>
              <Results out={demoValuation} stale={false} runAt="" engine="illustrative-demo-only" onExport={() => {}} demo />
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <div className="overflow-hidden rounded-lg border bg-card">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left text-xs uppercase text-muted-foreground"><tr><th className="px-4 py-2">Run at</th><th className="px-4 py-2">Status</th><th className="px-4 py-2">Inputs v.</th><th className="px-4 py-2">Engine</th><th className="px-4 py-2 text-right">Project IRR</th><th className="px-4 py-2 text-right">NPV</th><th /></tr></thead>
              <tbody>
                {runs.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">No runs yet.</td></tr>}
                {runs.map((r) => {
                  const o = r.status === "valid" ? (r.outputs as ValuationResponse) : null;
                  return (
                    <tr key={r.id} className="border-t">
                      <td className="px-4 py-2">{new Date(r.created_at).toLocaleString()}</td>
                      <td className="px-4 py-2"><StatusBadge status={runStatus(r, project.assumptions_version)} /></td>
                      <td className="num px-4 py-2">{r.assumptions_version}</td>
                      <td className="px-4 py-2 text-muted-foreground">{r.engine_version ?? "—"}</td>
                      <td className="num px-4 py-2 text-right">{o ? fmtPct(o.kpis.project_irr) : "—"}</td>
                      <td className="num px-4 py-2 text-right">{o ? fmtEur(o.kpis.npv) : "—"}</td>
                      <td className="px-4 py-2 text-right">{o && <Button size="sm" variant="ghost" onClick={() => setSelectedRun(r.id)}>Open</Button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Results({ out, stale, runAt, engine, onExport, demo = false }: { out: ValuationResponse; stale: boolean; runAt: string; engine: string | null; onExport: () => void; demo?: boolean }) {
  const { t } = usePrefs();
  const k = out.kpis;
  const kpis = [
    { label: "Project IRR", value: fmtPct(k.project_irr) },
    { label: "NPV", value: fmtEur(k.npv) },
    { label: "LCOE", value: k.lcoe_eur_mwh == null ? "—" : `${fmtNum(k.lcoe_eur_mwh, 1)} €/MWh` },
    { label: "Payback", value: k.payback_years == null ? "—" : `${fmtNum(k.payback_years, 1)} yrs` },
    { label: "Total CAPEX", value: fmtEur(k.total_capex) },
    { label: "Discounted Payback", value: k.discounted_payback_years == null ? "Not recovered" : `${fmtNum(k.discounted_payback_years, 1)} yrs` },
    { label: "Equity IRR", value: k.equity_irr == null ? "Not available" : fmtPct(k.equity_irr) },
  ];
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{demo ? "Fictional solar project · 10 MWp · Brandenburg · educational example" : `Engine run ${new Date(runAt).toLocaleString()} · engine ${engine ?? "n/a"}`} {stale && <strong className="text-warning-foreground bg-warning/30 ml-2 rounded px-1.5 py-0.5">Inputs changed since this run</strong>}</span>
        {!demo && <Button size="sm" variant="outline" onClick={onExport}><Download className="mr-1 h-4 w-4" />{t("Export Excel")}</Button>}
      </div>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border md:grid-cols-4">
        {kpis.map((x) => (
          <div key={x.label} className="bg-card p-4">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">{x.label}</div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{resultHelp[x.label]}</p>
            <div className="num mt-1 text-xl font-semibold">{x.value}</div>
          </div>
        ))}
      </div>
      {out.warnings && out.warnings.length > 0 && (
        <ul className="rounded-md border border-warning bg-warning/10 px-4 py-3 text-sm">{out.warnings.map((w) => <li key={w}>⚠ {w}</li>)}</ul>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border bg-card p-4">
          <h3 className="mb-3 text-sm font-semibold">Annual cash flows (€)</h3>
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={out.annual}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="year" fontSize={11} stroke="var(--muted-foreground)" />
              <YAxis fontSize={11} stroke="var(--muted-foreground)" tickFormatter={(v) => `${(v / 1e6).toFixed(1)}m`} />
              <Tooltip formatter={(v: number) => fmtEur(v)} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)" }} />
              <Legend />
              <Bar dataKey="revenue" name="Revenue" fill="var(--chart-1)" />
              <Bar dataKey="opex" name="OPEX" fill="var(--chart-3)" />
              <Line dataKey="free_cash_flow" name="Free cash flow" stroke="var(--chart-2)" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="mb-3 text-sm font-semibold">Production (MWh)</h3>
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={out.annual}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="year" fontSize={11} stroke="var(--muted-foreground)" />
              <YAxis fontSize={11} stroke="var(--muted-foreground)" />
              <Tooltip formatter={(v: number) => fmtNum(v)} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)" }} />
              <Line dataKey="production_mwh" name="Production" stroke="var(--chart-1)" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-right text-xs uppercase text-muted-foreground">
            <tr><th className="px-3 py-2 text-left">Year</th><th className="px-3 py-2">Production MWh</th><th className="px-3 py-2">Revenue</th><th className="px-3 py-2">OPEX</th><th className="px-3 py-2">EBITDA</th><th className="px-3 py-2">Tax</th><th className="px-3 py-2">Free cash flow</th></tr>
          </thead>
          <tbody className="num">
            {out.annual.map((r) => (
              <tr key={r.year} className="border-t text-right">
                <td className="px-3 py-1.5 text-left">{r.year}</td>
                <td className="px-3 py-1.5">{fmtNum(r.production_mwh)}</td>
                <td className="px-3 py-1.5">{fmtEur(r.revenue)}</td>
                <td className="px-3 py-1.5">{fmtEur(r.opex)}</td>
                <td className="px-3 py-1.5">{fmtEur(r.ebitda)}</td>
                <td className="px-3 py-1.5">{fmtEur(r.tax)}</td>
                <td className={"px-3 py-1.5 " + (r.free_cash_flow < 0 ? "text-destructive" : "")}>{fmtEur(r.free_cash_flow)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
