import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { asBpDb, bpSectorSchema, parseBpResults } from "./bp-schema";

// Business plan module. All numbers come from the Python engine
// (/api/bp/*); these server functions only move inputs and validated results
// between the engine and the user's private workspace tables.

function engineConfig() {
  const base = process.env["ENGINE_BASE_URL"];
  const key = process.env["ENGINE_API_KEY"];
  if (!base || !key) return null;
  return { base: base.replace(/\/$/, ""), key };
}

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

// Accept only simple workbook filenames returned by the trusted engine.
function workbookFilename(res: Response): string | undefined {
  const disposition = res.headers.get("content-disposition") ?? "";
  const match = /filename="?([A-Za-z0-9_-]+\.xlsx)"?(?:;|$)/i.exec(disposition);
  return match?.[1];
}

async function engineError(res: Response): Promise<string> {
  const text = await res.text();
  try {
    const json = JSON.parse(text) as { detail?: unknown };
    const d = json.detail;
    if (typeof d === "string") return d;
    if (Array.isArray(d)) {
      return d
        .slice(0, 8)
        .map((x) => (typeof x === "object" && x ? `${(x as { loc?: string }).loc ?? ""}: ${(x as { msg?: string }).msg ?? ""}` : String(x)))
        .join("; ");
    }
  } catch {
    /* not JSON */
  }
  return `Engine returned ${res.status}`;
}

const NOT_CONNECTED = "Financial engine is not connected yet (missing URL or API key).";

/** Download the engine workbook (blank or fictional example). */
export const bpDownloadTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ sector: bpSectorSchema, example: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const eng = engineConfig();
    if (!eng) return { ok: false as const, error: NOT_CONNECTED };
    try {
      const res = await fetch(`${eng.base}/api/bp/template/${data.sector}?example=${data.example}`, {
        headers: { "X-API-Key": eng.key },
      });
      if (!res.ok) return { ok: false as const, error: await engineError(res) };
      return { ok: true as const, base64: toBase64(await res.arrayBuffer()), filename: workbookFilename(res) };
    } catch {
      return { ok: false as const, error: "Could not reach the financial engine." };
    }
  });

/** Import a filled input workbook into a workspace as a new, immutable input version. */
export const bpImportInputs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      workspaceId: z.string().uuid(),
      base64: z.string().min(1).max(8_500_000),
      filename: z.string().max(200),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = asBpDb(context.supabase);
    const { data: ws, error } = await db.from("bp_workspaces").select("id, sector").eq("id", data.workspaceId).single();
    if (error || !ws) return { ok: false as const, error: "Workspace not found." };
    const eng = engineConfig();
    if (!eng) return { ok: false as const, error: NOT_CONNECTED };

    const bytes = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0));
    const body = new FormData();
    body.append(
      "file",
      new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
      data.filename,
    );
    let parsed: { sector: string; inputs: unknown; warnings: string[] };
    try {
      const res = await fetch(`${eng.base}/api/bp/import?sector=${ws.sector}`, {
        method: "POST",
        headers: { "X-API-Key": eng.key },
        body,
      });
      if (!res.ok) return { ok: false as const, error: await engineError(res) };
      parsed = (await res.json()) as typeof parsed;
    } catch {
      return { ok: false as const, error: "Could not reach the financial engine." };
    }

    const { data: last } = await db
      .from("bp_input_versions")
      .select("version")
      .eq("workspace_id", ws.id)
      .order("version", { ascending: false })
      .limit(1);
    const version = (last?.[0]?.version ?? 0) + 1;
    const { data: row, error: insErr } = await db
      .from("bp_input_versions")
      .insert({
        workspace_id: ws.id,
        owner_id: context.userId,
        version,
        filename: data.filename,
        inputs: parsed.inputs,
        warnings: parsed.warnings ?? [],
      })
      .select("id, version")
      .single();
    if (insErr || !row) return { ok: false as const, error: "Could not save the inputs." };
    await db.from("audit_log").insert({
      owner_id: context.userId,
      action: "bp_inputs_imported",
      details: { workspace_id: ws.id, input_version: version, filename: data.filename },
    });
    return { ok: true as const, version: row.version, warnings: parsed.warnings ?? [] };
  });

