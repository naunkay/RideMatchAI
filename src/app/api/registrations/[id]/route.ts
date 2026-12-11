import { z } from "zod";
import { body, db, handle, type Ctx } from "@/lib/server/api";
import { cancelRegistration, setAttendance } from "@/lib/server/events";

export async function POST(req: Request, ctx: Ctx) {
  return handle(async () => {
    const { action } = await body(req, z.object({ action: z.enum(["attended", "no_show", "clear", "cancel"]) }));
    const id = (await ctx.params).id;
    if (action === "cancel") return cancelRegistration(db(), id);
    setAttendance(db(), id, action === "clear" ? null : action === "attended");
  });
}
