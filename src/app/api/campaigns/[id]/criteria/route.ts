import { z } from "zod";
import { body, db, handle, type Ctx } from "@/lib/server/api";
import { confirmCriteria } from "@/lib/server/campaigns";

const Crit = z.object({ models: z.array(z.string().max(40)).max(20), interests: z.array(z.string().max(40)).max(20) });

export async function POST(req: Request, ctx: Ctx) {
  return handle(async () => ({ criteria: confirmCriteria(db(), (await ctx.params).id, await body(req, Crit)) }));
}