/** Run the engine on the latest input version and store the validated results. */
export const bpRun = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ workspaceId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = asBpDb(context.supabase);
    const { data: ws } = await db.from("bp_workspaces").select("id, sector").eq("id", data.workspaceId).single();
    if (!ws) return { ok: false as const, error: "Workspace not found." };
    const { data: inp } = await db
      .from("bp_input_versions")
      .select("id, version, inputs")
      .eq("workspace_id", ws.id)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!inp) return { ok: false as const, error: "Import the inputs first." };

    const { data: run, error: runErr } = await db
      .from("bp_runs")
      .insert({ workspace_id: ws.id, input_version_id: inp.id, owner_id: context.userId, status: "running" })
      .select("id")
      .single();
    if (runErr || !run) return { ok: false as const, error: "Could not record the run." };

    const finish = async (patch: { status: "valid" | "error"; results?: unknown; error?: string; engine_version?: string }) => {
      await db.from("bp_runs").update(patch).eq("id", run.id);
      await db.from("audit_log").insert({
        owner_id: context.userId,
        action: "bp_run",
        details: { workspace_id: ws.id, run_id: run.id, input_version: inp.version, status: patch.status },
      });
    };

    const eng = engineConfig();
    if (!eng) {
      await finish({ status: "error", error: NOT_CONNECTED });
      return { ok: false as const, error: NOT_CONNECTED };
    }
    try {
      const res = await fetch(`${eng.base}/api/bp/calculate`, {
        method: "POST",
        headers: { "content-type": "application/json", "X-API-Key": eng.key },
        body: JSON.stringify({ sector: ws.sector, inputs: inp.inputs }),
      });
      if (!res.ok) {
        const msg = await engineError(res);
        await finish({ status: "error", error: msg });
        return { ok: false as const, error: msg };
      }
      const out = parseBpResults(await res.json());
      if (!out.ok) {
        await finish({ status: "error", error: out.error });
        return { ok: false as const, error: out.error };
      }
      await finish({ status: "valid", results: out.data, engine_version: out.data.engine_version });
      return { ok: true as const, runId: run.id };
    } catch {
      await finish({ status: "error", error: "Could not reach the financial engine." });
      return { ok: false as const, error: "Could not reach the financial engine." };
    }
  });

/** Export the workbook for a valid run using its own input version. Legacy solar exports are values-only. */
export const bpExportResults = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ runId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = asBpDb(context.supabase);
    const { data: run } = await db
      .from("bp_runs")
      .select("id, status, workspace_id, input_version_id")
      .eq("id", data.runId)
      .single();
    if (!run || run.status !== "valid") return { ok: false as const, error: "Only valid runs can be exported." };
    const [{ data: ws }, { data: inp }] = await Promise.all([
      db.from("bp_workspaces").select("sector").eq("id", run.workspace_id).single(),
      db.from("bp_input_versions").select("inputs").eq("id", run.input_version_id).single(),
    ]);
    if (!ws || !inp) return { ok: false as const, error: "Run inputs not found." };
    const eng = engineConfig();
    if (!eng) return { ok: false as const, error: NOT_CONNECTED };
    try {
      const res = await fetch(`${eng.base}/api/bp/export`, {
        method: "POST",
        headers: { "content-type": "application/json", "X-API-Key": eng.key },
        body: JSON.stringify({ sector: ws.sector, inputs: inp.inputs }),
      });
      if (!res.ok) return { ok: false as const, error: await engineError(res) };
      await db.from("audit_log").insert({
        owner_id: context.userId,
        action: "bp_export",
        details: { workspace_id: run.workspace_id, run_id: run.id },
      });
      return { ok: true as const, base64: toBase64(await res.arrayBuffer()), filename: workbookFilename(res) };
    } catch {
      return { ok: false as const, error: "Could not reach the financial engine." };
    }
  });
