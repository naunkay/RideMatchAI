"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { dict, LANG_COOKIE, type Bilingual, type DictKey, type LangMode } from "./dict";
import { cn } from "@/lib/utils";

type Ctx = { mode: LangMode; setMode: (m: LangMode) => void };
const LangContext = createContext<Ctx>({ mode: "en", setMode: () => {} });

export function LangProvider({ initial, children }: { initial: LangMode; children: ReactNode }) {
  const [mode, setModeState] = useState<LangMode>(initial);
  const router = useRouter();
  const setMode = useCallback(
    (m: LangMode) => {
      document.cookie = `${LANG_COOKIE}=${m}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = m === "th" ? "th" : "en";
      setModeState(m);
      router.refresh();
    },
    [router],
  );
  return <LangContext.Provider value={{ mode, setMode }}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

/** Plain-string translation for attributes (placeholder, aria-label). In "both" mode returns "TH / EN". */
export function useT() {
  const { mode } = useLang();
  return useCallback((k: DictKey | Bilingual) => pick(typeof k === "string" ? dict[k] : k, mode), [mode]);
}

export function pick(b: Bilingual, mode: LangMode) {
  if (mode === "th") return b.th;
  if (mode === "both") return `${b.th} / ${b.en}`;
  return b.en;
}

/**
 * Renders a bilingual string. "th" mode keeps the English in a tooltip (title) so it is always available;
 * "both" mode stacks Thai with English beneath (or inline when `inline`).
 */
export function T({ k, b, inline, className }: { k?: DictKey; b?: Bilingual; inline?: boolean; className?: string }) {
  const { mode } = useLang();
  const v = b ?? (k ? dict[k] : { en: "", th: "" });
  if (mode === "en") return <span className={className}>{v.en}</span>;
  if (mode === "th") return <span lang="th" title={v.en} className={className}>{v.th}</span>;
  if (inline)
    return (
      <span className={className}>
        <span lang="th">{v.th}</span>
        <span className="opacity-70"> · {v.en}</span>
      </span>
    );
  return (
    <span className={cn("inline-flex flex-col", className)}>
      <span lang="th">{v.th}</span>
      <span className="text-[0.8em] font-normal opacity-70">{v.en}</span>
    </span>
  );
}

export function LangToggle({ className, dark }: { className?: string; dark?: boolean }) {
  const { mode, setMode } = useLang();
  const opts: { v: LangMode; label: string }[] = [
    { v: "en", label: "EN" },
    { v: "th", label: "ไทย" },
    { v: "both", label: "EN+ไทย" },
  ];
  return (
    <div role="group" aria-label="Language / ภาษา" className={cn("inline-flex rounded-lg border p-0.5 text-xs", dark ? "border-white/15 bg-white/5" : "border-border bg-white", className)}>
      {opts.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={mode === o.v}
          onClick={() => setMode(o.v)}
          className={cn(
            "rounded-md px-2.5 py-1 font-medium transition-colors",
            mode === o.v ? "bg-primary text-primary-foreground" : dark ? "text-white/80 hover:bg-white/10" : "text-muted-foreground hover:bg-muted",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
