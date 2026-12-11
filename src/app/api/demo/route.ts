import { z } from "zod";
import { body, db, handle, llm } from "@/lib/server/api";
import { DEMO_EVENT, DEMO_STEPS, runDemoAll, runDemoStep, startDemo } from "@/lib/server/demo";
import { applyExampleEventFacts } from "@/lib/server/events";

const B = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), mode: z.enum(["ai", "rules"]) }),
  z.object({ action: z.literal("step"), step: z.enum(DEMO_STEPS) }),
  z.object({ action: z.literal("all") }),
  z.object({ action: z.literal("example-event") }),
]);

export async function POST(req: Request) {
  return handle(async () => {
    const b = await body(req, B);
    const l = llm();
    if (b.action === "example-event") return applyExampleEventFacts(db(), DEMO_EVENT);
    if (b.action === "start") return { id: startDemo(db(), b.mode, l.available) };
    if (b.action === "step") return runDemoStep(db(), l, b.step);
    return runDemoAll(db(), l);
  });
}
