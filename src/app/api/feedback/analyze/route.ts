import { z } from "zod";
import { body, db, handle, llm } from "@/lib/server/api";
import { aiFeedbackThemes, listFeedback, rulesFeedbackThemes } from "@/lib/server/insights";

const F = z.object({ eventId: z.string().max(20).nullish(), mode: z.enum(["ai", "rules"]) });

export async function POST(req: Request) {
  return handle(async () => {
    const { eventId, mode } = await body(req, F);
    const rows = listFeedback(db(), eventId);
    const scope = eventId ?? "all";
    return mode === "ai" ? aiFeedbackThemes(db(), llm(), rows, scope) : rulesFeedbackThemes(rows, scope);
  });
}
