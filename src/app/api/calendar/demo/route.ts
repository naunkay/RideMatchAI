import { z } from "zod";
import { body, db, handle } from "@/lib/server/api";
import { applyDemoSchedule, clearDemoSchedule } from "@/lib/server/events";

const B = z.object({ action: z.enum(["add", "remove"]) });

export async function POST(req: Request) {
  return handle(async () => {
    const { action } = await body(req, B);
    return action === "add" ? applyDemoSchedule(db()) : clearDemoSchedule(db());
  });
}
