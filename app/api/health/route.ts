import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Never cached: the whole point is to ask the database right now.
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Liveness plus a real database round trip, for uptime monitors and the post-deploy smoke test.
 * Reveals nothing beyond up/down and latency.
 */
export async function GET() {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      { status: "ok", database: "up", latencyMs: Date.now() - started },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("[health] database check failed", error);
    return NextResponse.json({ status: "degraded", database: "down" }, { status: 503, headers: NO_STORE });
  }
}
