import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { CheckCircle2, Download, FileUp, Play, Trash2, TriangleAlert, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { asBpDb, bpSectors, isStale, parseBpResults, type BpResults, type BpRow } from "@/lib/bp-schema";
import { bpDownloadTemplate, bpExportResults, bpImportInputs, bpRun } from "@/lib/bp.functions";
import { fmtNum } from "@/lib/format";
import { usePrefs } from "@/lib/prefs";
import { cn } from "@/lib/utils";

const db = asBpDb(supabase);
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const workspaceQuery = (id: string) =>
  queryOptions({
    queryKey: ["bp-workspace", id],
    queryFn: async () => {
      const [ws, inputs, runs] = await Promise.all([
        db.from("bp_workspaces").select("*").eq("id", id).single(),
        db.from("bp_input_versions")
          .select("id, version, filename, warnings, created_at")
          .eq("workspace_id", id)
          .order("version", { ascending: false })
          .limit(20),
        db.from("bp_runs")
          .select("id, status, error, results, engine_version, input_version_id, created_at")
          .eq("workspace_id", id)
          .order("created_at", { ascending: false })
          .limit(20),
      ]);
      if (ws.error) throw ws.error;
      if (inputs.error) throw inputs.error;
      if (runs.error) throw runs.error;
      return { workspace: ws.data, inputs: inputs.data, runs: runs.data };
    },
  });

export const Route = createFileRoute("/_authenticated/business-plans/$id")({
  head: () => ({
    meta: [{ title: "Business Plan — CFO AI" }, { name: "description", content: "Inputs, three statements and checks." }],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(workspaceQuery(params.id)),
  component: WorkspacePage,
});

function saveXlsx(base64: string, filename: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: XLSX }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

const slug = (s: string) => s.replace(/[^\w-]+/g, "_").slice(0, 60) || "business_plan";

function WorkspacePage() {
  const { id } = Route.useParams();
  const { t } = usePrefs();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data } = useSuspenseQuery(workspaceQuery(id));
  const { workspace, inputs, runs } = data;
  const latestInput = inputs[0] ?? null;
  const latestRun = runs[0] ?? null;
  const lastValid = runs.find((r) => r.status === "valid") ?? null;
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const getTemplate = useServerFn(bpDownloadTemplate);
  const importInputs = useServerFn(bpImportInputs);
  const run = useServerFn(bpRun);
  const exportResults = useServerFn(bpExportResults);

  const refresh = () => qc.invalidateQueries({ queryKey: ["bp-workspace", id] });

  async function template(example: boolean) {
    setBusy("template");
    try {
      const r = await getTemplate({ data: { sector: workspace.sector, example } });
      if (!r.ok) toast.error(r.error);
      else saveXlsx(r.base64, r.filename ?? `bp_inputs_${workspace.sector}${example ? "_example" : ""}.xlsx`);
    } finally {
      setBusy(null);
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      toast.error("The file is larger than 6 MB.");
      return;
    }
    setBusy("import");
    try {
      const r = await importInputs({ data: { workspaceId: id, base64: await fileToBase64(file), filename: file.name } });
      if (!r.ok) toast.error(r.error, { duration: 12000 });
      else {
        toast.success(`Inputs imported as version ${r.version}.`);
        await refresh();
      }
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function calculate() {
    setBusy("run");
    try {
      const r = await run({ data: { workspaceId: id } });
      if (!r.ok) toast.error(r.error, { duration: 12000 });
      else toast.success("Statements calculated.");
      await refresh();
    } finally {
      setBusy(null);
    }
  }

  async function exportXlsx() {
    if (!lastValid) return;
    setBusy("export");
    try {
      const r = await exportResults({ data: { runId: lastValid.id } });
      if (!r.ok) toast.error(r.error);
      else saveXlsx(r.base64, `${slug(workspace.name)}_${r.filename === "bp_model_solar.xlsx" ? "solar_model" : r.filename === "bp_model_generic.xlsx" ? "generic_model" : "results"}.xlsx`);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete the workspace "${workspace.name}" with all its inputs and runs? This cannot be undone.`)) return;
    const { error } = await db.from("bp_workspaces").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await qc.invalidateQueries({ queryKey: ["bp-workspaces"] });
    navigate({ to: "/business-plans" });
  }

  const parsed = useMemo(() => (lastValid ? parseBpResults(lastValid.results) : null), [lastValid]);
  const stale = isStale(lastValid, latestInput?.id);
  const status = !latestRun ? "Not run" : latestRun.status === "error" ? "Engine error" : stale ? "Stale" : latestRun.status === "running" ? "Running" : "Valid";
  const inputWarnings = Array.isArray(latestInput?.warnings) ? (latestInput!.warnings as string[]) : [];

  return (
    <div className="p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-wide text-muted-foreground">{bpSectors[workspace.sector].label}</div>
          <h1 className="text-2xl font-semibold">{workspace.name}</h1>
          {workspace.client_label && <p className="text-sm text-muted-foreground">{workspace.client_label}</p>}
        </div>
        <div className="flex items-center gap-2">
          <span className={cn("rounded-full border px-3 py-1 text-xs font-medium",
            status === "Valid" && "border-success text-success",
            (status === "Engine error") && "border-destructive text-destructive",
            status === "Stale" && "border-warning text-warning-foreground bg-warning/20")}>{t(status)}</span>
          <Button variant="ghost" size="sm" onClick={remove} aria-label="Delete workspace"><Trash2 className="h-4 w-4" /></Button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Step n={1} title={workspace.sector === "solar" ? "Solar model workbook" : "Input template"}>
          <p className="text-sm text-muted-foreground">{workspace.sector === "solar" ? "Download the workbook, edit only the highlighted input cells, then import it. The v3 solar workbook includes the full model and formulas; older inputs are supported." : "Fill the highlighted input cells in Excel, then import the workbook."}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" disabled={!!busy} onClick={() => template(false)}><Download className="mr-1 h-4 w-4" />Blank</Button>
            <Button variant="outline" size="sm" disabled={!!busy} onClick={() => template(true)}><Download className="mr-1 h-4 w-4" />Fictional example</Button>
          </div>
        </Step>
        <Step n={2} title="Import inputs">
          {latestInput ? (
            <p className="text-sm">Version {latestInput.version} · <span className="text-muted-foreground">{latestInput.filename} · {new Date(latestInput.created_at).toLocaleString()}</span></p>
          ) : (
            <p className="text-sm text-muted-foreground">No inputs yet.</p>
          )}
          <input ref={fileRef} type="file" accept=".xlsx" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <Button className="mt-3" size="sm" disabled={!!busy} onClick={() => fileRef.current?.click()}>
            <FileUp className="mr-1 h-4 w-4" />{busy === "import" ? "Importing…" : "Import .xlsx"}
          </Button>
          {inputWarnings.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-warning-foreground">{inputWarnings.map((w) => <li key={w}>⚠ {w}</li>)}</ul>
          )}
        </Step>
        <Step n={3} title="Calculate">
          <p className="text-sm text-muted-foreground">The Python engine calculates the statements from the latest imported input version. New v3 models support formula workbooks; legacy solar exports contain calculated values.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" disabled={!latestInput || !!busy} onClick={calculate}><Play className="mr-1 h-4 w-4" />{busy === "run" ? "Calculating…" : "Run"}</Button>
            <Button variant="outline" size="sm" disabled={!lastValid || !!busy} onClick={exportXlsx}><Download className="mr-1 h-4 w-4" />Export Excel</Button>
          </div>
          {latestRun?.status === "error" && <p className="mt-3 text-xs text-destructive">{latestRun.error}</p>}
          {stale && <p className="mt-3 text-xs">Results below use an older input version — run again.</p>}
        </Step>
      </div>

      {parsed && !parsed.ok && <p className="mt-6 text-sm text-destructive">{parsed.error}</p>}
      {parsed?.ok && <Results results={parsed.data} />}
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4">
      <h2 className="mb-2 text-sm font-semibold"><span className="mr-2 text-muted-foreground">{n}.</span>{title}</h2>
      {children}
    </section>
  );
}

function fmtKpi(value: number | null, unit: string) {
  if (value == null) return "—";
  if (unit === "ratio") return `${(value * 100).toFixed(1)}%`;
  return fmtNum(value, 0);
}

function Results({ results }: { results: BpResults }) {
  const [viewId, setViewId] = useState(results.views[0]!.id);
  const view = results.views.find((v) => v.id === viewId) ?? results.views[0]!;
  const hasQuarterly = !!view.frequencies.quarterly;
  const [freq, setFreq] = useState<"annual" | "quarterly">("annual");
  const block = freq === "quarterly" && view.frequencies.quarterly ? view.frequencies.quarterly : view.frequencies.annual;
  const failed = results.checks.filter((c) => !c.ok);

  return (
    <div className="mt-8">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {results.kpis.map((k) => (
          <div key={k.label} className="rounded-lg border bg-card p-3">
            <div className="text-xs text-muted-foreground">{k.label}</div>
            <div className="num mt-1 text-lg font-semibold">{k.unit === "text" ? k.note : fmtKpi(k.value, k.unit)}</div>
            {k.unit !== "text" && <div className="text-[11px] text-muted-foreground">{k.unit === "ratio" ? "" : k.unit}{k.note ? ` · ${k.note}` : ""}</div>}
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-lg border bg-card p-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          {failed.length === 0 ? <CheckCircle2 className="h-4 w-4 text-success" /> : <TriangleAlert className="h-4 w-4 text-warning" />}
          Model checks — {results.checks.length - failed.length}/{results.checks.length} OK
        </div>
        <ul className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
          {results.checks.map((c) => (
            <li key={c.name} className="flex items-start gap-1.5">
              {c.ok ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" /> : c.severity === "error"
                ? <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
                : <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />}
              <span>{c.name} <span className="text-muted-foreground">— {c.detail}</span></span>
            </li>
          ))}
        </ul>
        {results.warnings.length > 0 && (
          <ul className="mt-3 space-y-1 border-t pt-3 text-xs text-muted-foreground">{results.warnings.map((w) => <li key={w}>⚠ {w}</li>)}</ul>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <select className="h-9 rounded-md border bg-background px-2 text-sm" value={view.id} onChange={(e) => setViewId(e.target.value)}>
          {results.views.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
        {hasQuarterly && (
          <div className="flex rounded-md border p-0.5 text-xs">
            {(["annual", "quarterly"] as const).map((f) => (
              <button key={f} onClick={() => setFreq(f)} className={cn("rounded px-3 py-1 capitalize", freq === f && "bg-muted font-medium")}>{f}</button>
            ))}
          </div>
        )}
        <span className="text-xs text-muted-foreground">{results.currency} ({results.units}) · engine {results.engine_version}</span>
      </div>

      <Tabs defaultValue="is" className="mt-3">
        <TabsList>
          <TabsTrigger value="is">Income statement</TabsTrigger>
          <TabsTrigger value="bs">Balance sheet</TabsTrigger>
          <TabsTrigger value="cf">Cash flow</TabsTrigger>
          {results.schedules.length > 0 && <TabsTrigger value="sch">Schedules</TabsTrigger>}
        </TabsList>
        <TabsContent value="is"><Statement periods={block.periods} rows={block.statements.income_statement} /></TabsContent>
        <TabsContent value="bs"><Statement periods={block.periods} rows={block.statements.balance_sheet} /></TabsContent>
        <TabsContent value="cf"><Statement periods={block.periods} rows={block.statements.cash_flow} /></TabsContent>
        {results.schedules.length > 0 && (
          <TabsContent value="sch" className="space-y-6">
            {results.schedules.map((s) => (
              <div key={s.id}>
                <h3 className="mb-2 text-sm font-semibold">{s.title}</h3>
                <div className="overflow-x-auto rounded-lg border bg-card">
                  <table className="text-xs">
                    <thead className="bg-muted text-left text-muted-foreground">
                      <tr>{s.columns.map((c) => <th key={c} className="whitespace-nowrap px-3 py-2">{c}</th>)}</tr>
                    </thead>
                    <tbody>
                      {s.rows.map((r, i) => (
                        <tr key={i} className="border-t">
                          {r.map((v, j) => (
                            <td key={j} className={cn("whitespace-nowrap px-3 py-1.5", typeof v === "number" && "num text-right")}>
                              {typeof v === "number" ? fmtNum(v, 0) : v ?? "—"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function Statement({ periods, rows }: { periods: { label: string }[]; rows: BpRow[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-sm">
        <thead className="bg-muted text-xs text-muted-foreground">
          <tr>
            <th className="sticky left-0 z-10 bg-muted px-4 py-2 text-left">Line</th>
            {periods.map((p) => <th key={p.label} className="whitespace-nowrap px-3 py-2 text-right">{p.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            if (r.style === "header") {
              return (
                <tr key={r.key} className="border-t bg-muted/40">
                  <td colSpan={periods.length + 1} className="sticky left-0 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide">{r.label}</td>
                </tr>
              );
            }
            const strong = r.style === "subtotal" || r.style === "total";
            const isCheck = r.style === "check";
            return (
              <tr key={r.key} className={cn("border-t", r.style === "total" && "border-t-2 border-foreground/40", r.style === "memo" && "text-muted-foreground")}>
                <td className={cn("sticky left-0 bg-card px-4 py-1.5", strong && "font-semibold", r.style === "line" && "pl-6")}>{r.label}</td>
                {r.values.map((v, i) => (
                  <td key={i} className={cn("num whitespace-nowrap px-3 py-1.5 text-right", strong && "font-semibold",
                    isCheck && (Math.abs(v) < 1 ? "text-success" : "text-destructive"), !isCheck && v < 0 && "text-destructive/90")}>
                    {isCheck ? (Math.abs(v) < 1 ? "OK" : fmtNum(v, 2)) : Math.abs(v) < 0.5 ? "–" : fmtNum(v, 0)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
