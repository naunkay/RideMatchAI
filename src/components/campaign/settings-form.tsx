"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";

type S = { facebook_page_url: string; line_account_url: string };
const field = "w-full rounded-lg border border-input bg-white px-3 py-2 text-sm";

export function SettingsForm({ initial }: { initial: S }) {
  const t = useT();
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(v) });
      const j = await res.json();
      if (!res.ok) toast.error(j.error);
      else { toast.success(t({ en: "Saved", th: "บันทึกแล้ว" })); router.refresh(); }
    } finally { setBusy(false); }
  }
  return (
    <form onSubmit={save} className="space-y-3">
      <p className="text-xs text-muted-foreground"><T b={{ en: "Drafts may only use these links. Any other URL in a draft is blocked as invented. Leave empty if you have no official page yet.", th: "ร่างข้อความใช้ได้เฉพาะลิงก์เหล่านี้ ลิงก์อื่นจะถูกบล็อกว่าแต่งขึ้นเอง เว้นว่างได้หากยังไม่มีเพจทางการ" }} /></p>
      <label className="block text-sm"><span className="mb-1 block font-medium">Facebook page URL</span>
        <input className={field} value={v.facebook_page_url} onChange={(e) => setV({ ...v, facebook_page_url: e.target.value })} placeholder="https://" inputMode="url" />
      </label>
      <label className="block text-sm"><span className="mb-1 block font-medium">LINE account URL</span>
        <input className={field} value={v.line_account_url} onChange={(e) => setV({ ...v, line_account_url: e.target.value })} placeholder="https://" inputMode="url" />
      </label>
      <Button type="submit" disabled={busy}><Save className="size-4" aria-hidden /> <T b={{ en: "Save links", th: "บันทึกลิงก์" }} inline /></Button>
    </form>
  );
}
