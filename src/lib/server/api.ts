import "server-only";
import { z } from "zod";
import { getDb } from "./db";
import { createAnthropicLlm } from "./llm";
import { WorkflowError } from "./campaigns";

export const db = () => getDb();
export const llm = () => createAnthropicLlm(getDb());
export type Ctx = { params: Promise<{ id: string }> };

/** Runs a handler, mapping workflow and validation errors to JSON responses. Never echoes stack traces. */
export async function handle(fn: () => Promise<unknown> | unknown) {
  try {
    const out = await fn();
    return out instanceof Response ? out : Response.json(out ?? { ok: true });
  } catch (e) {
    if (e instanceof WorkflowError) return Response.json({ error: e.message, details: e.details ?? null }, { status: e.status });
    if (e instanceof z.ZodError) return Response.json({ error: "Invalid request.", details: e.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, { status: 400 });
    if (e instanceof SyntaxError) return Response.json({ error: "Request body must be JSON." }, { status: 400 });
    console.error("[api] unexpected error:", (e as Error).name, (e as Error).message);
    return Response.json({ error: "Unexpected server error." }, { status: 500 });
  }
}
export const body = async <T>(req: Request, schema: z.ZodType<T>) => schema.parse(await req.json());
