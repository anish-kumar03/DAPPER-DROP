import { NextResponse } from "next/server";
import { getHealthReport } from "@/services/health.service";
import { logger } from "@/services/logger.service";
import { toSafeErrorPayload } from "@/utils/errors";

export async function GET() {
  try {
    const report = getHealthReport();
    return NextResponse.json(
      { ok: true, data: report },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch (error) {
    logger.error("Health check endpoint failed.", { error });
    const safeError = toSafeErrorPayload(error);
    return NextResponse.json(
      { ok: false, error: safeError },
      { status: safeError.statusCode },
    );
  }
}
