import type { LoaderFunctionArgs } from "react-router";
import db from "../db.server";

/**
 * Health check & DB Keep-Alive endpoint for production PM2 server monitoring.
 * Hits Neon database with a lightweight SELECT 1 query to prevent compute auto-suspend.
 */
export async function loader({ request }: LoaderFunctionArgs) {
  const startTime = Date.now();
  try {
    await db.$queryRaw`SELECT 1`;
    const latency = Date.now() - startTime;
    return Response.json({
      status: "ok",
      database: "connected",
      latencyMs: latency,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    return Response.json(
      {
        status: "degraded",
        database: "error",
        error: error?.message || String(error),
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
