"use client";

import { Archive, ArchiveRestore } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { useMutate } from "@/components/use-mutate";

/** Hides a campaign from lists (or restores it). Nothing is deleted. */
export function ArchiveButton({ id, archived }: { id: string; archived: boolean }) {
  const t = useT();
  const { run, busy } = useMutate();
  const label = t(archived ? { en: "Restore", th: "กู้คืน" } : { en: "Archive (hide, nothing is deleted)", th: "เก็บถาวร (ซ่อน ไม่ลบข้อมูล)" });
  return (
    <button type="button" disabled={!!busy} title={label} aria-label={label} data-testid={`archive-${id}`}
      className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
      onClick={() => run("archive", `/api/campaigns/${id}/archive`, "POST", { archived: !archived })}>
      {archived ? <ArchiveRestore className="size-4" aria-hidden /> : <Archive className="size-4" aria-hidden />}
    </button>
  );
}
