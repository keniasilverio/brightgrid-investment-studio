import { Badge } from "@/components/ui/badge";
import { usePrefs } from "@/lib/prefs";

export function PlannedPage({ title, phase, items }: { title: string; phase: string; items: string[] }) {
  const { t } = usePrefs();
  return (
    <div className="p-8">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold">{t(title)}</h1>
        <Badge variant="outline" className="border-warning text-warning-foreground bg-warning/20">{t("Planned")} · {phase}</Badge>
      </div>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        This module is under development. Nothing on this page produces financial results yet.
      </p>
      <ul className="mt-6 grid max-w-3xl gap-2 sm:grid-cols-2">
        {items.map((i) => (
          <li key={i} className="rounded-md border bg-card px-4 py-3 text-sm">{i}</li>
        ))}
      </ul>
    </div>
  );
}
