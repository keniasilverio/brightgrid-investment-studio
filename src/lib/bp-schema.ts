import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Business plan module: types for the engine contract and the workspace tables. */

export const bpSectors = {
  generic: { label: "Generic company - three-statement model", short: "Generic 3-statement" },
  solar: { label: "Solar energy - developer / independent power producer", short: "Solar energy" },
} as const;
export const bpSectorSchema = z.enum(["generic", "solar"]);
export type BpSector = z.infer<typeof bpSectorSchema>;

const rowSchema = z.object({
  key: z.string(),
  label: z.string(),
  style: z.enum(["line", "subtotal", "total", "header", "check", "memo"]),
  values: z.array(z.number()),
});
const statementsSchema = z.object({
  income_statement: z.array(rowSchema),
  balance_sheet: z.array(rowSchema),
  cash_flow: z.array(rowSchema),
});
const blockSchema = z
  .object({
    periods: z.array(z.object({ label: z.string(), end: z.string() })).min(1),
    statements: statementsSchema,
  })
  .refine(
    (b) =>
      [...b.statements.income_statement, ...b.statements.balance_sheet, ...b.statements.cash_flow].every(
        (r) => r.values.length === b.periods.length,
      ),
    { message: "every statement row needs one value per period" },
  );

export const bpResultsSchema = z.object({
  engine_version: z.string(),
  sector: bpSectorSchema,
  project_name: z.string(),
  currency: z.string(),
  units: z.string(),
  views: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        frequencies: z.object({ annual: blockSchema, quarterly: blockSchema.optional() }),
      }),
    )
    .min(1),
  kpis: z.array(
    z.object({ label: z.string(), value: z.number().nullable(), unit: z.string(), note: z.string().optional() }),
  ),
  checks: z.array(
    z.object({ name: z.string(), ok: z.boolean(), detail: z.string(), severity: z.enum(["error", "warning"]) }),
  ),
  warnings: z.array(z.string()),
  schedules: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      columns: z.array(z.string()),
      rows: z.array(z.array(z.union([z.string(), z.number(), z.null()]))),
    }),
  ),
});
export type BpResults = z.infer<typeof bpResultsSchema>;
export type BpRow = z.infer<typeof rowSchema>;

export function parseBpResults(json: unknown): { ok: true; data: BpResults } | { ok: false; error: string } {
  const r = bpResultsSchema.safeParse(json);
  if (!r.success) {
    const first = r.error.issues[0];
    return { ok: false, error: `Engine response does not match the contract (${first?.path.join(".")}: ${first?.message})` };
  }
  return { ok: true, data: r.data };
}

/** True when the latest run was made with an older input version. */
export function isStale(run: { input_version_id: string } | null | undefined, latestInputId: string | null | undefined) {
  return !!run && !!latestInputId && run.input_version_id !== latestInputId;
}

// ---------------------------------------------------------------------------
// Supabase tables (local types until Lovable regenerates the shared types)
// ---------------------------------------------------------------------------
type Table<Row, Insert> = { Row: Row; Insert: Insert; Update: Partial<Insert>; Relationships: [] };

export type BpWorkspace = {
  id: string; owner_id: string; name: string; client_label: string; sector: BpSector; notes: string;
  created_at: string; updated_at: string;
};
export type BpInputVersion = {
  id: string; workspace_id: string; owner_id: string; version: number; source: "excel_import"; filename: string;
  inputs: unknown; warnings: unknown; created_at: string;
};
export type BpRun = {
  id: string; workspace_id: string; input_version_id: string; owner_id: string;
  status: "running" | "valid" | "error"; results: unknown; error: string | null; engine_version: string | null;
  created_at: string;
};

export type BpDatabase = {
  public: {
    Tables: {
      bp_workspaces: Table<BpWorkspace, {
        id?: string; owner_id?: string; name: string; client_label?: string; sector: BpSector; notes?: string;
      }>;
      bp_input_versions: Table<BpInputVersion, {
        id?: string; workspace_id: string; owner_id?: string; version: number; source?: "excel_import";
        filename?: string; inputs: unknown; warnings?: unknown;
      }>;
      bp_runs: Table<BpRun, {
        id?: string; workspace_id: string; input_version_id: string; owner_id?: string;
        status?: BpRun["status"]; results?: unknown; error?: string | null; engine_version?: string | null;
      }>;
      audit_log: Table<{ id: string }, { owner_id: string; action: string; details: unknown; project_id?: string | null }>;
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export const asBpDb = (client: unknown) => client as SupabaseClient<BpDatabase>;
