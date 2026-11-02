import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Sun, BatteryCharging, ShieldCheck, FileSpreadsheet } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CFO AI — Solar & BESS project finance workspace" },
      { name: "description", content: "Model, value and audit German solar PV and battery storage investments with an AI analyst backed by a deterministic engine." },
      { property: "og:title", content: "CFO AI — Solar & BESS" },
      { property: "og:description", content: "AI-assisted project finance for solar PV and BESS, with auditable deterministic calculations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const items = [
    { icon: Sun, title: "Solar PV valuation", text: "EEG-aware assumptions, annual projections, Project IRR, NPV and LCOE." },
    { icon: ShieldCheck, title: "Deterministic engine", text: "Every figure comes from the audited Python engine — never from the language model." },
    { icon: FileSpreadsheet, title: "Excel with formulas", text: "Export models finance teams can trace cell by cell." },
    { icon: BatteryCharging, title: "BESS & financing", text: "Storage, debt sculpting and reverse valuation — planned next." },
  ];
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <span className="font-semibold tracking-tight">CFO AI <span className="text-sidebar-primary">· Solar & BESS</span></span>
          <Button asChild size="sm" variant="secondary"><Link to="/auth">Sign in</Link></Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-20">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-success">Project finance · Germany</p>
        <h1 className="mt-4 max-w-3xl text-5xl font-semibold leading-tight tracking-tight">
          An AI Head of Finance for renewable energy investments.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
          Build, value and audit solar PV and battery storage models. The AI explains and challenges; the engine calculates; you approve.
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
