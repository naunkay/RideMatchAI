import { z } from "zod";
import { getDb } from "@/lib/server/db";
import { commitImport } from "@/lib/server/repo";
import { readCsvUpload } from "@/lib/server/upload";

const ReplaceIds = z.array(z.string().max(64)).max(20000);

// Server re-validates the file; client-side preview results are never trusted.
export async function POST(req: Request) {
  const up = await readCsvUpload(req);
  if (!up.ok) return Response.json({ error: up.error }, { status: up.status });
  let replaceIds: string[] = [];
  try {
    replaceIds = ReplaceIds.parse(JSON.parse(String(up.form.get("replaceIds") ?? "[]")));
  } catch {
    return Response.json({ error: "replaceIds must be a JSON array of customer IDs." }, { status: 400 });
  }
  const { validation, result } = commitImport(getDb(), up.text, { filename: up.filename, replaceIds });
  if (!result) return Response.json({ error: "File failed validation.", headerErrors: validation.headerErrors }, { status: 422 });
  return Response.json({ result });
}
