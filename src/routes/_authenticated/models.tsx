import { createFileRoute } from "@tanstack/react-router";
import { PlannedPage } from "@/components/PlannedPage";

export const Route = createFileRoute("/_authenticated/models")({
  head: () => ({ meta: [{ title: "Financial Models — CFO AI" }, { name: "description", content: "Financial Models module (planned)." }] }),
  component: () => <PlannedPage title="Financial Models" phase="Phase 3" items={["Excel upload (.xlsx)", "Worksheet & formula inspection", "Cross-sheet dependency map", "Versioned working copies"]} />,
});
