import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parseEngineResponse, solarAssumptionsSchema, type SolarAssumptions } from "./solar-schema";

// Translate the UI schema into the Python engine's supported Phase 1 inputs.
// Unsupported inputs remain visible in the UI but must not be represented as calculated.
function engineInputs(a: SolarAssumptions) {
  const price = a.revenue_model === "eeg_fit" ? a.fit_eur_mwh :
    a.revenue_model === "ppa" ? a.ppa_eur_mwh : a.merchant_eur_mwh;
  return {
    capacity_kwp: a.capacity_kwp,
    specific_yield_kwh_kwp: a.specific_yield_kwh_kwp,
    price_eur_mwh: price,
    capex_eur_kwp: a.capex_eur_per_kwp,
    opex_eur_kwp_year: a.om_eur_per_kwp_yr + a.insurance_eur_per_kwp_yr +
      (a.land_lease_eur_yr + a.other_opex_eur_yr) / a.capacity_kwp,
    degradation: a.degradation_pct / 100,
    discount_rate: a.discount_rate_pct / 100,
    years: a.lifetime_years,
    debt_fraction: a.debt_fraction_pct / 100,
    debt_interest_rate: a.debt_interest_rate_pct / 100,
    debt_tenor_years: a.debt_tenor_years,
  };
}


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
        body: JSON.stringify(engineInputs(parsed.data)),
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
        body: JSON.stringify(engineInputs(solarAssumptionsSchema.parse(run.inputs))),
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

/** Fetch a standard, formula-auditable input template from the Python engine. */
export const downloadSolarTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const base = process.env["ENGINE_BASE_URL"];
    const key = process.env["ENGINE_API_KEY"];
    if (!base || !key) return { ok: false as const, error: "Financial engine is not connected." };
    const res = await fetch(`${base.replace(/\/$/, "")}/api/solar/template`, {
      headers: { "X-API-Key": key },
    });
    if (!res.ok) return { ok: false as const, error: `Template download failed (${res.status}).` };
    const buf = new Uint8Array(await res.arrayBuffer());
    let bin = "";
    for (const byte of buf) bin += String.fromCharCode(byte);
    return { ok: true as const, base64: btoa(bin) };
  });

/** Import only the documented Phase 1 input template. No financial math runs here. */
export const importSolarTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ base64: z.string().min(1).max(6_000_000), filename: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => {
    const base = process.env["ENGINE_BASE_URL"];
    const key = process.env["ENGINE_API_KEY"];
    if (!base || !key) return { ok: false as const, error: "Financial engine is not connected." };
    const bytes = Uint8Array.from(atob(data.base64), c => c.charCodeAt(0));
    const body = new FormData();
    body.append("file", new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), data.filename);
    const res = await fetch(`${base.replace(/\/$/, "")}/api/solar/import`, {
      method: "POST", headers: { "X-API-Key": key }, body,
    });
    if (!res.ok) return { ok: false as const, error: `Excel import failed (${res.status}). Check the template and inputs.` };
    const json = await res.json() as { inputs: ReturnType<typeof engineInputs>; warnings: string[] };
    return { ok: true as const, inputs: json.inputs, warnings: json.warnings };
  });
