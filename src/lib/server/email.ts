// Email test mode. Disabled by default; only allowlisted test recipients; one recipient per send;
// requires a valid campaign approval and an explicit confirmation; rate limited; every attempt is logged (masked).
import nodemailer from "nodemailer";
import { audit, type Db } from "./db-core";
import { approvalState, getDrafts, WorkflowError } from "./campaigns";
import { maskContact } from "./events";

export const EMAIL_RATE_LIMIT_PER_HOUR = 5;

export type EmailConfig = { enabled: boolean; allowlist: string[]; smtp: { host: string; port: number; user: string; password: string; from: string } | null };
export function emailConfig(env: NodeJS.ProcessEnv = process.env): EmailConfig {
  const host = env.SMTP_HOST?.trim() ?? "";
  return {
    enabled: env.EMAIL_SEND_ENABLED?.trim().toLowerCase() === "true",
    allowlist: (env.EMAIL_TEST_ALLOWLIST ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
    smtp: host ? { host, port: Number(env.SMTP_PORT) || 1025, user: env.SMTP_USER ?? "", password: env.SMTP_PASSWORD ?? "", from: env.SMTP_FROM?.trim() || "RideMatch AI test <test@localhost>" } : null,
  };
}
/** Safe for the UI: no addresses, no secrets. */
export function emailStatus(cfg = emailConfig()) {
  return { enabled: cfg.enabled, allowlistCount: cfg.allowlist.length, smtpConfigured: !!cfg.smtp, smtpHost: cfg.smtp?.host ?? null, ratePerHour: EMAIL_RATE_LIMIT_PER_HOUR };
}

export type Sender = (msg: { from: string; to: string; subject: string; text: string }) => Promise<{ messageId: string }>;
const smtpSender = (cfg: NonNullable<EmailConfig["smtp"]>): Sender => {
  const t = nodemailer.createTransport({ host: cfg.host, port: cfg.port, secure: cfg.port === 465, auth: cfg.user ? { user: cfg.user, pass: cfg.password } : undefined });
  return async (m) => ({ messageId: (await t.sendMail(m)).messageId });
};

export type SendRequest = { campaignId: string; to: string; lang: "en" | "th" | "both"; requestedBy: string; confirm: boolean };

export async function sendTestEmail(db: Db, req: SendRequest, cfg = emailConfig(), sender?: Sender) {
  const to = req.to.trim().toLowerCase();
  const masked = maskContact(to);
  const by = req.requestedBy.trim().slice(0, 80);
  const log = (status: "sent" | "blocked" | "failed", reason: string | null, approvalId: string | null = null, messageId: string | null = null) => {
    db.prepare("INSERT INTO email_outbox(campaign_id, recipient_masked, status, reason, approval_id, requested_by, message_id) VALUES (?,?,?,?,?,?,?)")
      .run(req.campaignId, masked, status, reason, approvalId, by || "unknown", messageId);
    audit(db, by || "unknown", `email.${status}`, "campaign", req.campaignId, { recipient: masked, reason });
  };
  const block = (reason: string, status = 403): never => { log("blocked", reason); throw new WorkflowError(`Email blocked: ${reason}`, status); };

  if (!cfg.enabled) block("sending is disabled (EMAIL_SEND_ENABLED is not true).");
  if (!by) block("requester name is required.", 400);
  if (!req.confirm) block("explicit confirmation is required for each send.", 400);
  if (/[,;\s]/.test(to)) block("only one recipient per send. Bulk sending is not supported.", 400);
  if (!cfg.allowlist.includes(to)) block("recipient is not on EMAIL_TEST_ALLOWLIST.");
  const approval = approvalState(db, req.campaignId);
  if (!approval.valid || !approval.active) block("the campaign has no valid approval.", 409);
  const sentLastHour = (db.prepare("SELECT COUNT(*) n FROM email_outbox WHERE status='sent' AND created_at >= datetime('now','-1 hour')").get() as { n: number }).n;
  if (sentLastHour >= EMAIL_RATE_LIMIT_PER_HOUR) block(`rate limit reached (${EMAIL_RATE_LIMIT_PER_HOUR} per hour).`, 429);
  if (!cfg.smtp && !sender) block("SMTP is not configured (SMTP_HOST).", 409);

  const d = getDrafts(db, req.campaignId).find((x) => x.channel === "email");
  if (!d) block("the campaign has no email draft.", 409);
  const draft = d!;
  const subject = req.lang === "th" ? draft.subject_th : req.lang === "en" ? draft.subject_en : `${draft.subject_th} / ${draft.subject_en}`;
  const body = req.lang === "th" ? draft.body_th : req.lang === "en" ? draft.body_en : `${draft.body_th}\n\n---\n\n${draft.body_en}`;
  const footer = "\n\n--\nTEST MESSAGE from the RideMatch AI local prototype. Not sent to any customer. / ข้อความทดสอบจากต้นแบบ RideMatch AI ไม่ได้ส่งถึงลูกค้า";
  try {
    const send = sender ?? smtpSender(cfg.smtp!);
    const r = await send({ from: cfg.smtp?.from ?? "test@localhost", to, subject: `[TEST] ${subject ?? ""}`, text: `${body ?? ""}${footer}` });
    log("sent", null, approval.active!.approval_id, r.messageId);
    return { status: "sent" as const, recipient: masked, approvalId: approval.active!.approval_id };
  } catch (e) {
    log("failed", `SMTP error: ${(e as Error).name}`, approval.active!.approval_id);
    throw new WorkflowError("Email failed at the SMTP server. Nothing was retried.", 502);
  }
}

export function outbox(db: Db, limit = 30) {
  return db.prepare("SELECT campaign_id, recipient_masked, status, reason, approval_id, requested_by, created_at FROM email_outbox ORDER BY id DESC LIMIT ?").all(limit).map((r) => ({ ...r })) as
    { campaign_id: string | null; recipient_masked: string; status: string; reason: string | null; approval_id: string | null; requested_by: string; created_at: string }[];
}
