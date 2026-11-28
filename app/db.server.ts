import { PrismaClient } from "@prisma/client";

declare global {
  var prismaGlobal: PrismaClient | undefined;
}

function getDatabaseUrl(): string | undefined {
  const url = process.env.DATABASE_URL;
  if (!url) {
    // console.warn("[Prisma] DATABASE_URL is not defined in process.env!");
    return undefined;
  }
  return url;
}

const db: PrismaClient = global.prismaGlobal ?? new PrismaClient({
  datasourceUrl: getDatabaseUrl(),
  log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
});

global.prismaGlobal = db;

// Aggressively warm up Neon compute on server start.
// Neon Free Tier auto-suspends after 5 min idle and can take 40-60s to wake.
// We retry up to 10 times with 5s gaps = 50s total window.
async function warmupNeon() {
  for (let attempt = 1; attempt <= 10; attempt++) {
    try {
      await db.$queryRaw`SELECT 1`;
      // warmup complete
      return;
    } catch (err: any) {
      const code = String(err?.code ?? "");
      const msg = String(err?.message ?? "");
      const isRetryable =
        code === "P1001" ||
        code === "P1008" ||
        code === "P2024" ||
        msg.includes("connection pool") ||
        msg.includes("Can't reach") ||
        msg.includes("timed out");
      if (isRetryable && attempt < 10) {
        // waking up neon...
        await new Promise((r) => setTimeout(r, 5000));
      } else {
        // warmup gave up
        return;
      }
    }
  }
}

// Fire warmup immediately — runs in background, does not block module load
warmupNeon();

export default db;
