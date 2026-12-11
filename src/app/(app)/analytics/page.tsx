import { BarChart3 } from "lucide-react";
import { getDb } from "@/lib/server/db";
import { campaignAnalytics, metricHistory, unattributed, type Rate, type Valued } from "@/lib/server/analytics";
import { Fold, HelpNote, PageHeader, Panel, SyntheticBadge } from "@/components/page-parts";
import { T } from "@/lib/i18n/client";
import { MetricForm } from "@/components/analytics/metric-form";

export const dynamic = "force-dynamic";
const METRIC_LABEL: Record<string, { en: string; th: string }> = {
  contacted: { en: "Contacted", th: "ติดต่อแล้ว" },
  responded: { en: "Responded", th: "ตอบกลับ" },
  cost_thb: { en: "Cost (THB)", th: "ต้นทุน (บาท)" },
  contribution_per_attendee_thb: { en: "Contribution / attendee (THB)", th: "กำไรส่วนเพิ่ม / ผู้เข้าร่วม (บาท)" },
};

function Val({ v, money }: { v: Valued; money?: boolean }) {
  if (v.value === null) return <span className="text-xs text-muted-foreground"><T b={{ en: "not entered", th: "ยังไม่กรอก" }} inline /></span>;
  return <span title={`${v.provenance ?? ""}${v.enteredBy ? ` · ${v.enteredBy}` : ""}`} className="tabular-nums underline decoration-dotted underline-offset-2">{money ? `฿${v.value.toLocaleString()}` : v.value.toLocaleString()}</span>;
}
function RateCell({ r, pct, money }: { r: Rate; pct?: boolean; money?: boolean }) {
  if (r.value === null) return <span className="text-xs text-orange-800" data-testid="rate-unavailable"><T b={{ en: "unavailable", th: "คำนวณไม่ได้" }} inline /><span className="block text-[10px] text-muted-foreground"><T b={(r as { reason: { en: string; th: string } }).reason} inline /></span></span>;
  return <span className="font-semibold tabular-nums">{pct ? `${(r.value * 100).toFixed(1)}%` : money ? `${r.value < 0 ? "−" : ""}฿${Math.abs(Math.round(r.value)).toLocaleString()}` : r.value}</span>;
}

