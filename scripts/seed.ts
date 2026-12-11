// Usage: npm run seed   (resets and reloads synthetic starter-kit data into the SQLite file in DATABASE_URL)
import { openDatabase, resolveDbPath } from "../src/lib/server/db-core";
import { resetDb, seedDb } from "../src/lib/server/seed";
import { overviewStats } from "../src/lib/server/repo";

try { process.loadEnvFile(".env.local"); } catch { /* optional */ }
const db = openDatabase();
if (process.argv.includes("--reset")) resetDb(db);
const r = seedDb(db);
const s = overviewStats(db);
console.log(`Seeded ${resolveDbPath()}`);
console.log(JSON.stringify({ import: r, customers: s.customers.total, events: s.events.total, campaigns: s.campaigns.total, registrations: s.registrations.total, feedback: s.feedback, serviceRecords: s.serviceRecords }, null, 2));
db.close();
console.log("\nIf `npm run dev` is running, restart it now. A server that stayed open during the reset can keep a stale database view (seen 2026-12-07).");
