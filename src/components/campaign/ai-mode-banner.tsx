import { Bot, ShieldAlert } from "lucide-react";
import { T } from "@/lib/i18n/client";

export function AiModeBanner({ available, model }: { available: boolean; model: string }) {
  if (available)
    return (
      <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs text-emerald-900" title="Server-side Anthropic API call. Structured customer names, contact details and identifiers are excluded from the AI payload. Common contact information in free-text notes is masked. However, names and addresses embedded in free text may not be detected. Additional redaction and security review are required before using real customer data.">
        <Bot className="size-3.5 shrink-0" aria-hidden />
        <T b={{ en: `AI on: Claude (${model}) · names, contacts and IDs are not sent; contacts in notes are masked, but names or addresses typed in notes may not be · consent and model rules stay rule-based`, th: `เปิด AI: Claude (${model}) · ไม่ส่งชื่อ ช่องทางติดต่อ และรหัสลูกค้า ข้อมูลติดต่อในบันทึกจะถูกปิดบัง แต่ชื่อหรือที่อยู่ที่พิมพ์ไว้ในบันทึกอาจตรวจไม่พบ · ความยินยอมและรุ่นรถใช้กฎเสมอ` }} inline />
      </div>
    );
  return (
    <div role="status" className="flex items-start gap-2 rounded-xl border border-orange-300 bg-orange-50 p-3 text-sm text-orange-900" data-testid="rules-only-banner">
      <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <T b={{ en: "Rules-only mode: LLM_API_KEY is not configured, so no AI runs. Criteria use keyword rules, matching uses keyword rules, and AI drafting is unavailable (fact template or manual writing only). AI evaluation cases are blocked until a key is added.", th: "โหมดกฎเท่านั้น: ยังไม่ได้ตั้งค่า LLM_API_KEY จึงไม่มีการใช้ AI การดึงเงื่อนไขและการคัดเลือกใช้กฎคำสำคัญ และไม่สามารถร่างข้อความด้วย AI ได้ (ใช้แม่แบบข้อเท็จจริงหรือเขียนเอง) กรณีทดสอบ AI จะถูกระงับจนกว่าจะเพิ่มคีย์" }} />
    </div>
  );
}
