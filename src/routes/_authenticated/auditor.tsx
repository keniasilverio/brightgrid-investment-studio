import { createFileRoute } from "@tanstack/react-router";
import { PlannedPage } from "@/components/PlannedPage";

export const Route = createFileRoute("/_authenticated/auditor")({
  head: () => ({ meta: [{ title: "Model Auditor — CFO AI" }, { name: "description", content: "Model Auditor module (planned)." }] }),
  component: () => <PlannedPage title="Model Auditor" phase="Phase 3" items={["Broken references & hardcodes", "Circular reference detection", "Proposed corrections with approval", "Before/after valuation comparison & change log"]} />,
});
