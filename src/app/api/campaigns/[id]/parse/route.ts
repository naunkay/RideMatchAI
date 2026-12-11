import { z } from "zod";
import { body, db, handle, llm, type Ctx } from "@/lib/server/api";
import { parseObjective } from "@/lib/server/campaigns";

const Opts = z.object({ rulesOnly: z.boolean().optional() });

export async function POST(req: Request, ctx: Ctx) {
  return handle(async () => parseObjective(db(), llm(), (await ctx.params).id, await body(req, Opts)));
}
