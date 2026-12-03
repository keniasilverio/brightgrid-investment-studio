import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { asBpDb, bpSectors, type BpSector } from "@/lib/bp-schema";
import { usePrefs } from "@/lib/prefs";

const db = asBpDb(supabase);

export const workspacesQuery = queryOptions({
  queryKey: ["bp-workspaces"],
  queryFn: async () => {
    const { data, error } = await db
      .from("bp_workspaces")
      .select("id, name, client_label, sector, updated_at")
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const Route = createFileRoute("/_authenticated/business-plans/")({
  head: () => ({
    meta: [
      { title: "Business Plans — CFO AI" },
      { name: "description", content: "One private workspace per consulting project: import inputs, get the three statements." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(workspacesQuery),
  component: BusinessPlans,
});

function BusinessPlans() {
  const { t } = usePrefs();
  const { data } = useSuspenseQuery(workspacesQuery);
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [client, setClient] = useState("");
  const [sector, setSector] = useState<BpSector>("solar");
  const [busy, setBusy] = useState(false);

  async function create() {
    if (!name.trim()) {
      toast.error("Give the project a name.");
      return;
    }
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const { data: ws, error } = await db
      .from("bp_workspaces")
      .insert({ name: name.trim(), client_label: client.trim(), sector, owner_id: u.user!.id })
      .select("id")
      .single();
    setBusy(false);
    if (error || !ws) {
      toast.error(error?.message ?? "Could not create the workspace.");
      return;
    }
    navigate({ to: "/business-plans/$id", params: { id: ws.id } });
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">{t("Business Plans")}</h1>
      <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
        One private workspace per project. Choose the sector model, import the inputs workbook and the engine builds
        the income statement, balance sheet and cash flow. Only you can see your workspaces; no company data is part
        of the application code.
      </p>

      <div className="mt-6 grid max-w-4xl gap-3 rounded-lg border bg-card p-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
        <label className="text-xs font-medium text-muted-foreground">
          Project name
          <Input className="mt-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. BP 2027-2031" />
        </label>
        <label className="text-xs font-medium text-muted-foreground">
          Client (optional)
          <Input className="mt-1" value={client} onChange={(e) => setClient(e.target.value)} placeholder="Your label" />
        </label>
        <label className="text-xs font-medium text-muted-foreground">
          Sector model
          <select
            className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"
            value={sector}
            onChange={(e) => setSector(e.target.value as BpSector)}
          >
            {(Object.keys(bpSectors) as BpSector[]).map((s) => (
              <option key={s} value={s}>{bpSectors[s].label}</option>
            ))}
          </select>
        </label>
        <Button onClick={create} disabled={busy}><Plus className="mr-1 h-4 w-4" />New workspace</Button>
      </div>

      <div className="mt-6 overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2">Project</th>
              <th className="px-4 py-2">Client</th>
              <th className="px-4 py-2">Sector</th>
              <th className="px-4 py-2">Updated</th>
            </tr>
          </thead>
          <tbody>
            {data.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">No workspaces yet — create one to start.</td></tr>
            )}
            {data.map((w) => (
              <tr key={w.id} className="border-t hover:bg-muted/50">
                <td className="px-4 py-2.5 font-medium">
                  <Link to="/business-plans/$id" params={{ id: w.id }} className="hover:underline">{w.name}</Link>
                </td>
                <td className="px-4 py-2.5 text-muted-foreground">{w.client_label || "—"}</td>
                <td className="px-4 py-2.5">{bpSectors[w.sector].short}</td>
                <td className="px-4 py-2.5 text-muted-foreground">{new Date(w.updated_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
