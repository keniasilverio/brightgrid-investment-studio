import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parseEngineResponse, solarAssumptionsSchema } from "./solar-schema";

export const runValuation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: project, error } = await supabase
      .from("projects")
      .select("id, assumptions, assumptions_version")
      .eq("id", data.projectId)
      .single();
    if (error || !project) throw new Error("Project not found");

    const parsed = solarAssumptionsSchema.safeParse(project.assumptions);
    if (!parsed.success) {
      return { ok: false as const, error: "Assumptions are incomplete or invalid. Fix them before running." };
    }

    const { data: run, error: insErr } = await supabase
      .from("valuation_runs")
      .insert({
        project_id: project.id,
        owner_id: userId,
        assumptions_version: project.assumptions_version,
        inputs: parsed.data,
        status: "running",
      })
      .select("id")
      .single();
    if (insErr || !run) throw new Error("Could not record valuation run");

    const finish = async (patch: { status: string; outputs?: unknown; error?: string; engine_version?: string }) => {
      await supabase.from("valuation_runs").update(patch as never).eq("id", run.id);
      await supabase.from("audit_log").insert({
        owner_id: userId,
        project_id: project.id,
        action: "valuation_run",
        details: { run_id: run.id, status: patch.status, assumptions_version: project.assumptions_version },
      });
    };

    const base = process.env["ENGINE_BASE_URL"];
    const key = process.env["ENGINE_API_KEY"];
    if (!base || !key) {
      await finish({ status: "error", error: "Financial engine is not connected yet (missing URL or API key)." });
      return { ok: false as const, runId: run.id, error: "Financial engine is not connected yet." };
    }

    try {
      const res = await fetch(`${base.replace(/\/$/, "")}/api/solar/valuation`, {
        method: "POST",
        headers: { "content-type": "application/json", "X-API-Key": key },
        body: JSON.stringify(parsed.data),
      });
      const text = await res.text();
      if (!res.ok) {
        console.error("engine error", res.status, text.slice(0, 500));
        await finish({ status: "error", error: `Engine returned ${res.status}: ${text.slice(0, 300)}` });
        return { ok: false as const, runId: run.id, error: `Engine returned ${res.status}` };
      }
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        await finish({ status: "error", error: "Engine returned non-JSON response" });
        return { ok: false as const, runId: run.id, error: "Engine returned non-JSON response" };
      }
      const out = parseEngineResponse(json);
      if (!out.ok) {
        await finish({ status: "error", error: out.error, outputs: json });
        return { ok: false as const, runId: run.id, error: out.error };
      }
      await finish({
        status: "valid",
        outputs: out.data,
        ...(out.data.engine_version ? { engine_version: out.data.engine_version } : {}),
      });
      return { ok: true as const, runId: run.id };
    } catch (e) {
      console.error(e);
      await finish({ status: "error", error: "Could not reach the financial engine." });
      return { ok: false as const, runId: run.id, error: "Could not reach the financial engine." };
    }
  });

export const exportExcel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ runId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: run } = await context.supabase
      .from("valuation_runs")
      .select("inputs, status")
      .eq("id", data.runId)
      .single();
    if (!run || run.status !== "valid") return { ok: false as const, error: "Only valid runs can be exported." };
    const base = process.env["ENGINE_BASE_URL"];
    const key = process.env["ENGINE_API_KEY"];
    if (!base || !key) return { ok: false as const, error: "Financial engine is not connected yet." };
    const path = process.env["ENGINE_EXCEL_PATH"] ?? "/api/solar/valuation/excel";
    try {
      const res = await fetch(`${base.replace(/\/$/, "")}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", "X-API-Key": key },
        body: JSON.stringify(run.inputs),
      });
      if (res.status === 404) return { ok: false as const, error: "Requires engine export endpoint (not available yet)." };
      if (!res.ok) return { ok: false as const, error: `Engine export failed (${res.status}).` };
      const buf = new Uint8Array(await res.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]!);
      await context.supabase.from("audit_log").insert({
        owner_id: context.userId,
        action: "excel_export",
        details: { run_id: data.runId },
      });
      return { ok: true as const, base64: btoa(bin) };
    } catch {
      return { ok: false as const, error: "Could not reach the financial engine." };
    }
  });
