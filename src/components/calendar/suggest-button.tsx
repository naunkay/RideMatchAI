"use client";

import { Loader2, Sparkles } from "lucide-react";
import { T } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { useMutate } from "@/components/use-mutate";

export function CalendarSuggestButton({ available }: { available: boolean }) {
  const { run, busy } = useMutate();
  return (
    <Button size="sm" className="ml-auto" disabled={!available || !!busy} title={available ? undefined : "LLM_API_KEY not configured"} onClick={() => run("cal", "/api/calendar/suggest", "POST")}>
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />} <T b={{ en: "Suggest", th: "เสนอแนะ" }} inline />
    </Button>
  );
}
