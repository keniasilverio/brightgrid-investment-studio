import { createFileRoute } from "@tanstack/react-router";
import { PlannedPage } from "@/components/PlannedPage";

export const Route = createFileRoute("/_authenticated/knowledge")({
  head: () => ({ meta: [{ title: "Knowledge Base — CFO AI" }, { name: "description", content: "Knowledge Base module (planned)." }] }),
  component: () => <PlannedPage title="Knowledge Base" phase="Phase 4" items={["Methodology & regulatory documents", "Retrieval-augmented answers", "User-approved lessons", "Jurisdiction & effective dates"]} />,
});
