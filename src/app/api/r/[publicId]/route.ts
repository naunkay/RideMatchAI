import { z } from "zod";
import { body, db, handle } from "@/lib/server/api";
import { registerPublic } from "@/lib/server/events";
import { WorkflowError } from "@/lib/server/campaigns";

// Simple in-memory limiter for the public form (local prototype; production needs a shared store and bot protection).
const hits = new Map<string, number[]>();
function limited(key: string, max = 10, windowMs = 60_000) {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}

const Reg = z.object({ name: z.string().max(200), contact: z.string().max(200), eventConsent: z.boolean(), c: z.string().max(60).nullish(), ch: z.string().max(20).nullish() });

export async function POST(req: Request, ctx: { params: Promise<{ publicId: string }> }) {
  return handle(async () => {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (limited(ip)) throw new WorkflowError("Too many attempts. Please wait a minute.", 429, { code: "RATE" });
    return registerPublic(db(), (await ctx.params).publicId, await body(req, Reg));
  });
}
