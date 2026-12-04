import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  MessageSquare, FolderKanban, FileSpreadsheet, LineChart, GitCompare, ShieldCheck, BookOpen, LayoutDashboard, Moon, Sun, LogOut, BatteryCharging, ReceiptText, Building2, Briefcase,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { workspaceDb } from "@/lib/company-workspace-db";
import { usePrefs } from "@/lib/prefs";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const membership = await workspaceDb.from("company_memberships")
      .select("company_id").eq("user_id", data.user.id).limit(1);
    // Fail closed: no access to private modules when membership cannot be validated.
    return { user: data.user, authorized: !membership.error && !!membership.data?.length };
  },
  component: Layout,
});

const nav = [
  { to: "/portfolio", label: "Company Workspace", icon: LayoutDashboard, description: "Choose a company and map project stages, owners and blockers." },
  { to: "/business-plans", label: "Business Plans", icon: Briefcase, description: "One workspace per project: import inputs, get P&L, balance sheet and cash flow." },
  { to: "/chat", label: "AI CFO Chat", icon: MessageSquare, description: "Ask questions about projects and financial assumptions." },
  { to: "/projects", label: "Projects", icon: FolderKanban, description: "Create solar projects, manage assumptions and run Python valuations." },
  { to: "/models", label: "Financial Models", icon: FileSpreadsheet, planned: true, description: "Review, organize and export financial models." },
  { to: "/valuation", label: "Advanced Valuation", icon: LineChart, planned: true, description: "Reverse valuation, debt and equity-return analysis." },
  { to: "/scenarios", label: "Scenario Analysis", icon: GitCompare, planned: true, description: "Compare base, downside and upside scenarios." },
  { to: "/auditor", label: "Model Auditor", icon: ShieldCheck, planned: true, description: "Check workbook formulas and model consistency." },
  { to: "/knowledge", label: "Knowledge Base", icon: BookOpen, planned: true, description: "Find reference methodology and project documentation." },
  { to: "/models", label: "PPA Builder", icon: ReceiptText, planned: true, description: "On-site PPA pricing and customer savings (integration pending)." },
  { to: "/scenarios", label: "BESS Analysis", icon: BatteryCharging, planned: true, description: "Battery revenue, degradation and co-location (integration pending)." },
  { to: "/models", label: "CFO AI · Corporate Finance", icon: Building2, planned: true, description: "German BWA/DATEV income statement import (beta API, UI pending)." },
] as const;

function Layout() {
  const { t, lang, setLang, dark, setDark } = usePrefs();
  const { user, authorized } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const router = useRouter();
  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    await router.invalidate();
    navigate({ to: "/auth", replace: true });
  }
  if (!authorized) return <div className="flex min-h-screen items-center justify-center p-6">
    <div className="w-full max-w-lg rounded-xl border bg-card p-8">
      <h1 className="text-xl font-semibold">Private workspace access required</h1>
      <p className="mt-3 text-sm text-muted-foreground">Your login is not authorized for this private workspace, or its permissions could not be verified. No company data is available. Contact your workspace administrator to request access.</p>
      <p className="mt-2 break-all text-xs text-muted-foreground">{user.email}</p>
      <button className="mt-5 rounded-md border px-4 py-2 text-sm hover:bg-muted" onClick={signOut}>Sign out</button>
    </div>
  </div>;
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col bg-sidebar text-sidebar-foreground">
        <div className="px-5 py-5 text-sm font-semibold">CFO AI <span className="text-sidebar-primary">· Solar & BESS</span></div>
        <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-3" aria-label="Financial modules">
          {nav.map((n) => (
            <Link
              key={`${n.to}-${n.label}`}
              to={n.to}
              title={n.description}
              aria-label={`${n.label}: ${n.description}`}
              className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm opacity-80 hover:bg-sidebar-accent hover:opacity-100"
              activeProps={{ className: "bg-sidebar-accent !opacity-100 font-medium" }}
            >
              <n.icon className="h-4 w-4" />
              <span className="min-w-0 flex-1"><span className="block">{t(n.label)}</span><span className="mt-0.5 block text-[10px] leading-tight opacity-65">{n.description}</span></span>
              {"planned" in n && <span className="rounded bg-sidebar-border px-1.5 text-[10px] uppercase tracking-wide">{t("Planned")}</span>}
            </Link>
          ))}
        </nav>
        <div className="space-y-2 border-t border-sidebar-border p-3 text-xs">
          <div className="flex items-center gap-1">
            {(["en", "pt"] as const).map((l) => (
              <button key={l} onClick={() => setLang(l)} className={cn("rounded px-2 py-1 uppercase", lang === l ? "bg-sidebar-accent" : "opacity-60")}>{l}</button>
            ))}
            <button onClick={() => setDark(!dark)} className="ml-auto rounded p-1.5 hover:bg-sidebar-accent" aria-label="Toggle theme">
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
          <div className="truncate opacity-60">{user.email}</div>
          <button onClick={signOut} className="flex items-center gap-2 opacity-80 hover:opacity-100"><LogOut className="h-3.5 w-3.5" />{t("Sign out")}</button>
        </div>
      </aside>
      <main className="min-w-0 flex-1"><Outlet /></main>
    </div>
  );
}
