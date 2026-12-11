import { z } from "zod";
import { body, db, handle, llm, type Ctx } from "@/lib/server/api";
import { generateDrafts, templateDrafts, updateDraft } from "@/lib/server/campaigns";

const Gen = z.object({ action: z.enum(["ai", "template"]) });

export async function POST(req: Request, ctx: Ctx) {
  return handle(async () => {
    const id = (await ctx.params).id;
    const { action } = await body(req, Gen);
    if (action === "template") {
      templateDrafts(db(), id);
      return { ok: true, warning: null };
    }
    return generateDrafts(db(), llm(), id);
  });
}

const Edit = z.object({
  channel: z.enum(["facebook", "email", "line"]),
  subject_en: z.string().max(5000),
  subject_th: z.string().max(5000),
  body_en: z.string().max(5000),
  body_th: z.string().max(5000),
});

export async function PUT(req: Request, ctx: Ctx) {
  return handle(async () => {
    const { channel, ...content } = await body(req, Edit);
    return { findings: updateDraft(db(), (await ctx.params).id, channel, content) };
  });
}
