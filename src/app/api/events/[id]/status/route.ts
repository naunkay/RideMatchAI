import { z } from "zod";
import { body, db, handle, type Ctx } from "@/lib/server/api";
import { EVENT_STATUSES, setEventStatus } from "@/lib/server/events";

export async function POST(req: Request, ctx: Ctx) {
  return handle(async () => {
    const { status } = await body(req, z.object({ status: z.enum(EVENT_STATUSES) }));
    setEventStatus(db(), (await ctx.params).id, status);
  });
}
