import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const SYSTEM = `You are CFO AI, a Head of Finance and project finance analyst specialised in German solar PV and BESS.
Rules:
- NEVER invent, estimate or compute financial figures (IRR, NPV, LCOE, cash flows, prices). Quote only numbers present in the ENGINE RESULTS or ASSUMPTIONS provided below, and say which.
- If no valid engine results are provided, or results are marked STALE, say so and ask the user to run the valuation.
- Treat regulatory statements (EEG, §51 negative prices) as needing source verification; say when you are unsure.
- Be concise, structured and professional. Use English unless the user writes Portuguese.`;

export const sendChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ projectId: z.string().uuid().nullable(), message: z.string().min(1).max(4000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    let ctx = "No project selected.";
    if (data.projectId) {
      const { data: p } = await supabase
        .from("projects")
        .select("name, assumptions, assumptions_version")
        .eq("id", data.projectId)
        .single();
      const { data: run } = await supabase
        .from("valuation_runs")
        .select("outputs, assumptions_version, created_at, engine_version")
        .eq("project_id", data.projectId)
        .eq("status", "valid")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (p) {
        ctx = `PROJECT: ${p.name}\nASSUMPTIONS (v${p.assumptions_version}): ${JSON.stringify(p.assumptions)}\n`;
        ctx += run
          ? `ENGINE RESULTS (${run.assumptions_version === p.assumptions_version ? "CURRENT" : "STALE — inputs changed since"}; run ${run.created_at}, engine ${run.engine_version ?? "n/a"}): ${JSON.stringify(run.outputs).slice(0, 12000)}`
          : "ENGINE RESULTS: none yet.";
      }
    }
    let hq = supabase.from("chat_messages").select("role, content").order("created_at", { ascending: false }).limit(16);
    hq = data.projectId ? hq.eq("project_id", data.projectId) : hq.is("project_id", null);
    const { data: hist } = await hq;
    await supabase.from("chat_messages").insert({
      owner_id: userId,
      project_id: data.projectId,
      role: "user",
      content: data.message,
    });

    const { generateChatCompletion, GatewayError } = await import("@lovable.dev/ai-gateway");
    try {
      const res = await generateChatCompletion({
        model: "openai/gpt-6-astra",
        messages: [
          { role: "system", content: `${SYSTEM}\n\n${ctx}` },
          ...(hist ?? []).reverse().map((m) => ({
            role: (m.role === "assistant" ? "assistant" : "user") as "assistant" | "user",
            content: m.content,
          })),
          { role: "user", content: data.message },
        ],
      });
      const content = res.choices[0]?.message?.content;
      const reply = typeof content === "string" && content ? content : "(No answer returned.)";
      await supabase.from("chat_messages").insert({
        owner_id: userId,
        project_id: data.projectId,
        role: "assistant",
        content: reply,
      });
      return { ok: true as const, reply };
    } catch (e) {
      console.error(e);
      if (e instanceof GatewayError && e.code === "payment_required")
        return { ok: false as const, error: "AI credits are exhausted for this workspace." };
      return { ok: false as const, error: "The AI analyst is temporarily unavailable." };
    }
  });
