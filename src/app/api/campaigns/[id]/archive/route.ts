import { z } from "zod";
import { body, db, handle, type Ctx } from "@/lib/server/api";
import { setArchived } from "@/lib/server/campaigns";

const B = z.object({ archived: z.boolean() });

export async function POST(req: Request, ctx: Ctx) {
  return handle(async () => {
    const { archived } = await body(req, B);
    setArchived(db(), (await ctx.params).id, archived);
    return { ok: true };
  });
}
