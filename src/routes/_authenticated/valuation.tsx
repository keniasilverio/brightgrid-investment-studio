import { createFileRoute } from "@tanstack/react-router";
import { PlannedPage } from "@/components/PlannedPage";

export const Route = createFileRoute("/_authenticated/valuation")({
  head: () => ({ meta: [{ title: "Valuation — CFO AI" }, { name: "description", content: "Valuation module (planned)." }] }),
  component: () => <PlannedPage title="Valuation" phase="Phase 2" items={["Reverse valuation: max price for target Equity IRR", "Debt-free vs debt-assumed basis", "Net debt & transaction adjustments", "Sensitivity tables"]} />,
});
