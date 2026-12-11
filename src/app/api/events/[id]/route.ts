import { body, db, handle, type Ctx } from "@/lib/server/api";
import { updateEvent } from "@/lib/server/events";
import { EventBody } from "@/lib/server/schemas";

export async function PUT(req: Request, ctx: Ctx) {
  return handle(async () => updateEvent(db(), (await ctx.params).id, await body(req, EventBody)));
}
