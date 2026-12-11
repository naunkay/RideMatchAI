// Masks contact details and identifiers in free text before it is sent to the LLM (owner notes, feedback comments).
// What it catches: email addresses, Thai and international phone numbers, 13-digit Thai ID numbers, links, LINE IDs
// written as "line: xxx" / "ไลน์ xxx" / "@handle", and RideMatch customer/test IDs (C0001, T0001).
// What it does NOT catch: personal names or street addresses written in plain words. Those are not reliably
// detectable with rules, so staff guidance says not to type them into notes (see docs).
export type RedactionResult = { text: string; masked: Record<string, number> };

const RULES: [string, RegExp, string][] = [
  ["email", /[^\s@<>()"']+@[^\s@<>()"']+\.[a-z]{2,}/gi, "[email]"],
  ["link", /\bhttps?:\/\/[^\s<>"'()\]]+|\bwww\.[^\s<>"'()\]]+/gi, "[link]"],
  ["line_id", /(?:\bline(?:\s*id)?|ไลน์|ไอดีไลน์)\s*[:：]?\s*@?[a-z0-9._-]{3,}/gi, "[line-id]"],
  ["thai_id", /\b\d[-\s]?\d{4}[-\s]?\d{5}[-\s]?\d{2}[-\s]?\d\b/g, "[id-number]"],
  ["phone", /(?:\+66[-\s]?|\b0)\d{1,2}[-\s]?\d{3}[-\s]?\d{3,4}\b/g, "[phone]"],
  ["handle", /(?<![\w.])@[a-z0-9._]{3,}/gi, "[handle]"],
  ["customer_id", /\b[CT]\d{4}\b/g, "[customer-id]"],
];

export function redactPII(input: string | null | undefined): RedactionResult {
  let text = input ?? "";
  const masked: Record<string, number> = {};
  for (const [name, re, token] of RULES) {
    text = text.replace(re, () => { masked[name] = (masked[name] ?? 0) + 1; return token; });
  }
  return { text, masked };
}

export const redact = (s: string | null | undefined) => redactPII(s).text;
