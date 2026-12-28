import { NextResponse } from "next/server";
import { maskEmail, maskPhoneE164 } from "@/features/auth/utils/phone";
import { getOptionalAuthContext } from "@/lib/auth/session";

export async function GET(request: Request) {
  // Read request headers so Next.js 16 Cache Components never statically prerenders
  // per-session authentication state during build time.
  void request.headers.get("cookie");

  const session = await getOptionalAuthContext();
  if (!session) {
    return NextResponse.json(
      { authenticated: false, user: null },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    {
      authenticated: true,
      user: {
        userId: session.userId,
        fullName: session.fullName,
        emailMasked: session.email ? maskEmail(session.email) : null,
        phoneMasked: session.phoneE164 ? maskPhoneE164(session.phoneE164) : null,
        highestRole: session.highestRole,
        isAdmin: session.isAdmin,
        isSuperAdmin: session.isSuperAdmin,
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
