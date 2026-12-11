import "server-only";
import { openDatabase } from "./db-core";

// One connection per server process. node:sqlite is synchronous and built into Node >= 22.13,
// so no native module has to be compiled (better-sqlite3 has no prebuilt binary for Node 26).
const globalForDb = globalThis as unknown as { __ridematchDb?: ReturnType<typeof openDatabase> };

export function getDb() {
  if (!globalForDb.__ridematchDb) {
    globalForDb.__ridematchDb = openDatabase();
  }
  return globalForDb.__ridematchDb;
}
