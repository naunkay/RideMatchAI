import { z } from "zod";
import { body, db, handle } from "@/lib/server/api";
import { addMetric, METRICS } from "@/lib/server/analytics";

const M = z.object({ campaignId: z.string().max(60), metric: z.enum(METRICS), value: z.coerce.number(), provenance: z.string().max(300), enteredBy: z.string().max(80) });

export async function POST(req: Request) {
  return handle(async () => {
    const m = await body(req, M);
    addMetric(db(), m.campaignId, m.metric, m.value, m.provenance, m.enteredBy);
  });
}
