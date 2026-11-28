/**
 * warm-db.cjs — Wakes up Neon BEFORE the app starts.
 * CRITICAL FIXES:
 *  1. Uses DIRECT_URL (bypasses PgBouncer, connects directly to Neon compute)
 *  2. Creates a NEW PrismaClient on each attempt (avoids stale broken pool)
 *  3. Uses connect_timeout=90 so TCP waits long enough for Neon cold start (~60s)
 */

const { PrismaClient } = require("@prisma/client");
require("dotenv").config();

const MAX_RETRIES = 12;
const RETRY_DELAY_MS = 3000;

async function tryConnect(datasourceUrl) {
  const prisma = new PrismaClient({ datasourceUrl });
  try {
    await prisma.$queryRaw`SELECT 1`;
    await prisma.$disconnect();
    return true;
  } catch (err) {
    await prisma.$disconnect().catch(() => {});
    throw err;
  }
}

async function warmDatabase() {
  const base = process.env.DATABASE_URL_UNPOOLED || process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!base) {
    console.log("[WarmDB] No DATABASE_URL found, skipping warmup.");
    return;
  }

  // Use direct connection with long timeout — bypasses PgBouncer so Neon wakes properly
  const sep = base.includes("?") ? "&" : "?";
  const url = `${base}${sep}connect_timeout=90&pool_timeout=90&connection_limit=1`;

  const masked = url.replace(/:([^:@]+)@/, ":******@");
  console.log("[WarmDB] Connecting via:", masked.split("?")[0]);
  console.log("[WarmDB] Waking up Neon database (this may take 30-60s on cold start)...");

  for (let i = 1; i <= MAX_RETRIES; i++) {
    try {
      await tryConnect(url); // NEW PrismaClient every attempt — avoids stale pool
      console.log(`[WarmDB] ✅ Database is ready! (attempt ${i}/${MAX_RETRIES})`);
      return;
    } catch (err) {
      const msg = String(err?.message ?? err).slice(0, 120);
      console.log(`[WarmDB] Attempt ${i}/${MAX_RETRIES}: ${msg}`);
      if (i < MAX_RETRIES) {
        console.log(`[WarmDB] Waiting ${RETRY_DELAY_MS / 1000}s before next attempt...`);
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      }
    }
  }

  console.log("[WarmDB] ⚠️  DB warmup timed out — starting app anyway...");
}

warmDatabase()
  .then(() => process.exit(0))
  .catch(() => process.exit(0));
