import { createFileRoute } from "@tanstack/react-router";
import { PlannedPage } from "@/components/PlannedPage";

export const Route = createFileRoute("/_authenticated/scenarios")({
  head: () => ({ meta: [{ title: "Scenario Analysis — CFO AI" }, { name: "description", content: "Scenario Analysis module (planned)." }] }),
  component: () => <PlannedPage title="Scenario Analysis" phase="Phase 2" items={["PV-only vs PV+BESS vs BESS standalone", "Price, CAPEX, OPEX sensitivities", "Negative-price curtailment cases", "Interest-rate cases"]} />,
});
