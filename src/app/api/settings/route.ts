import { z } from "zod";
import { body, db, handle } from "@/lib/server/api";
import { getSettings, saveSettings } from "@/lib/server/campaigns";

const S = z.object({ facebook_page_url: z.string().max(300).optional(), line_account_url: z.string().max(300).optional() });

export async function PUT(req: Request) {
  return handle(async () => {
    saveSettings(db(), await body(req, S));
    return getSettings(db());
  });
}