export default function AnalyticsPage() {
  const db = getDb();
  const rows = campaignAnalytics(db);
  const app = rows.filter((r) => r.source === "app");
  const hist = rows.filter((r) => r.source !== "app");
  const unatt = unattributed(db);
  const history = metricHistory(db);
  const histTotals = hist.reduce((s, r) => ({ unique: s.unique + r.unique, contacted: s.contacted + (r.contacted.value ?? 0) }), { unique: 0, contacted: 0 });

  const table = (list: typeof rows, synthetic: boolean) => (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[980px] text-sm">
        <thead className="text-left text-xs text-muted-foreground">
          <tr>
            <th className="p-2"><T b={{ en: "Campaign", th: "แคมเปญ" }} /></th>
            <th className="p-2"><T b={{ en: "Unique registrations", th: "ผู้ลงทะเบียน (ไม่ซ้ำ)" }} /></th>
            <th className="p-2">Facebook / Email / LINE / <T b={{ en: "unknown", th: "ไม่ทราบ" }} inline /></th>
            <th className="p-2"><T b={{ en: "Contacted", th: "ติดต่อแล้ว" }} /></th>
            <th className="p-2"><T b={{ en: "Registration rate", th: "อัตราการลงทะเบียน" }} /></th>
            <th className="p-2"><T b={{ en: "Attended", th: "มาร่วม" }} /></th>
            <th className="p-2"><T b={{ en: "Cost", th: "ต้นทุน" }} /></th>
            <th className="p-2"><T b={{ en: "Contribution profit", th: "กำไรส่วนเพิ่ม" }} /></th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.campaign_id} className="border-t align-top" data-testid={`an-${r.campaign_id}`}>
              <td className="p-2"><div className="font-medium">{r.title}</div><div className="font-mono text-[11px] text-muted-foreground">{r.campaign_id} · {r.event_title ?? "no event"}</div></td>
              <td className="p-2 tabular-nums">{r.unique}{r.waitlisted > 0 && <span className="block text-[11px] text-amber-800">{r.waitlisted} waitlisted</span>}{r.testRegs > 0 && <span className="block text-[11px] text-sky-700">{r.testRegs} test</span>}</td>
              <td className="p-2 tabular-nums">{r.byChannel.facebook} / {r.byChannel.email} / {r.byChannel.line} / <span className={r.byChannel.unknown ? "text-orange-800" : ""}>{r.byChannel.unknown}</span></td>
              <td className="p-2"><Val v={r.contacted} /></td>
              <td className="p-2"><RateCell r={r.rate} pct /></td>
              <td className="p-2 tabular-nums">{r.attended}</td>
              <td className="p-2"><Val v={r.cost} money /></td>
              <td className="p-2"><RateCell r={r.profit} money /></td>
            </tr>
          ))}
          {list.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">—</td></tr>}
        </tbody>
      </table>
      {synthetic && <p className="mt-2 text-xs text-muted-foreground"><T b={{ en: "Contacted and cost for these rows come from the synthetic starter-kit file. They illustrate the calculation and are not business results.", th: "ตัวเลขติดต่อและต้นทุนในแถวเหล่านี้มาจากไฟล์ข้อมูลสังเคราะห์ ใช้แสดงวิธีคำนวณ ไม่ใช่ผลทางธุรกิจ" }} /></p>}
    </div>
  );

  return (
    <>
      <PageHeader title="nav.analytics" icon={BarChart3} />
      <div className="-mt-3 mb-5">
        <HelpNote label={{ en: "How the numbers are calculated", th: "วิธีคำนวณตัวเลข" }}><T b={{ en: "Registration rate = unique registrations ÷ contacted, shown only when contacted is entered and above 0. Contribution profit = attendees × contribution per attendee − cost (not revenue). Hover a number to see where it came from.", th: "อัตราการลงทะเบียน = ผู้ลงทะเบียนไม่ซ้ำ ÷ จำนวนที่ติดต่อ แสดงเมื่อกรอกจำนวนที่ติดต่อและมากกว่า 0 เท่านั้น กำไรส่วนเพิ่ม = ผู้เข้าร่วม × กำไรต่อคน − ต้นทุน (ไม่ใช่รายได้) วางเมาส์บนตัวเลขเพื่อดูที่มา" }} /></HelpNote>
      </div>
      <div className="space-y-6">
        <Panel title={{ en: "Campaigns created in the app", th: "แคมเปญที่สร้างในแอป" }}>{table(app, false)}</Panel>
        <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
          <Fold className="self-start" title={{ en: `Unattributed registrations (${unatt.reduce((n, u) => n + u.n, 0)})`, th: `การลงทะเบียนที่ไม่ทราบที่มา (${unatt.reduce((n, u) => n + u.n, 0)})` }}>
            {unatt.length === 0 ? <p className="text-sm text-muted-foreground">—</p> : (
              <ul className="space-y-1 text-sm" data-testid="unattributed">{unatt.map((u) => <li key={u.event_id}><span className="font-mono text-xs">{u.event_id}</span> {u.title}: <strong className="tabular-nums">{u.n}</strong> <span className="text-xs text-muted-foreground">({u.notes})</span></li>)}</ul>
            )}
            <p className="mt-2 text-xs text-muted-foreground"><T b={{ en: "Registrations without a valid campaign link are counted here, not guessed into a campaign.", th: "การลงทะเบียนที่ไม่มีลิงก์แคมเปญที่ถูกต้องจะนับไว้ที่นี่ ไม่เดาว่ามาจากแคมเปญใด" }} /></p>
          </Fold>
          <Fold className="self-start" title={{ en: "Enter a number (contacted, cost, contribution)", th: "กรอกตัวเลข (ติดต่อ ต้นทุน กำไรต่อคน)" }}>
            <MetricForm campaigns={app.map((r) => ({ id: r.campaign_id, title: r.title }))} />
          </Fold>
        </div>
        <Fold title={{ en: `Historical demo campaigns (${hist.length})`, th: `แคมเปญตัวอย่างในอดีต (${hist.length})` }} badge={<SyntheticBadge />}>
          <p className="mb-2 text-sm"><T b={{ en: `All historical rows together: ${histTotals.unique} unique registrations from ${histTotals.contacted} synthetic contacts.`, th: `รวมทุกแถว: ผู้ลงทะเบียนไม่ซ้ำ ${histTotals.unique} คน จากการติดต่อสังเคราะห์ ${histTotals.contacted} ครั้ง` }} /></p>
          {table(hist, true)}
        </Fold>
        {history.length > 0 && (
          <Fold title={{ en: `Manual entries (${history.length}, newest first)`, th: `รายการที่กรอกเอง (${history.length}, ล่าสุดก่อน)` }}>
            <table className="w-full text-xs"><thead className="text-left text-muted-foreground"><tr><th className="p-1.5">Time (UTC)</th><th className="p-1.5">Campaign</th><th className="p-1.5">Metric</th><th className="p-1.5">Value</th><th className="p-1.5">Provenance</th><th className="p-1.5">By</th></tr></thead>
              <tbody>{history.map((h, i) => <tr key={i} className="border-t"><td className="whitespace-nowrap p-1.5">{h.created_at}</td><td className="whitespace-nowrap p-1.5 font-mono">{h.campaign_id}</td><td className="whitespace-nowrap p-1.5"><T b={METRIC_LABEL[h.metric] ?? { en: h.metric, th: h.metric }} inline /></td><td className="p-1.5 tabular-nums">{h.value}</td><td className="p-1.5">{h.provenance}</td><td className="p-1.5">{h.entered_by}</td></tr>)}</tbody></table>
          </Fold>
        )}
      </div>
    </>
  );
}
