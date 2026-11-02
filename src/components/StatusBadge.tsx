import { cn } from "@/lib/utils";
import { usePrefs } from "@/lib/prefs";
import type { RunStatus } from "@/lib/solar-schema";

const map: Record<RunStatus, { label: string; cls: string }> = {
  not_run: { label: "Not run", cls: "bg-muted text-muted-foreground" },
  running: { label: "Running", cls: "bg-accent text-accent-foreground animate-pulse" },
  valid: { label: "Valid", cls: "bg-success text-success-foreground" },
  error: { label: "Engine error", cls: "bg-destructive text-destructive-foreground" },
  stale: { label: "Stale", cls: "bg-warning text-warning-foreground" },
};

export function StatusBadge({ status }: { status: RunStatus }) {
  const { t } = usePrefs();
  const m = map[status];
  return <span className={cn("inline-flex items-center rounded px-2 py-0.5 text-xs font-medium", m.cls)}>{t(m.label)}</span>;
}
