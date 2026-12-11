import { z } from "zod";
import { body, db, handle, type Ctx } from "@/lib/server/api";
import { sendTestEmail } from "@/lib/server/email";

const E = z.object({ to: z.string().max(200), lang: z.enum(["en", "th", "both"]), requestedBy: z.string().max(80), confirm: z.boolean() });

export async function POST(req: Request, ctx: Ctx) {
  return handle(async () => sendTestEmail(db(), { campaignId: (await ctx.params).id, ...(await body(req, E)) }));
}
