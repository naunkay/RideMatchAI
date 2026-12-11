import { z } from "zod";
import { body, db, handle, type Ctx } from "@/lib/server/api";
import { updateObjective } from "@/lib/server/campaigns";

const Patch = z.object({ title: z.string().max(200).optional(), objective: z.string().max(4000).optional(), eventId: z.string().max(20).nullable().optional() });

export async function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    updateObjective(db(), (await ctx.params).id, await body(req, Patch));
    return { ok: true };
  });
}
