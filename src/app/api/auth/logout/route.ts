import { NextResponse } from "next/server";
import { assertSameOriginRequest, toAuthApiErrorResponse } from "@/lib/auth/http";
import {
  createSupabaseServerClient,
  isSupabaseAuthConfigured,
} from "@/lib/db/supabase-server";
import { logger } from "@/services/logger.service";

export async function POST(request: Request) {
  try {
    assertSameOriginRequest(request);
    if (!isSupabaseAuthConfigured()) {
      return NextResponse.json(
        { ok: true },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    await supabase.auth.signOut({ scope: "global" });

    logger.info("User signed out securely", {
      userId: user?.id ?? "anonymous",
    });

    return NextResponse.json(
      { ok: true, redirectTo: "/login?signedOut=1" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
