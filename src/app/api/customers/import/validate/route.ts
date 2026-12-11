import { getDb } from "@/lib/server/db";
import { validateImport } from "@/lib/server/repo";
import { readCsvUpload } from "@/lib/server/upload";
import { diffRecord } from "@/lib/import/customers";

// Dry run: nothing is written. Response omits emails/notes except masked diffs for duplicate review.
export async function POST(req: Request) {
  const up = await readCsvUpload(req);
  if (!up.ok) return Response.json({ error: up.error }, { status: up.status });
  const v = validateImport(getDb(), up.text);
  return Response.json({
    filename: up.filename,
    ok: v.ok,
    headerErrors: v.headerErrors,
    unknownHeaders: v.unknownHeaders,
    summary: v.summary,
    issues: v.rows
      .filter((r) => r.issues.length && r.status !== "duplicate_existing")
      .map((r) => ({ rowNumber: r.rowNumber, customerId: r.customerId, status: r.status, issues: r.issues })),
    duplicates: v.rows
      .filter((r) => r.status === "duplicate_existing" && r.record && r.existing)
      .map((r) => ({ rowNumber: r.rowNumber, customerId: r.customerId, diff: diffRecord(r.record!, r.existing!), otherIssues: r.issues.filter((i) => i.severity !== "duplicate") })),
  });
}
