"use client";

import { Globe, ThumbsUp, MessageSquare, Share2 } from "lucide-react";
import { T } from "@/lib/i18n/client";

type Content = { subject: string; body: string };

function Linkified({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return <>{parts.map((p, i) => (/^https?:\/\//.test(p) ? <span key={i} className="break-all text-sky-700 underline">{p}</span> : <span key={i}>{p}</span>))}</>;
}

/** Visual mock-ups only: they show roughly how staff would paste the draft. Nothing is posted or sent. */
export function ChannelPreview({ channel, c, lang }: { channel: "facebook" | "email" | "line"; c: Content; lang: "en" | "th" }) {
  if (channel === "facebook")
    return (
      <div className="rounded-xl border bg-white p-3 shadow-sm" lang={lang}>
        <div className="mb-2 flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-full bg-navy text-[10px] font-bold text-gold">RM</span>
          <div className="text-xs"><div className="font-semibold"><T b={{ en: "Your dealership page", th: "เพจร้านของคุณ" }} inline /></div><div className="flex items-center gap-1 text-muted-foreground"><T b={{ en: "Preview", th: "ตัวอย่าง" }} inline /> · <Globe className="size-3" aria-hidden /></div></div>
        </div>
        <p className="whitespace-pre-line text-sm"><Linkified text={c.body} /></p>
        <div className="mt-3 flex justify-around border-t pt-2 text-xs text-muted-foreground"><span className="flex items-center gap-1"><ThumbsUp className="size-3.5" />Like</span><span className="flex items-center gap-1"><MessageSquare className="size-3.5" />Comment</span><span className="flex items-center gap-1"><Share2 className="size-3.5" />Share</span></div>
      </div>
    );
  if (channel === "email")
    return (
      <div className="overflow-hidden rounded-xl border bg-white text-sm shadow-sm" lang={lang}>
        <div className="space-y-0.5 border-b bg-muted/50 px-3 py-2 text-xs">
          <div><span className="text-muted-foreground">From:</span> <T b={{ en: "Your dealership", th: "ร้านของคุณ" }} inline /></div>
          <div><span className="text-muted-foreground">To:</span> <span className="rounded bg-white px-1 ring-1 ring-border">{"{one approved recipient}"}</span></div>
          <div className="font-semibold">{c.subject || <span className="text-orange-700">(no subject)</span>}</div>
        </div>
        <p className="whitespace-pre-line px-3 py-3"><Linkified text={c.body} /></p>
      </div>
    );
  return (
    <div className="rounded-xl bg-[#8CABD9]/40 p-3" lang={lang}>
      <div className="flex items-end gap-2">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-navy text-[9px] font-bold text-gold">RM</span>
        <p className="max-w-[85%] whitespace-pre-line rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-sm shadow-sm"><Linkified text={c.body} /></p>
      </div>
    </div>
  );
}
