import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  MessageSquare, FolderKanban, FileSpreadsheet, LineChart, GitCompare, ShieldCheck, BookOpen, LayoutDashboard, Moon, Sun, LogOut,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { usePrefs } from "@/lib/prefs";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: Layout,
});

const nav = [
  { to: "/chat", label: "AI CFO Chat", icon: MessageSquare },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/models", label: "Financial Models", icon: FileSpreadsheet, planned: true },
  { to: "/valuation", label: "Valuation", icon: LineChart, planned: true },
  { to: "/scenarios", label: "Scenario Analysis", icon: GitCompare, planned: true },
  { to: "/auditor", label: "Model Auditor", icon: ShieldCheck, planned: true },
  { to: "/knowledge", label: "Knowledge Base", icon: BookOpen, planned: true },
  { to: "/portfolio", label: "Portfolio Dashboard", icon: LayoutDashboard, planned: true },
] as const;

function Layout() {
  const { t, lang, setLang, dark, setDark } = usePrefs();
  const { user } = Route.useRouteContext();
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
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col bg-sidebar text-sidebar-foreground">
        <div className="px-5 py-5 text-sm font-semibold">CFO AI <span className="text-sidebar-primary">· Solar & BESS</span></div>
        <nav className="flex-1 space-y-0.5 px-2">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm opacity-80 hover:bg-sidebar-accent hover:opacity-100"
              activeProps={{ className: "bg-sidebar-accent !opacity-100 font-medium" }}
            >
              <n.icon className="h-4 w-4" />
              <span className="flex-1">{t(n.label)}</span>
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
