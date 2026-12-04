import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Building2, CheckCircle2, Database, FileUp, Plus, RefreshCw, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  workspaceDb, workflowLanes,
  type CompanyRecord, type CompanyRole, type GroupRecord, type GroupType,
  type ReviewStatus, type TaskRecord, type TaskStatus,
} from "@/lib/company-workspace-db";

export const Route = createFileRoute("/_authenticated/portfolio")({
  head: () => ({ meta: [{ title: "Private Company Workspace — BrightGrid" }] }),
  component: CompanyWorkspace,
});

type ImportedStage = {
  id: string; title: string; owner: string;
  status: "Done" | "In progress" | "Blocked" | "To do" | "Data Review";
  notes: string;
};
type ImportedWorkspace = {
  format: string;
  companies: { name: string; portfolios: { name: string; stages: ImportedStage[] }[] }[];
};
const importedStatus: Record<ImportedStage["status"], TaskStatus> = {
  "Done": "done", "In progress": "in_progress", "Blocked": "blocked",
  "To do": "todo", "Data Review": "data_review",
};
const isEditor = (role: CompanyRole | null) => role === "admin" || role === "editor";
const isReviewer = (role: CompanyRole | null) => role === "admin" || role === "reviewer";

function CompanyWorkspace() {
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [groupId, setGroupId] = useState("");
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [role, setRole] = useState<CompanyRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState("");
  const [newGroup, setNewGroup] = useState("");
  const [groupType, setGroupType] = useState<GroupType>("portfolio");
  const [newTask, setNewTask] = useState("");
  const [newOwner, setNewOwner] = useState("");
  const [dragging, setDragging] = useState("");
  const [importing, setImporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: userResult, error: userError } = await supabase.auth.getUser();
      if (userError || !userResult.user) throw new Error("Sign in to access your workspace.");
      const { data: companyRows, error: companyError } = await workspaceDb.from("companies").select("*").order("name");
      if (companyError) throw companyError;
      const authorized = companyRows ?? [];
      setCompanies(authorized);
      if (!authorized.length) {
        setRole(null); setGroups([]); setTasks([]); setCompanyId(""); setGroupId("");
        return;
      }
      const selectedId = authorized.some(c => c.id === companyId) ? companyId : authorized[0]!.id;
      setCompanyId(selectedId);
      const [memberships, groupResult, taskResult] = await Promise.all([
        workspaceDb.from("company_memberships").select("*").eq("company_id", selectedId),
        workspaceDb.from("company_work_groups").select("*").eq("company_id", selectedId).order("name"),
        workspaceDb.from("company_tasks").select("*").eq("company_id", selectedId).order("sort_order"),
      ]);
      if (memberships.error) throw memberships.error;
      if (groupResult.error) throw groupResult.error;
      if (taskResult.error) throw taskResult.error;
      setRole(memberships.data?.find(m => m.user_id === userResult.user.id)?.role ?? null);
      setGroups(groupResult.data ?? []);
      setTasks(taskResult.data ?? []);
      setGroupId(current => (groupResult.data ?? []).some(g => g.id === current) ? current : (groupResult.data?.[0]?.id ?? ""));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load workspace.");
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => { void load(); }, [load]);

  const company = companies.find(c => c.id === companyId);
  const group = groups.find(g => g.id === groupId);
  const groupTasks = tasks.filter(t => t.group_id === groupId);
  const canEdit = isEditor(role);
  const canReview = isReviewer(role);

  async function addGroup() {
    if (!company || !canEdit || !newGroup.trim()) return;
    setSaving("group");
    const { data, error: insertError } = await workspaceDb.from("company_work_groups")
      .insert({ company_id: company.id, name: newGroup.trim(), group_type: groupType })
      .select("*").single();
    setSaving("");
    if (insertError) { toast.error(insertError.message); return; }
    setGroups(old => [...old, data]);
    setGroupId(data.id); setNewGroup("");
    toast.success("Group saved securely.");
  }

  async function addTask() {
    if (!company || !group || !canEdit || !newTask.trim()) return;
    setSaving("new-task");
    const { data, error: insertError } = await workspaceDb.from("company_tasks")
      .insert({ company_id: company.id, group_id: group.id, title: newTask.trim(),
        owner_label: newOwner.trim() || "Unassigned", sort_order: groupTasks.length })
      .select("*").single();
    setSaving("");
    if (insertError) { toast.error(insertError.message); return; }
    setTasks(old => [...old, data]); setNewTask(""); setNewOwner("");
    toast.success("Task saved securely.");
  }

  const updateTask = useCallback(async (id: string, changes: Partial<TaskRecord>) => {
    if (!companyId || (!canEdit && !canReview)) return;
    setSaving(id);
    const { data, error: updateError } = await workspaceDb.from("company_tasks")
      .update(changes).eq("id", id).eq("company_id", companyId).select("*").single();
    setSaving("");
    if (updateError) {
      toast.error(updateError.message);
      return;
    }
    setTasks(old => old.map(t => t.id === id ? data : t));
    toast.success("Saved to company workspace.");
  }, [companyId, canEdit, canReview]);

  async function setReview(task: TaskRecord, status: ReviewStatus) {
    if (!canReview) return;
    await updateTask(task.id, { review_status: status });
  }

  async function importWorkspace(file?: File) {
    if (!file || !company || !canEdit) return;
    if (file.size > 2_000_000) { toast.error("Maximum import file size is 2 MB."); return; }
    setImporting(true);
    try {
      const payload: ImportedWorkspace = JSON.parse(await file.text());
      if (payload.format !== "brightgrid-workspace-v1" || !Array.isArray(payload.companies) ||
          payload.companies.length !== 1 || !Array.isArray(payload.companies[0]?.portfolios) ||
          payload.companies[0].name.trim().toLowerCase() !== company.name.trim().toLowerCase()) {
        throw new Error("Import file must contain only the current authorized company.");
      }
      if (payload.companies[0].portfolios.length > 200) throw new Error("Too many groups.");
      const importedGroups = [...groups];
      const importedTasks = [...tasks];
      let added = 0;
      for (const incomingGroup of payload.companies[0].portfolios) {
        if (typeof incomingGroup.name !== "string" || incomingGroup.name.length > 200 ||
            !Array.isArray(incomingGroup.stages) || incomingGroup.stages.length > 500) {
          throw new Error("Invalid group or task data.");
        }
        let existingGroup = importedGroups.find(g => g.company_id === company.id && g.name === incomingGroup.name);
        if (!existingGroup) {
          const result = await workspaceDb.from("company_work_groups")
            .insert({ company_id: company.id, name: incomingGroup.name, group_type: "portfolio" }).select("*").single();
          if (result.error) throw result.error;
          existingGroup = result.data;
          importedGroups.push(existingGroup);
        }
        for (const [idx, entry] of incomingGroup.stages.entries()) {
          if (typeof entry.title !== "string" || !entry.title.trim() || entry.title.length > 500 ||
              typeof entry.notes !== "string" || entry.notes.length > 10000 ||
              typeof entry.owner !== "string" || entry.owner.length > 200 ||
              !(entry.status in importedStatus)) throw new Error("Invalid task in import file.");
          if (importedTasks.some(t => t.group_id === existingGroup.id && t.title === entry.title)) continue;
          const result = await workspaceDb.from("company_tasks").insert({
            company_id: company.id, group_id: existingGroup.id,
            title: entry.title, notes: entry.notes, owner_label: entry.owner || "Unassigned",
            status: importedStatus[entry.status], sort_order: idx,
            // Original source statuses do not constitute a signed-off data review.
            review_status: entry.status === "Data Review" ? "pending" : "not_submitted",
          }).select("*").single();
          if (result.error) throw result.error;
          importedTasks.push(result.data);
          added++;
        }
      }
      setGroups(importedGroups); setTasks(importedTasks);
      setGroupId(importedGroups[0]?.id ?? "");
      toast.success(String(added) + " tasks imported into your private company database.");
    } catch (e) {
      toast.error((e instanceof Error ? e.message : "Import failed") + " You can retry safely; existing tasks are skipped.");
      await load();
    } finally {
      setImporting(false);
    }
  }

  if (loading) return <div className="p-8 text-muted-foreground">Loading your secure workspace…</div>;

  return <div className="mx-auto max-w-7xl space-y-6 p-6 md:p-8">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground"><ShieldCheck className="h-4 w-4"/> Private company workspace</div>
        <h1 className="mt-2 text-3xl font-semibold">Company Work Map</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your portfolios, owners, blockers and financial data review — saved to the company account.</p>
      </div>
      <button type="button" onClick={() => void load()} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"><RefreshCw className="h-4 w-4"/> Refresh</button>
    </div>

    {error && <div role="alert" className="rounded-lg border border-destructive p-4 text-sm text-destructive">
      <strong>Secure workspace not ready.</strong> {error}
      <p className="mt-2">The Supabase company migration and your membership must be configured before this board can save data. No local fallback is used.</p>
    </div>}
    {!error && !companies.length && <div className="rounded-lg border bg-card p-6">
      <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-5 w-5"/> Private access required</h2>
      <p className="mt-2 text-sm text-muted-foreground">This login has not been assigned to a company. Ask the workspace administrator to authorize your account. Company data is never shown to unapproved accounts.</p>
    </div>}
    {company && !error && <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <div className="flex items-center gap-2"><Building2 className="h-5 w-5"/><span className="font-semibold">{company.name}</span>
          <span className="rounded bg-muted px-2 py-1 text-xs">{role ?? "No role"}</span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground"><Database className="h-3.5 w-3.5"/> Supabase</span>
        </div>
        {companies.length > 1 && <select aria-label="Company" className="rounded border bg-background p-2 text-sm" value={companyId}
          onChange={e => { setCompanyId(e.target.value); setGroupId(""); }}>{
            companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)
          }</select>}
        {canEdit && <label className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted">
          <FileUp className="h-4 w-4"/>{importing ? "Importing…" : "Import workspace JSON"}
          <input type="file" accept=".json,application/json" className="sr-only" disabled={importing}
            onChange={e => { void importWorkspace(e.target.files?.[0]); e.target.value = ""; }}/>
        </label>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{workflowLanes.map(lane =>
        <div key={lane.id} className="rounded-lg border bg-card p-4"><div className="text-sm text-muted-foreground">{lane.label}</div>
          <div className="mt-2 text-3xl font-semibold">{tasks.filter(t => t.status === lane.id).length}</div></div>)}
      </div>
      <section className="rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Portfolios / Projects / Teams</h2>
          {canEdit && <div className="flex flex-wrap gap-2">
            <select aria-label="Group type" className="rounded-md border bg-background px-2 py-2 text-sm" value={groupType}
              onChange={e => setGroupType(e.target.value as GroupType)}>
              <option value="portfolio">Portfolio</option><option value="project">Project</option>
              <option value="department">Department</option><option value="other">Other</option>
            </select>
            <input aria-label="Group name" className="w-40 rounded-md border bg-background px-3 py-2 text-sm" placeholder="New group"
              value={newGroup} onChange={e => setNewGroup(e.target.value)}/>
            <button disabled={saving === "group"} onClick={() => void addGroup()} className="flex items-center gap-1 rounded-md border px-3 py-2 text-sm"><Plus className="h-4 w-4"/> Add</button>
          </div>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">{groups.map(g =>
          <button key={g.id} onClick={() => setGroupId(g.id)} className={"rounded-full border px-4 py-2 text-sm " +
            (g.id === groupId ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
            {g.name} <span className="opacity-70">· {tasks.filter(t => t.group_id === g.id).length}</span>
          </button>)}</div>
        {groups.length === 0 && <p className="mt-4 text-sm text-muted-foreground">No company groups yet. Create a group or import your existing work map.</p>}
      </section>
      {group && <section className="space-y-4">
        <h2 className="text-xl font-semibold">{group.name} — Task board</h2>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">{workflowLanes.map(lane =>
          <div key={lane.id} onDragOver={e => { if (canEdit) e.preventDefault(); }}
            onDrop={e => { e.preventDefault(); if (dragging && canEdit) void updateTask(dragging,
              lane.id === "data_review" ? { status: lane.id, review_status: "pending" } : { status: lane.id }
            ); setDragging(""); }}
            className="min-h-48 rounded-xl border bg-muted/30 p-3">
            <h3 className="mb-3 text-sm font-semibold">{lane.label} <span className="text-muted-foreground">({groupTasks.filter(t => t.status === lane.id).length})</span></h3>
            <div className="space-y-2">{groupTasks.filter(t => t.status === lane.id).map(task =>
              <TaskCard key={task.id} task={task} canEdit={canEdit} canReview={canReview}
                disabled={saving === task.id} onDrag={() => setDragging(task.id)} onDragEnd={() => setDragging("")}
                onSave={updateTask} onReview={setReview}/>)}</div>
          </div>)}</div>
        {canEdit && <div className="flex flex-wrap gap-2 rounded-lg border bg-card p-3">
          <input className="min-w-48 flex-1 rounded-md border bg-background px-3 py-2 text-sm" placeholder="New deliverable / task"
            value={newTask} onChange={e => setNewTask(e.target.value)}/>
          <input className="w-44 rounded-md border bg-background px-3 py-2 text-sm" placeholder="Responsible person"
            value={newOwner} onChange={e => setNewOwner(e.target.value)}/>
          <button disabled={saving === "new-task"} onClick={() => void addTask()}
            className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">Add task</button>
        </div>}
        <p className="flex items-start gap-2 text-xs text-muted-foreground"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0"/>
          Changes are saved to your company database. Imported historical "Done" entries are not automatically approved;
          a reviewer must explicitly sign off. Tasks moving to Done require an approved review.</p>
      </section>}
    </>}
  </div>;
}

