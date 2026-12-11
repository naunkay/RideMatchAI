"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

/** JSON mutation against any /api path: toasts the server's error message, refreshes server components on success. */
export function useMutate() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(
    async <R = Record<string, unknown>,>(key: string, url: string, method: string, body?: unknown, opts: { refresh?: boolean } = {}): Promise<R | null> => {
      setBusy(key);
      try {
        const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast.error(json.error ?? `HTTP ${res.status}`, { description: Array.isArray(json.details) ? json.details.join("; ") : undefined, duration: 8000 });
          return null;
        }
        if (opts.refresh !== false) router.refresh();
        return json as R;
      } catch (e) {
        toast.error((e as Error).message);
        return null;
      } finally {
        setBusy(null);
      }
    },
    [router],
  );
  return { run, busy };
}
