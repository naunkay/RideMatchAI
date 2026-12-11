import { z } from "zod";
import { body, db, handle, type Ctx } from "@/lib/server/api";
import { approveCampaign } from "@/lib/server/campaigns";

const A = z.object({ approvedBy: z.string().max(80) });

export async function POST(req: Request, ctx: Ctx) {
  return handle(async () => ({ approvalId: approveCampaign(db(), (await ctx.params).id, (await body(req, A)).approvedBy) }));
}
