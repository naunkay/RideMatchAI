import "server-only";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

export async function readCsvUpload(req: Request): Promise<{ ok: true; text: string; filename: string; form: FormData } | { ok: false; status: number; error: string }> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_UPLOAD_BYTES + 64 * 1024) return { ok: false, status: 413, error: "File too large (max 2 MB)." };
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return { ok: false, status: 400, error: "Expected multipart form data with a 'file' field." };
  }
  const file = form.get("file");
  if (!(file instanceof File)) return { ok: false, status: 400, error: "No file uploaded." };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, status: 413, error: "File too large (max 2 MB)." };
  if (!/\.csv$/i.test(file.name)) return { ok: false, status: 415, error: "Only .csv files are accepted." };
  const text = await file.text();
  return { ok: true, text, filename: file.name, form };
}
