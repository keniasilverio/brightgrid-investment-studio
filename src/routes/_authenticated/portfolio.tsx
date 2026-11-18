import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Building2, Plus, CheckCircle2, Clock3, AlertCircle, Workflow } from "lucide-react";

export const Route = createFileRoute("/_authenticated/portfolio")({
  head: () => ({ meta: [{ title: "Company Workspace — CFO AI" }] }),
  component: CompanyWorkspace,
});

type Stage = { id: string; title: string; owner: string; status: "Done" | "In progress" | "Blocked" | "To do" | "Data Review"; notes: string };
type Portfolio = { id: string; name: string; stages: Stage[] };
type Company = { id: string; name: string; portfolios: Portfolio[] };
const examples: Company[] = [{
  id: "demo", name: "Example Energy Group (fictional)", portfolios: [
    { id: "pv1", name: "Solar Portfolio A", stages: [
      { id: "a1", title: "Technical data & asset register", owner: "Asset Management", status: "Done", notes: "Capacity, yield and COD verified" },
      { id: "a2", title: "Operating forecast", owner: "Finance", status: "In progress", notes: "Review production and OPEX assumptions" },
      { id: "a3", title: "Debt reconciliation", owner: "Finance", status: "Blocked", notes: "Awaiting lender amortization schedule" },
      { id: "a4", title: "Valuation & investment decision", owner: "Investment Team", status: "To do", notes: "Depends on debt reconciliation" },
    ]},
    { id: "pv2", name: "Solar + BESS Pipeline", stages: [
      { id: "b1", title: "Technical data", owner: "Development", status: "Done", notes: "PV and storage sizing available" },
      { id: "b2", title: "BESS revenue forecast", owner: "External Consultant", status: "Blocked", notes: "Awaiting updated market forecast" },
      { id: "b3", title: "PPA pricing", owner: "Commercial", status: "In progress", notes: "Validate proposed contract assumptions" },
      { id: "b4", title: "Investment committee package", owner: "Finance", status: "To do", notes: "Requires completed forecasts" },
    ]},
  ],
}];
const statusStyle: Record<Stage["status"], string> = {
  Done: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  "In progress": "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  "Data Review": "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  Blocked: "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
  "To do": "border-border bg-muted text-muted-foreground",
};

