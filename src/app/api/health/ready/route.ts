import { NextResponse } from "next/server";
import { getReadinessReport } from "@/services/health.service";
import { logger } from "@/services/logger.service";
import { toSafeErrorPayload } from "@/utils/errors";

export async function GET() {
  try {
    const report = await getReadinessReport();
    const httpStatus = report.status === "ready" ? 200 : 503;

    return NextResponse.json(
      { ok: report.status === "ready", data: report },
      {
        status: httpStatus,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch (error) {
    logger.error("Readiness check endpoint failed.", { error });
    const safeError = toSafeErrorPayload(error);
    return NextResponse.json(
      { ok: false, error: safeError },
      { status: safeError.statusCode, headers: { "Cache-Control": "no-store" } },
    );
  }
}
