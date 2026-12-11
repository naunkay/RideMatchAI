"use client";

import { Copy, ExternalLink, Lock, Unlock, UserCheck, UserX, Eraser, Ban } from "lucide-react";
import { toast } from "sonner";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { useMutate } from "@/components/use-mutate";
import { EventStatusBadge } from "./status";

export function EventStatusControls({ eventId, status, publicUrl }: { eventId: string; status: string; publicUrl: string }) {
  const t = useT();
  const { run, busy } = useMutate();
  const set = (s: string) => run(`status-${s}`, `/api/events/${eventId}/status`, "POST", { status: s });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground"><T b={{ en: "Registration status", th: "สถานะการลงทะเบียน" }} inline />:</span> <EventStatusBadge status={status} />
        {status !== "open" && <Button size="sm" onClick={() => set("open")} disabled={!!busy || status === "cancelled"} data-testid="open-registration"><Unlock className="size-4" aria-hidden /> <T b={{ en: "Open registration", th: "เปิดรับลงทะเบียน" }} inline /></Button>}
        {status === "open" && <Button size="sm" variant="outline" onClick={() => set("closed")} disabled={!!busy}><Lock className="size-4" aria-hidden /> <T b={{ en: "Close registration", th: "ปิดรับลงทะเบียน" }} inline /></Button>}
      </div>
      <div className="rounded-xl bg-muted/60 p-3 text-xs">
        <div className="mb-1 font-medium"><T b={{ en: "Public registration link (opaque ID, no customer data)", th: "ลิงก์ลงทะเบียนสาธารณะ (รหัสสุ่ม ไม่มีข้อมูลลูกค้า)" }} inline /></div>
        <code className="break-all" data-testid="public-url">{publicUrl}</code>
        <div className="mt-2 flex gap-2">
          <Button size="xs" variant="outline" onClick={async () => { await navigator.clipboard.writeText(publicUrl); toast.success(t({ en: "Copied", th: "คัดลอกแล้ว" })); }}><Copy aria-hidden /> <T b={{ en: "Copy", th: "คัดลอก" }} inline /></Button>
          <a href={publicUrl} target="_blank" rel="noreferrer" className="inline-flex h-6 items-center gap-1 rounded-md border bg-white px-2 text-xs hover:bg-muted"><ExternalLink className="size-3" aria-hidden /> <T b={{ en: "Open", th: "เปิด" }} inline /></a>
        </div>
      </div>
    </div>
  );
}

export function RegistrationActions({ id, status, attended }: { id: string; status: string; attended: number | null }) {
  const { run, busy } = useMutate();
  const act = (action: string) => run(`${action}-${id}`, `/api/registrations/${id}`, "POST", { action });
  if (status === "cancelled") return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <div className="flex gap-1">
      {status === "registered" && (
        <>
          <Button size="icon-xs" variant={attended === 1 ? "default" : "outline"} disabled={!!busy} onClick={() => act("attended")} aria-label={`Mark ${id} attended`} title="Attended / มาร่วม"><UserCheck aria-hidden /></Button>
          <Button size="icon-xs" variant={attended === 0 ? "default" : "outline"} disabled={!!busy} onClick={() => act("no_show")} aria-label={`Mark ${id} no-show`} title="No-show / ไม่มา"><UserX aria-hidden /></Button>
          {attended !== null && <Button size="icon-xs" variant="ghost" disabled={!!busy} onClick={() => act("clear")} aria-label="Clear attendance" title="Clear / ล้าง"><Eraser aria-hidden /></Button>}
        </>
      )}
      <Button size="icon-xs" variant="ghost" className="text-orange-800" disabled={!!busy} onClick={() => act("cancel")} aria-label={`Cancel ${id}`} title="Cancel registration / ยกเลิก"><Ban aria-hidden /></Button>
    </div>
  );
}
