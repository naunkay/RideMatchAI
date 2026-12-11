import { db, handle, type Ctx } from "@/lib/server/api";
import { exportAudience, exportContent } from "@/lib/server/campaigns";

// Downloads are produced only for a valid approval; consent and model are rechecked against live records.
export async function GET(req: Request, ctx: Ctx) {
  return handle(async () => {
    const id = (await ctx.params).id;
    const kind = new URL(req.url).searchParams.get("kind");
    const headers = (name: string) => ({
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${name}"`,
      "cache-control": "no-store",
    });
    if (kind === "content") return new Response("﻿" + exportContent(db(), id), { headers: headers(`${id}_drafts.csv`) });
    const r = exportAudience(db(), id);
    return new Response("﻿" + r.csv, {
      headers: { ...headers(`${id}_audience.csv`), "x-ridematch-exported": String(r.exported), "x-ridematch-dropped": JSON.stringify(r.dropped) },
    });
  });
}
