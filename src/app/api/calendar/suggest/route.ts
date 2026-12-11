import { db, handle, llm } from "@/lib/server/api";
import { aiCalendarSuggestions } from "@/lib/server/insights";

export async function POST() {
  return handle(() => aiCalendarSuggestions(db(), llm()));
}
