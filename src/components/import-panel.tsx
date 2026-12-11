"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Download, FileUp, Loader2, ShieldAlert, XCircle } from "lucide-react";
import { toast } from "sonner";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Issue = { severity: "reject" | "flag" | "duplicate"; field?: string; code: string; message: string };
type Preview = {
  filename: string;
  ok: boolean;
  headerErrors: string[];
  unknownHeaders: string[];
  summary: { total: number; valid: number; flagged: number; rejected: number; duplicates: number };
  issues: { rowNumber: number; customerId: string | null; status: string; issues: Issue[] }[];
  duplicates: { rowNumber: number; customerId: string; diff: { field: string; before: unknown; after: unknown }[]; otherIssues: Issue[] }[];
};
type Result = { batchId: string; imported: number; replaced: number; skipped: number; rejected: number; flagged: number; total: number };

export function ImportPanel() {
  const t = useT();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [replace, setReplace] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<"validate" | "commit" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setFile(null); setPreview(null); setReplace(new Set()); setError(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  async function validate() {
    if (!file) return;
    setBusy("validate"); setError(null); setResult(null);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch("/api/customers/import/validate", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setPreview(json); setReplace(new Set());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function commit() {
    if (!file) return;
    setBusy("commit"); setError(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("replaceIds", JSON.stringify([...replace]));
    try {
      const res = await fetch("/api/customers/import/commit", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setResult(json.result);
      toast.success(`${t("import.done")}: +${json.result.imported}, replaced ${json.result.replaced}`);
      reset();
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const s = preview?.summary;
  const importable = s ? s.valid + s.flagged + replace.size : 0;

  return (
    <section className="rounded-2xl border bg-white p-5 shadow-sm" aria-labelledby="import-title">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-gold-soft text-navy"><FileUp className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h2 id="import-title" className="font-semibold"><T k="import.title" /></h2>
          <p className="mt-1 text-sm text-muted-foreground"><T k="import.help" /></p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-orange-700"><ShieldAlert className="size-3.5" aria-hidden /> <T k="import.privacy" /></p>
        </div>
        <a href="/samples/customers_edge_cases.csv" download className="inline-flex items-center gap-1.5 text-sm font-medium text-navy underline-offset-4 hover:underline">
          <Download className="size-4" aria-hidden /> <T k="import.sample" />
        </a>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-input bg-cream px-3 py-2 text-sm hover:bg-muted">
          <FileUp className="size-4" aria-hidden />
          <span>{file ? file.name : t("import.choose")}</span>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            data-testid="csv-input"
            onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPreview(null); setResult(null); setError(null); }}
          />
        </label>
        <Button size="lg" onClick={validate} disabled={!file || !!busy}>
          {busy === "validate" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          <T k={busy === "validate" ? "import.validating" : "import.validate"} />
        </Button>
        {(file || preview) && <Button size="lg" variant="ghost" onClick={reset} disabled={!!busy}><T k="import.cancel" /></Button>}
      </div>

      {error && (
        <div role="alert" className="mt-4 flex gap-2 rounded-lg border border-orange-300 bg-orange-50 p-3 text-sm text-orange-900">
          <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </div>
      )}

      {result && (
        <div role="status" className="mt-4 flex gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            <strong><T k="import.done" inline /></strong> · batch {result.batchId}: {result.imported} imported ({result.flagged} with flags), {result.replaced} replaced,{" "}
            {result.skipped} existing skipped, {result.rejected} rejected of {result.total}.
          </span>
        </div>
      )}

      {preview && !preview.ok && (
        <div role="alert" className="mt-4 rounded-lg border border-orange-300 bg-orange-50 p-3 text-sm text-orange-900">
          <strong><T k="import.headerError" inline /></strong>
          <ul className="mt-1 list-disc pl-5">{preview.headerErrors.map((h) => <li key={h}>{h}</li>)}</ul>
        </div>
      )}

      {preview?.ok && s && (
        <div className="mt-5 space-y-5" data-testid="import-preview">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {([
              ["import.total", s.total, "bg-muted"],
              ["import.valid", s.valid, "bg-emerald-50 text-emerald-900"],
              ["import.flagged", s.flagged, "bg-gold-soft"],
              ["import.rejected", s.rejected, "bg-orange-50 text-orange-900"],
              ["import.duplicates", s.duplicates, "bg-slate-100"],
            ] as const).map(([k, n, c]) => (
              <div key={k} className={cn("rounded-xl p-3", c)}>
                <div className="text-xs font-medium"><T k={k} /></div>
                <div className="text-2xl font-bold tabular-nums">{n}</div>
              </div>
            ))}
          </div>
          {preview.unknownHeaders.length > 0 && (
            <p className="text-xs text-muted-foreground"><T k="import.unknownHeaders" inline />: {preview.unknownHeaders.join(", ")}</p>
          )}

          {preview.duplicates.length > 0 && (
            <div>
              <h3 className="font-semibold"><T k="import.dupReview" /></h3>
              <p className="mb-2 text-sm text-muted-foreground"><T k="import.dupHelp" /></p>
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full text-sm">
                  <thead className="bg-muted text-left text-xs">
                    <tr><th className="p-2"><T k="import.row" /></th><th className="p-2"><T k="col.id" /></th><th className="p-2">Before → After</th><th className="p-2"><T k="import.replace" /></th></tr>
                  </thead>
                  <tbody>
                    {preview.duplicates.map((d) => (
                      <tr key={d.rowNumber} className="border-t align-top">
                        <td className="p-2 tabular-nums">{d.rowNumber}</td>
                        <td className="p-2 font-mono text-xs">{d.customerId}</td>
                        <td className="p-2">
                          {d.diff.length === 0 ? <span className="text-muted-foreground"><T k="import.noChanges" /></span> : (
                            <ul className="space-y-0.5">
                              {d.diff.map((x) => (
                                <li key={x.field}><span className="font-medium">{x.field}</span>: <s className="text-muted-foreground">{String(x.before ?? "∅")}</s> → {String(x.after ?? "∅")}</li>
                              ))}
                            </ul>
                          )}
                        </td>
                        <td className="p-2">
                          <input
                            type="checkbox"
                            aria-label={`Replace ${d.customerId}`}
                            className="size-4 accent-[var(--rm-navy)]"
                            checked={replace.has(d.customerId)}
                            onChange={(e) => setReplace((prev) => { const n = new Set(prev); if (e.target.checked) n.add(d.customerId); else n.delete(d.customerId); return n; })}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {preview.issues.length > 0 && (
            <div>
              <h3 className="mb-2 font-semibold"><T k="import.issues" /></h3>
              <div className="max-h-80 overflow-auto rounded-xl border">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted text-left text-xs">
                    <tr><th className="p-2"><T k="import.row" /></th><th className="p-2"><T k="col.id" /></th><th className="p-2">Status</th><th className="p-2">Reason</th></tr>
                  </thead>
                  <tbody>
                    {preview.issues.map((r) => (
                      <tr key={r.rowNumber} className="border-t align-top">
                        <td className="p-2 tabular-nums">{r.rowNumber}</td>
                        <td className="p-2 font-mono text-xs">{r.customerId ?? "—"}</td>
                        <td className="p-2">
                          <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", r.status === "rejected" ? "bg-orange-100 text-orange-900" : "bg-gold-soft text-navy")}>
                            {r.status === "rejected" ? <XCircle className="size-3" aria-hidden /> : <AlertTriangle className="size-3" aria-hidden />} {r.status}
                          </span>
                        </td>
                        <td className="p-2">
                          <ul>{r.issues.map((i) => <li key={i.code}><code className="text-xs">{i.code}</code> {i.message}</li>)}</ul>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t pt-4">
            <Button size="lg" onClick={commit} disabled={!!busy || importable === 0} className="px-4">
              {busy === "commit" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CheckCircle2 className="size-4" aria-hidden />}
              <T k={busy === "commit" ? "import.committing" : "import.commit"} /> ({importable})
            </Button>
            {importable === 0 && <span className="text-sm text-muted-foreground"><T k="import.nothing" /></span>}
          </div>
        </div>
      )}
    </section>
  );
}
