import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Sun, LayoutDashboard, ShieldCheck, FileSpreadsheet } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CFO AI — Solar Finance project finance workspace" },
      { name: "description", content: "Create solar project valuations, business plans and private project workspaces." },
      { property: "og:title", content: "CFO AI — Solar Finance" },
      { property: "og:description", content: "Project finance for solar PV and integrated financial business plans." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const items = [
    { icon: Sun, title: "Solar PV valuation", text: "Fixed-price assumptions, annual projections, Project IRR, NPV and LCOE." },
    { icon: ShieldCheck, title: "Deterministic engine", text: "Financial calculations are performed by the Python engine." },
    { icon: FileSpreadsheet, title: "Excel with formulas", text: "Import assumptions and export formula-based business plan workbooks." },
    { icon: LayoutDashboard, title: "Company Workspace", text: "Organize project stages, tasks, owners and reviews in a private workspace." },
  ];
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <span className="font-semibold tracking-tight">CFO AI <span className="text-sidebar-primary">· Solar Finance</span></span>
          <Button asChild size="sm" variant="secondary"><Link to="/auth">Sign in</Link></Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-20">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-success">Project finance · Germany</p>
        <h1 className="mt-4 max-w-3xl text-5xl font-semibold leading-tight tracking-tight">
          A financial workspace for renewable energy investments.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
          Build business plans, value solar PV investments and organize project work. Review the engine results before making decisions.
        </p>
        <div className="mt-8 flex gap-3">
          <Button asChild size="lg"><Link to="/auth">Open workspace</Link></Button>
        </div>
        <div className="mt-20 grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {items.map((i) => (
            <div key={i.title} className="bg-card p-6">
              <i.icon className="h-5 w-5 text-primary" />
              <h3 className="mt-4 font-semibold">{i.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{i.text}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
