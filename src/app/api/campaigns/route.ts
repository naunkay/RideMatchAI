import { z } from "zod";
import { body, db, handle } from "@/lib/server/api";
import { createCampaign } from "@/lib/server/campaigns";

const Create = z.object({ title: z.string().max(200), eventId: z.string().max(20).nullable(), objective: z.string().max(4000) });

export async function POST(req: Request) {
  return handle(async () => ({ id: createCampaign(db(), await body(req, Create)) }));
}
