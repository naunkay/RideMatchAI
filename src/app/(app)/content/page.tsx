import Link from "next/link";
import { PenLine } from "lucide-react";
import { getDb } from "@/lib/server/db";
import { approvalState, getDrafts, getSettings, listCampaigns } from "@/lib/server/campaigns";
import { PageHeader, Panel } from "@/components/page-parts";
import { T } from "@/lib/i18n/client";
import { SettingsForm } from "@/components/campaign/settings-form";
import { channelLabel } from "@/lib/labels";
import { reasonLabel } from "@/lib/share";
import { ShareButtons } from "@/components/content/share-buttons";

export const dynamic = "force-dynamic";

export default function ContentPage() {
  const db = getDb();
  const rows = listCampaigns(db)
    .filter((c) => c.source === "app")
    .map((c) => {
      const drafts = getDrafts(db, c.campaign_id);
      const findings = drafts.flatMap((d) => (d.guard_findings_json ? (JSON.parse(d.guard_findings_json) as { severity: string }[]) : []));
      return { c, drafts, blocks: findings.filter((f) => f.severity === "block").length, warns: findings.filter((f) => f.severity === "warn").length, approval: approvalState(db, c.campaign_id) };
    });

  return (
    <>
      <PageHeader title="nav.content" icon={PenLine} />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <Panel title={{ en: "Campaign drafts", th: "ร่างข้อความของแคมเปญ" }}>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground"><T b={{ en: "No campaigns created in the app yet. Start one from Campaign Builder.", th: "ยังไม่มีแคมเปญที่สร้างในแอป เริ่มได้จากหน้าสร้างแคมเปญ" }} /></p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="p-2"><T b={{ en: "Campaign", th: "แคมเปญ" }} /></th>
                    <th className="p-2"><T b={{ en: "Channels", th: "ช่องทาง" }} /></th>
                    <th className="p-2"><T b={{ en: "Source", th: "ที่มา" }} /></th>
                    <th className="p-2"><T b={{ en: "Content checks", th: "การตรวจเนื้อหา" }} /></th>
                    <th className="p-2"><T b={{ en: "Approval", th: "การอนุมัติ" }} /></th>
                    <th className="p-2"><T b={{ en: "Use the drafts", th: "นำร่างไปใช้" }} /></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ c, drafts, blocks, warns, approval }) => (
                    <tr key={c.campaign_id} className="border-t">
                      <td className="p-2"><Link href={`/campaigns/${c.campaign_id}`} className="font-medium underline-offset-2 hover:underline">{c.title}</Link><div className="font-mono text-[11px] text-muted-foreground">{c.campaign_id}</div></td>
                      <td className="p-2"><div className="flex gap-1">{drafts.length ? drafts.map((d) => <span key={d.channel} className="whitespace-nowrap rounded-full bg-muted px-2 py-0.5 text-[11px]">{channelLabel(d.channel)}</span>) : "—"}</div></td>
                      <td className="p-2 text-xs">{drafts.length ? [...new Set(drafts.map((d) => (d.generated_by === "template" ? "Fact template" : "AI")))].join(" + ") : "—"}{drafts.some((d) => d.edited) ? " · edited" : ""}{drafts.some((d) => d.generated_by !== "template") && <div className="whitespace-nowrap text-[11px] text-muted-foreground">{[...new Set(drafts.filter((d) => d.generated_by !== "template").map((d) => d.generated_by))].join(", ")}</div>}</td>
                      <td className="whitespace-nowrap p-2 text-xs">{drafts.length ? <><span className={blocks ? "text-orange-700" : "text-emerald-700"}>{blocks} block</span> · {warns} warn</> : "—"}</td>
                      <td className="p-2 text-xs">{approval.valid ? <span className="whitespace-nowrap rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-900"><T b={{ en: "Approved", th: "อนุมัติแล้ว" }} inline /></span> : approval.history[0]?.status === "invalidated" ? (
                        <div data-testid={`approval-cancelled-${c.campaign_id}`}>
                          <span className="whitespace-nowrap rounded-full bg-orange-100 px-2 py-0.5 text-orange-900"><T b={{ en: "Approval cancelled", th: "การอนุมัติถูกยกเลิก" }} inline /></span>
                          <div className="mt-1 text-[11px] text-muted-foreground"><T b={{ en: `Because: ${reasonLabel(approval.history[0].invalidated_reason).en}`, th: `เพราะ: ${reasonLabel(approval.history[0].invalidated_reason).th}` }} inline /></div>
                          <Link href={`/campaigns/${c.campaign_id}#approval-title`} className="text-[11px] font-medium text-navy underline underline-offset-2"><T b={{ en: "Review and re-approve", th: "ตรวจและอนุมัติใหม่" }} inline /></Link>
                        </div>
                      ) : <span className="whitespace-nowrap rounded-full bg-muted px-2 py-0.5"><T b={{ en: "Not approved", th: "ยังไม่อนุมัติ" }} inline /></span>}</td>
                      <td className="p-2">{drafts.length ? <ShareButtons approved={approval.valid} drafts={drafts.map((d) => ({ channel: d.channel, subject_en: d.subject_en ?? "", subject_th: d.subject_th ?? "", body_en: d.body_en ?? "", body_th: d.body_th ?? "" }))} /> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground"><T b={{ en: "Edit drafts inside each campaign. Thai and English are always shown side by side. The buttons only copy or open a draft in your own app once the campaign is approved; you choose who gets it and press send. RideMatch posts and sends nothing.", th: "แก้ไขร่างภายในแต่ละแคมเปญ แสดงภาษาไทยและอังกฤษคู่กันเสมอ ปุ่มเหล่านี้คัดลอกหรือเปิดร่างในแอปของคุณได้เมื่อแคมเปญได้รับอนุมัติแล้วเท่านั้น คุณเลือกผู้รับและกดส่งเอง RideMatch ไม่โพสต์หรือส่งข้อความใด ๆ" }} /></p>
        </Panel>
        <Panel title={{ en: "Official channel links", th: "ลิงก์ช่องทางทางการ" }}>
          <SettingsForm initial={getSettings(db)} />
        </Panel>
      </div>
    </>
  );
}
