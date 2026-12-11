import { z } from "zod";
import { body, db, handle, type Ctx } from "@/lib/server/api";
import { setHumanDecision } from "@/lib/server/campaigns";

const D = z.object({ customerId: z.string().max(64), decision: z.enum(["include", "exclude"]), note: z.string().max(300) });

export async function POST(req: Request, ctx: Ctx) {
  return handle(async () => {
    const b = await body(req, D);
    setHumanDecision(db(), (await ctx.params).id, b.customerId, b.decision, b.note);
    return { ok: true };
  });
}