function CompanyWorkspace() {
  const [companies, setCompanies] = useState<Company[]>(examples);
  const [loaded, setLoaded] = useState(false);
  const [importMessage, setImportMessage] = useState("");
  const [companyId, setCompanyId] = useState("demo");
  const [portfolioId, setPortfolioId] = useState("pv1");
  const [companyName, setCompanyName] = useState("");
  const [portfolioName, setPortfolioName] = useState("");
  const [newTask, setNewTask] = useState("");
  const [newOwner, setNewOwner] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const [entityLabel, setEntityLabel] = useState("Portfolios");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("brightgrid-private-workmap-v1");
      if (saved) {
        const parsed = JSON.parse(saved) as Company[];
        if (Array.isArray(parsed) && parsed.length && parsed.every(c => typeof c.name === "string" && Array.isArray(c.portfolios))) {
          setCompanies(parsed);
          setCompanyId(parsed[0].id);
          setPortfolioId(parsed[0].portfolios[0]?.id ?? "");
        }
      }
    } catch { /* Storage unavailable or invalid; retain fictional sample */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) {
      try { localStorage.setItem("brightgrid-private-workmap-v1", JSON.stringify(companies)); }
      catch { setImportMessage("Browser storage unavailable. Export a backup before leaving."); }
    }
  }, [companies, loaded]);
  async function importWorkspace(file?: File) {
    if (!file) return;
    if (file.size > 2_000_000) { setImportMessage("File too large (maximum 2 MB)."); return; }
    try {
      const payload = JSON.parse(await file.text());
      if (payload.format !== "brightgrid-workspace-v1" || !Array.isArray(payload.companies) ||
          !payload.companies.length || payload.companies.some((c: Company) =>
          typeof c.id !== "string" || typeof c.name !== "string" || !Array.isArray(c.portfolios) ||
          c.portfolios.some(p => typeof p.id !== "string" || typeof p.name !== "string" || !Array.isArray(p.stages) ||
          p.stages.some(st => typeof st.id !== "string" || typeof st.title !== "string" ||
            typeof st.owner !== "string" || typeof st.notes !== "string" ||
            !["Done","In progress","Blocked","To do","Data Review"].includes(st.status)))))
        throw new Error("Invalid workspace file");
      const incoming = payload.companies as Company[];
      setCompanies(incoming); setCompanyId(incoming[0].id);
      setPortfolioId(incoming[0].portfolios[0]?.id ?? "");
      setImportMessage("Workspace imported locally. Your original source file remains unchanged.");
    } catch { setImportMessage("Could not import. Select a valid BrightGrid workspace JSON file."); }
  }
  function exportWorkspace() {
    const blob = new Blob([JSON.stringify({ format: "brightgrid-workspace-v1", companies }, null, 2)], {type:"application/json"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href=url; link.download="brightgrid-workspace-backup.json"; link.click();
    URL.revokeObjectURL(url);
  }
  const company = companies.find(c => c.id === companyId) ?? companies[0];
  const portfolio = company.portfolios.find(p => p.id === portfolioId) ?? company.portfolios[0];
  const allStages = company.portfolios.flatMap(p => p.stages);
  const counts = (status: Stage["status"]) => allStages.filter(s => s.status === status).length;
  function updateStage(id: string, changes: Partial<Stage>) {
    setCompanies(old => old.map(c => c.id !== company.id ? c : { ...c, portfolios: c.portfolios.map(p => ({ ...p, stages: p.stages.map(s => s.id === id ? { ...s, ...changes } : s) })) }));
  }
  function moveStage(id: string, status: Stage["status"]) {
    updateStage(id, { status });
    setDragId(null);
  }
  function addCompany() {
    const name = companyName.trim(); if (!name) return;
    const id = crypto.randomUUID();
    setCompanies(old => [...old, { id, name, portfolios: [] }]);
    setCompanyId(id); setPortfolioId(""); setCompanyName("");
  }
  function addPortfolio() {
    const name = portfolioName.trim(); if (!name) return;
    const id = crypto.randomUUID();
    setCompanies(old => old.map(c => c.id === company.id ? { ...c, portfolios: [...c.portfolios, { id, name, stages: [] }] } : c));
    setPortfolioId(id); setPortfolioName("");
  }
  function addTask() {
    const title = newTask.trim(); if (!title || !portfolio) return;
    setCompanies(old => old.map(c => c.id === company.id ? { ...c, portfolios: c.portfolios.map(p => p.id === portfolio.id ? { ...p, stages: [...p.stages, { id: crypto.randomUUID(), title, owner: newOwner.trim() || "Unassigned", status: "To do", notes: "" }] } : p) } : c));
    setNewTask(""); setNewOwner("");
  }
  return <div className="mx-auto max-w-7xl space-y-6 p-6 md:p-8">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground"><Building2 className="h-4 w-4"/> Company workspace</div>
        <h1 className="mt-2 text-3xl font-semibold">Company Work Map</h1>
        <p className="mt-1 text-sm text-muted-foreground">Organize work by portfolio, project or team. Drag tasks between stages, assign owners and review financial data before approval.</p></div>
      <select aria-label="Select company" className="rounded-md border bg-background px-3 py-2 text-sm" value={company.id} onChange={e => {setCompanyId(e.target.value);setPortfolioId("");}}>
        {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </div>
    <div className="rounded-lg border bg-card p-4"><h2 className="font-semibold">Data review & approval checklist</h2><p className="mt-1 text-sm text-muted-foreground">Before marking financial deliverables as Done, verify input source, units and dates, Excel formulas, debt schedule, reconciliation, and reviewer sign-off. The prototype does not automatically validate these checks or enforce approval.</p></div>
    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm"><strong>Local workspace — not yet approved for confidential company data.</strong> Changes are saved only in this browser, not in your company account or shared database. Anyone with access to this browser profile may be able to read them. Do not import confidential company information until secure Supabase storage and access controls are deployed and verified.</div>
    <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3">
      <label className="cursor-pointer rounded-md border px-3 py-2 text-sm hover:bg-muted">Import workspace JSON<input type="file" accept=".json,application/json" className="sr-only" onChange={e => {void importWorkspace(e.target.files?.[0]);e.target.value="";}}/></label>
      <button type="button" className="rounded-md border px-3 py-2 text-sm hover:bg-muted" onClick={exportWorkspace}>Export backup JSON</button>
      {importMessage && <span role="status" className="text-xs text-muted-foreground">{importMessage}</span>}
    </div>
    <div className="flex flex-wrap gap-2">
      <input className="rounded-md border bg-background px-3 py-2 text-sm" placeholder="New company name" value={companyName} onChange={e => setCompanyName(e.target.value)}/>
      <button className="flex items-center gap-1 rounded-md border px-3 py-2 text-sm hover:bg-muted" onClick={addCompany}><Plus className="h-4 w-4"/> Add company</button>
    </div>
    <div className="flex flex-wrap items-center gap-2"><label htmlFor="group-label" className="text-sm text-muted-foreground">Organize by</label><input id="group-label" className="w-40 rounded-md border bg-background px-3 py-2 text-sm" value={entityLabel} onChange={e => setEntityLabel(e.target.value)} placeholder="Projects / Portfolios"/></div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {([{label:"Done",value:counts("Done"),icon:CheckCircle2},{label:"In progress",value:counts("In progress"),icon:Clock3},{label:"Blocked",value:counts("Blocked"),icon:AlertCircle},{label:"To do",value:counts("To do"),icon:Workflow}] as const).map(k => <div key={k.label} className="rounded-lg border bg-card p-4"><div className="flex items-center gap-2 text-sm text-muted-foreground"><k.icon className="h-4 w-4"/>{k.label}</div><div className="mt-2 text-3xl font-semibold">{k.value}</div></div>)}
    </div>
    <div className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">{entityLabel || "Work groups"}</h2><div className="flex gap-2"><input className="w-44 rounded-md border bg-background px-3 py-2 text-sm" placeholder={`New ${(entityLabel || "group").toLowerCase().replace(/s$/, "")}`} value={portfolioName} onChange={e => setPortfolioName(e.target.value)}/><button onClick={addPortfolio} className="rounded-md border px-3 py-2 text-sm">Add</button></div></div>
      <div className="mt-4 flex flex-wrap gap-2">{company.portfolios.map(p => <button key={p.id} onClick={() => setPortfolioId(p.id)} className={`rounded-full border px-4 py-2 text-sm ${portfolio?.id === p.id ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>{p.name} · {p.stages.length}</button>)}</div>
    </div>
    {portfolio ? <div className="space-y-4">
      <h2 className="text-xl font-semibold">{portfolio.name} — Workflow map</h2>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{portfolio.stages.map((s, index) => <div key={s.id} draggable onDragStart={e => { e.dataTransfer.setData("text/plain", s.id); setDragId(s.id); }} onDragEnd={() => setDragId(null)} className="cursor-grab rounded-xl border bg-card p-4 active:cursor-grabbing">
        <div className="mb-3 flex items-center justify-between"><span className="text-xs text-muted-foreground">STEP {index + 1}</span><select aria-label={`Status for ${s.title}`} value={s.status} onChange={e => updateStage(s.id, {status: e.target.value as Stage["status"]})} className={`max-w-32 rounded-md border px-2 py-1 text-xs ${statusStyle[s.status]}`}>{(["Done","In progress","Blocked","Data Review","To do"] as const).map(v => <option key={v}>{v}</option>)}</select></div>
        <h3 className="min-h-12 font-semibold">{s.title}</h3><label className="mt-3 block text-xs text-muted-foreground">Current owner</label><input aria-label={`Owner for ${s.title}`} className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm" value={s.owner} onChange={e => updateStage(s.id, {owner:e.target.value})}/>
        <label className="mt-3 block text-xs text-muted-foreground">What's missing / next action</label><textarea aria-label={`Next action for ${s.title}`} rows={3} className="mt-1 w-full resize-y rounded-md border bg-background px-2 py-1.5 text-sm" value={s.notes} onChange={e => updateStage(s.id, {notes:e.target.value})}/>
      </div>)}</div>
      <div className="rounded-xl border bg-card p-4">
        <h3 className="font-semibold">Drag tasks to update their status</h3>
        <p className="mt-1 text-xs text-muted-foreground">Move a task to Data Review when the source data is ready for validation. Approval must be recorded explicitly.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">{(["To do","In progress","Blocked","Data Review","Done"] as const).map(status => <div key={status} onDragOver={e => e.preventDefault()} onDrop={e => {e.preventDefault(); const id = e.dataTransfer.getData("text/plain") || dragId; if (id) moveStage(id, status);}} className="min-h-28 rounded-lg border border-dashed bg-muted/30 p-3"><h4 className="mb-2 text-sm font-semibold">{status}</h4><p className="text-xs text-muted-foreground">{portfolio.stages.filter(s => s.status === status).length} tasks</p><div className="mt-2 space-y-1">{portfolio.stages.filter(s => s.status === status).map(s => <div key={s.id} className="rounded border bg-card px-2 py-1.5 text-xs">{s.title}</div>)}</div></div>)}</div>
      </div>
      <div className="flex flex-wrap gap-2 rounded-lg border bg-card p-3"><input className="min-w-48 flex-1 rounded-md border bg-background px-3 py-2 text-sm" placeholder="New workflow step / deliverable" value={newTask} onChange={e => setNewTask(e.target.value)}/><input className="w-40 rounded-md border bg-background px-3 py-2 text-sm" placeholder="Responsible person" value={newOwner} onChange={e => setNewOwner(e.target.value)}/><button className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground" onClick={addTask}>Add step</button></div>
    </div> : <div className="rounded-lg border p-8 text-center text-muted-foreground">Create a group to start building its workflow map.</div>}
  </div>;
}
