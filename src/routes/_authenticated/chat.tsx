import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { sendChat } from "@/lib/chat.functions";
import { projectsQuery } from "./projects.index";
import { usePrefs } from "@/lib/prefs";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/chat")({
  head: () => ({ meta: [{ title: "AI CFO Chat — CFO AI" }, { name: "description", content: "Discuss project results with the AI analyst." }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(projectsQuery),
  component: Chat,
});

function Chat() {
  const { t } = usePrefs();
  const { data: projects } = useSuspenseQuery(projectsQuery);
  const [projectId, setProjectId] = useState<string | null>(projects[0]?.id ?? null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const send = useServerFn(sendChat);
  const end = useRef<HTMLDivElement>(null);

  const { data: messages = [] } = useQuery({
    queryKey: ["chat", projectId],
    queryFn: async () => {
      let q = supabase.from("chat_messages").select("id, role, content, created_at").order("created_at");
      q = projectId ? q.eq("project_id", projectId) : q.is("project_id", null);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth" }), [messages.length, busy]);

  async function submit() {
    const m = text.trim();
    if (!m) return;
    setText("");
    setBusy(true);
    qc.setQueryData(["chat", projectId], [...messages, { id: "tmp", role: "user", content: m, created_at: "" }]);
    const r = await send({ data: { projectId, message: m } }).catch(() => ({ ok: false as const, error: "Request failed" }));
    if (!r.ok) toast.error(r.error);
    setBusy(false);
    qc.invalidateQueries({ queryKey: ["chat", projectId] });
  }

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b px-8 py-4">
        <div>
          <h1 className="text-lg font-semibold">{t("AI CFO Chat")}</h1>
          <p className="text-xs text-muted-foreground">Explains assumptions and engine results. It does not generate financial figures.</p>
        </div>
        <select className="h-9 rounded-md border bg-background px-2 text-sm" value={projectId ?? ""} onChange={(e) => setProjectId(e.target.value || null)}>
          <option value="">No project context</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </header>
      <div className="flex-1 overflow-y-auto px-8 py-6">
        <div className="mx-auto max-w-3xl space-y-4">
          {messages.length === 0 && (
            <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
              Try: “Summarise the latest valuation and the main value drivers” or “Which EEG negative-price assumptions does this project use?”
            </div>
          )}
          {messages.map((m) => (
            <div key={m.id} className={cn("whitespace-pre-wrap rounded-lg px-4 py-3 text-sm", m.role === "user" ? "ml-12 bg-primary text-primary-foreground" : "mr-12 border bg-card")}>
              {m.content}
            </div>
          ))}
          {busy && <div className="mr-12 animate-pulse rounded-lg border bg-card px-4 py-3 text-sm text-muted-foreground">Analysing…</div>}
          <div ref={end} />
        </div>
      </div>
      <div className="border-t p-4">
        <div className="mx-auto flex max-w-3xl gap-2">
          <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask the CFO…" onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }} />
          <Button onClick={submit} disabled={busy} className="self-end"><Send className="mr-1 h-4 w-4" />{t("Send")}</Button>
        </div>
      </div>
    </div>
  );
}
