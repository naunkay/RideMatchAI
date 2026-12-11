import { body, db, handle } from "@/lib/server/api";
import { createEvent } from "@/lib/server/events";
import { EventBody } from "@/lib/server/schemas";

export async function POST(req: Request) {
  return handle(async () => ({ id: createEvent(db(), await body(req, EventBody)) }));
}
