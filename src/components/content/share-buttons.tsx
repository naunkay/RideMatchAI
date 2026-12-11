"use client";

import { Copy, Mail, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { bilingualText, lineShareUrl, mailtoFor } from "@/lib/share";

type Draft = { channel: string; subject_en: string; subject_th: string; body_en: string; body_th: string };

/** Hand-off buttons: copy or open the approved draft in the person's own app. Nothing is sent by RideMatch. */
export function ShareButtons({ drafts, approved }: { drafts: Draft[]; approved: boolean }) {
  const t = useT();
  const get = (ch: string) => drafts.find((d) => d.channel === ch);
  const fb = get("facebook"), line = get("line"), email = get("email");
  const why = approved ? undefined : t({ en: "Approve the campaign first", th: "ต้องอนุมัติแคมเปญก่อน" });
  const copy = async () => {
    if (!fb) return;
    try { await navigator.clipboard.writeText(bilingualText(fb)); toast.success(t({ en: "Facebook post copied. Paste it into Facebook.", th: "คัดลอกโพสต์ Facebook แล้ว นำไปวางใน Facebook" })); }
    catch { toast.error(t({ en: "Copy failed. Open the campaign and copy from the draft.", th: "คัดลอกไม่สำเร็จ เปิดแคมเปญแล้วคัดลอกจากร่าง" })); }
  };
  return (
    <div className="flex flex-wrap gap-1" title={why}>
      <Button size="xs" variant="outline" disabled={!approved || !fb} onClick={copy} data-testid="share-facebook"><Copy aria-hidden /> <T b={{ en: "Copy Facebook post", th: "คัดลอกโพสต์ Facebook" }} inline /></Button>
      <Button size="xs" variant="outline" disabled={!approved || !line} onClick={() => line && window.open(lineShareUrl(line), "_blank", "noopener,noreferrer")} data-testid="share-line"><MessageCircle aria-hidden /> <T b={{ en: "Open in LINE", th: "เปิดใน LINE" }} inline /></Button>
      <Button size="xs" variant="outline" disabled={!approved || !email} onClick={() => { if (email) window.location.href = mailtoFor(email); }} data-testid="share-email"><Mail aria-hidden /> <T b={{ en: "Open in email app", th: "เปิดในแอปอีเมล" }} inline /></Button>
    </div>
  );
}
