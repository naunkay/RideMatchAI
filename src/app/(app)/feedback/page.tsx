import Link from "next/link";
import { MessageSquareText } from "lucide-react";
import { getDb } from "@/lib/server/db";
import { latestAnalysis, listFeedback, rulesFeedbackThemes, type FeedbackAnalysis } from "@/lib/server/insights";
import { listEvents } from "@/lib/server/campaigns";
import { llmConfig } from "@/lib/server/llm";
import { PageHeader, Panel, SyntheticBadge } from "@/components/page-parts";
import { T } from "@/lib/i18n/client";
import { ThemeList } from "@/components/feedback/theme-list";
import { AiFeedbackButton } from "@/components/feedback/ai-button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  const { event } = await searchParams;
  const db = getDb();
  const events = listEvents(db);
  const eventId = events.some((e) => e.event_id === event) ? event! : null;
  const rows = listFeedback(db, eventId);
  const scope = eventId ?? "all";
  const rules = rulesFeedbackThemes(rows, scope);
  const ai = latestAnalysis<FeedbackAnalysis>(db, "feedback", scope);
  const counts = new Map<string, number>();
  for (const r of listFeedback(db)) counts.set(r.event_id ?? "-", (counts.get(r.event_id ?? "-") ?? 0) + 1);
  const byText = [...rows.reduce((m, r) => m.set(r.text, (m.get(r.text) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);

  return (
    <>
      <PageHeader title="nav.feedback" icon={MessageSquareText} />
      <nav className="mb-4 flex flex-wrap gap-1.5 text-sm" aria-label="Filter by event">
        <Link href="/feedback" className={cn("rounded-full border px-3 py-1", !eventId ? "border-navy bg-navy text-white" : "bg-white")}><T b={{ en: "All events", th: "ทุกอีเวนต์" }} inline /></Link>
        {events.filter((e) => counts.get(e.event_id)).map((e) => (
          <Link key={e.event_id} href={`/feedback?event=${e.event_id}`} className={cn("rounded-full border px-3 py-1", eventId === e.event_id ? "border-navy bg-navy text-white" : "bg-white")}>{e.event_id} <span className="opacity-70">({counts.get(e.event_id)})</span></Link>
        ))}
      </nav>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title={{ en: "Themes: AI", th: "ประเด็น: AI" }} badge={<AiFeedbackButton eventId={eventId} available={llmConfig().available} />}>
          {ai ? <ThemeList a={ai} /> : (
            <p className="text-sm text-muted-foreground" data-testid="ai-feedback-empty">
              <T b={llmConfig().available ? { en: "Not run yet for this selection.", th: "ยังไม่ได้วิเคราะห์สำหรับตัวเลือกนี้" } : { en: "Blocked: no LLM_API_KEY configured. No AI analysis has been run. The keyword grouping on the right is not AI.", th: "ถูกบล็อก: ยังไม่ได้ตั้งค่า LLM_API_KEY ยังไม่มีการวิเคราะห์ด้วย AI การจัดกลุ่มคำสำคัญด้านขวาไม่ใช่ AI" }} />
            </p>
          )}
        </Panel>
        <Panel title={{ en: "Themes: keyword grouping (no AI)", th: "ประเด็น: จัดกลุ่มด้วยคำสำคัญ (ไม่ใช้ AI)" }}>
          <ThemeList a={rules} />
        </Panel>
      </div>
      <Panel className="mt-6" title={{ en: "Comments", th: "ความคิดเห็น" }} badge={<SyntheticBadge />}>
        <p className="mb-2 text-xs text-muted-foreground"><T b={{ en: `${rows.length} comments, only ${byText.length} distinct texts. The synthetic file repeats a few phrases, so it cannot show how well AI handles varied real feedback.`, th: `${rows.length} ความคิดเห็น มีข้อความไม่ซ้ำเพียง ${byText.length} แบบ ไฟล์สังเคราะห์ใช้ข้อความซ้ำ จึงยังวัดความสามารถของ AI กับความคิดเห็นจริงที่หลากหลายไม่ได้` }} /></p>
        <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2"><T b={{ en: "Text", th: "ข้อความ" }} /></th><th className="p-2"><T b={{ en: "Times", th: "จำนวนครั้ง" }} /></th></tr></thead>
          <tbody>{byText.map(([text, n]) => <tr key={text} className="border-t"><td className="p-2">{text}</td><td className="p-2 tabular-nums">{n}</td></tr>)}</tbody></table>
      </Panel>
    </>
  );
}