function TaskCard({ task, canEdit, canReview, disabled, onDrag, onDragEnd, onSave, onReview }: {
  task: TaskRecord; canEdit: boolean; canReview: boolean; disabled: boolean;
  onDrag: () => void; onDragEnd: () => void;
  onSave: (id: string, changes: Partial<TaskRecord>) => Promise<void>;
  onReview: (task: TaskRecord, status: ReviewStatus) => Promise<void>;
}) {
  const [owner, setOwner] = useState(task.owner_label);
  const [notes, setNotes] = useState(task.notes);
  const [reviewNotes, setReviewNotes] = useState(task.review_notes);
  useEffect(() => { setOwner(task.owner_label); setNotes(task.notes); setReviewNotes(task.review_notes); },
    [task.id, task.owner_label, task.notes, task.review_notes]);
  const dirty = (canEdit && (owner !== task.owner_label || notes !== task.notes)) ||
    (canReview && reviewNotes !== task.review_notes);
  useEffect(() => {
    if (!dirty || disabled) return;
    const changes: Partial<TaskRecord> = {};
    if (canEdit && owner !== task.owner_label) changes.owner_label = owner;
    if (canEdit && notes !== task.notes) changes.notes = notes;
    if (canReview && reviewNotes !== task.review_notes) changes.review_notes = reviewNotes;
    const timeout = window.setTimeout(() => { void onSave(task.id, changes); }, 900);
    return () => window.clearTimeout(timeout);
  }, [dirty, disabled, owner, notes, reviewNotes, task.id, task.owner_label, task.notes,
    task.review_notes, canEdit, canReview, onSave]);
  return <div draggable={canEdit && !disabled} onDragStart={onDrag} onDragEnd={onDragEnd}
    className="rounded-lg border bg-card p-3 text-sm shadow-sm">
    <p className="font-semibold">{task.title}</p>
    <div className="mt-2 text-xs text-muted-foreground">Owner</div>
    <input aria-label={"Owner for " + task.title} disabled={!canEdit || disabled}
      className="mt-1 w-full rounded-md border bg-background px-2 py-1 text-xs" value={owner}
      onChange={e => setOwner(e.target.value)}/>
    <div className="mt-2 text-xs text-muted-foreground">Notes / next action</div>
    <textarea aria-label={"Notes for " + task.title} rows={3} disabled={!canEdit || disabled}
      className="mt-1 w-full resize-y rounded-md border bg-background p-2 text-xs" value={notes}
      onChange={e => setNotes(e.target.value)}/>
    <div className="mt-2 text-xs text-muted-foreground">Data review: <strong>{task.review_status.replaceAll("_", " ")}</strong></div>
    {task.reviewed_at && <p className="mt-1 text-xs text-muted-foreground">Reviewed {new Date(task.reviewed_at).toLocaleDateString()}</p>}
    {canReview && <div className="mt-2 flex flex-wrap gap-1">
      <button type="button" disabled={disabled || task.review_status === "approved"}
        onClick={() => void onReview(task, "approved")}
        className="rounded border px-2 py-1 text-xs hover:bg-muted">Approve review</button>
      <button type="button" disabled={disabled}
        onClick={() => void onReview(task, "changes_requested")}
        className="rounded border px-2 py-1 text-xs hover:bg-muted">Request changes</button>
    </div>}
    {(canReview || !!task.review_notes) && <>
      <div className="mt-2 text-xs text-muted-foreground">Review notes</div>
      <textarea aria-label={"Review notes for " + task.title} rows={2} disabled={!canReview || disabled}
        className="mt-1 w-full resize-y rounded border bg-background p-2 text-xs" value={reviewNotes}
        onChange={e => setReviewNotes(e.target.value)}/>
    </>}
    {disabled && <p role="status" className="mt-2 text-xs text-muted-foreground">Saving…</p>}
    {!disabled && dirty && <p role="status" className="mt-2 text-xs text-muted-foreground">Unsaved edits · auto-saving…</p>}
  </div>;
}