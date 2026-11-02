import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sampleAssumptions, kwpToMwp, type SolarAssumptions } from "@/lib/solar-schema";
import { usePrefs } from "@/lib/prefs";
import { fmtNum } from "@/lib/format";

export const projectsQuery = queryOptions({
  queryKey: ["projects"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("projects")
      .select("id, name, location, technology, assumptions, assumptions_version, updated_at")
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const Route = createFileRoute("/_authenticated/projects/")({
  head: () => ({ meta: [{ title: "Projects — CFO AI" }, { name: "description", content: "Your solar PV projects." }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(projectsQuery),
  component: Projects,
});

function Projects() {
  const { t } = usePrefs();
  const { data } = useSuspenseQuery(projectsQuery);
  const [name, setName] = useState("");
  const navigate = useNavigate();

  async function create() {
    const { data: u } = await supabase.auth.getUser();
    const { data: p, error } = await supabase
      .from("projects")
      .insert({ name: name || "Example Solarpark Brandenburg (fictional)", owner_id: u.user!.id, assumptions: sampleAssumptions, location: sampleAssumptions.location })
      .select("id")
      .single();
    if (error) { toast.error(error.message); return; }
    await supabase.from("audit_log").insert({ owner_id: u.user!.id, project_id: p.id, action: "project_created", details: {} });
    navigate({ to: "/projects/$id", params: { id: p.id } });
  }

  return (
    <div className="p-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t("Projects")}</h1>
          <p className="text-sm text-muted-foreground">Solar PV projects in Germany. New projects start from a fictional template.</p>
        </div>
        <div className="flex gap-2">
          <Input placeholder="Project name" value={name} onChange={(e) => setName(e.target.value)} className="w-72" />
          <Button onClick={create}><Plus className="mr-1 h-4 w-4" />{t("New project")}</Button>
        </div>
      </div>
      <div className="mt-6 overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr><th className="px-4 py-2">Name</th><th className="px-4 py-2">Location</th><th className="px-4 py-2 text-right">Capacity (MWp)</th><th className="px-4 py-2 text-right">Inputs v.</th><th className="px-4 py-2">Updated</th></tr>
          </thead>
          <tbody>
            {data.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">No projects yet — create one to start.</td></tr>}
            {data.map((p) => {
              const a = p.assumptions as Partial<SolarAssumptions>;
              return (
                <tr key={p.id} className="border-t hover:bg-muted/50">
                  <td className="px-4 py-2.5 font-medium"><Link to="/projects/$id" params={{ id: p.id }} className="hover:underline">{p.name}</Link></td>
                  <td className="px-4 py-2.5 text-muted-foreground">{p.location}</td>
                  <td className="num px-4 py-2.5 text-right">{a.capacity_kwp ? fmtNum(kwpToMwp(a.capacity_kwp), 2) : "—"}</td>
                  <td className="num px-4 py-2.5 text-right">{p.assumptions_version}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{new Date(p.updated_at).toLocaleString()}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
