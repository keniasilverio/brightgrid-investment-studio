import { createFileRoute } from "@tanstack/react-router";
import { PlannedPage } from "@/components/PlannedPage";

export const Route = createFileRoute("/_authenticated/portfolio")({
  head: () => ({ meta: [{ title: "Portfolio Dashboard — CFO AI" }, { name: "description", content: "Portfolio Dashboard module (planned)." }] }),
  component: () => <PlannedPage title="Portfolio Dashboard" phase="Phase 4" items={["SPV consolidation", "Portfolio valuation", "Debt & liquidity monitoring", "Budget vs actual"]} />,
});
