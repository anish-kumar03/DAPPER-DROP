import { NextResponse } from "next/server";
import { parseConsentPreferences } from "@/lib/analytics/consent";
import { extractClientIp, extractUserAgent } from "@/lib/auth/http";
import { getOptionalAuthContext } from "@/lib/auth/session";
import { logger } from "@/services/logger.service";
import { resolveAndTrackOutboundOffer } from "@/services/outbound-redirect.service";

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderUnavailableOfferHtml(params: {
  heading: string;
  message: string;
  productSlug?: string | null;
}): string {
  const safeHeading = escapeHtml(params.heading);
  const safeMessage = escapeHtml(params.message);
  const productHref = params.productSlug
    ? `/product/${encodeURIComponent(params.productSlug)}`
    : null;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>${safeHeading} | Dapper Drop</title>
    <style>
      body { font-family: Inter, system-ui, -apple-system, sans-serif; background: #F7FAFD; color: #172B40; margin: 0; padding: 32px 16px; display: flex; min-height: 100vh; align-items: center; justify-content: center; box-sizing: border-box; }
      main { max-width: 480px; width: 100%; background: #FFFFFF; border: 1px solid #E5EDF5; border-radius: 16px; padding: 32px; text-align: center; box-shadow: 0 8px 24px rgba(23,43,64,0.06); }
      h1 { font-size: 1.35rem; margin: 0 0 12px; }
      p { color: #718096; font-size: 0.95rem; line-height: 1.6; margin: 0 0 24px; }
      .actions { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; }
      a { display: inline-block; padding: 10px 18px; border-radius: 10px; font-size: 0.875rem; font-weight: 600; text-decoration: none; }
      a.primary { background: #8FC9F4; color: #172B40; }
      a.secondary { border: 1px solid #E5EDF5; color: #172B40; background: #FFFFFF; }
    </style>
  </head>
  <body>
    <main>
      <h1>${safeHeading}</h1>
      <p>${safeMessage}</p>
      <div class="actions">
        <a class="primary" href="/deals">Browse Active Deals</a>
        ${productHref ? `<a class="secondary" href="${productHref}">View Product Details</a>` : ""}
      </div>
    </main>
  </body>
</html>`;
}

function readConsentGrantedFromCookieHeader(cookieHeader: string | null): boolean {
  if (!cookieHeader) {
    return false;
  }
  const entries = cookieHeader.split(";");
  for (const entry of entries) {
    const trimmed = entry.trim();
    if (trimmed.startsWith("dd_consent_v1=")) {
      return parseConsentPreferences(trimmed.slice("dd_consent_v1=".length)).analytics;
    }
  }
  return false;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ offerId: string }> },
) {
  try {
    const { offerId } = await context.params;
    const session = await getOptionalAuthContext();
    const ip = extractClientIp(request);
    const ua = extractUserAgent(request);
    const consentGranted = readConsentGrantedFromCookieHeader(
      request.headers.get("cookie"),
    );

    const resolution = await resolveAndTrackOutboundOffer({
      offerId,
      userId: session?.userId ?? null,
      referrer: request.headers.get("referer"),
      requestUrl: request.url,
      clientKey: `${ip}:${ua}`,
      consentGranted,
    });

    if (resolution.status === "REDIRECT") {
      return NextResponse.redirect(resolution.destinationUrl, {
        status: 302,
        headers: {
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow",
          "Referrer-Policy": "origin-when-cross-origin",
        },
      });
    }

    if (resolution.status === "EXPIRED") {
      return new NextResponse(
        renderUnavailableOfferHtml({
          heading: "Offer Has Expired",
          message: resolution.reason,
          productSlug: resolution.productSlug,
        }),
        {
          status: 410,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex, nofollow",
          },
        },
      );
    }

    if (resolution.status === "UNAVAILABLE") {
      return new NextResponse(
        renderUnavailableOfferHtml({
          heading: "Offer Currently Unavailable",
          message: resolution.reason,
          productSlug: resolution.productSlug,
        }),
        {
          status: 410,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex, nofollow",
          },
        },
      );
    }

    if (resolution.status === "INVALID_DESTINATION") {
      return new NextResponse(
        renderUnavailableOfferHtml({
          heading: "Redirect Blocked For Safety",
          message: resolution.reason,
        }),
        {
          status: 400,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex, nofollow",
          },
        },
      );
    }

    if (resolution.status === "SERVICE_UNCONFIGURED") {
      return new NextResponse(
        renderUnavailableOfferHtml({
          heading: "Affiliate Service Temporarily Unavailable",
          message: resolution.reason,
        }),
        {
          status: 503,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex, nofollow",
          },
        },
      );
    }

    return new NextResponse(
      renderUnavailableOfferHtml({
        heading: "Offer Not Found",
        message: resolution.reason,
      }),
      {
        status: 404,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow",
        },
      },
    );
  } catch (error) {
    logger.error("Outbound affiliate redirect failed unexpectedly", {
      message: error instanceof Error ? error.message : "unknown",
    });

    return new NextResponse(
      renderUnavailableOfferHtml({
        heading: "Temporarily Unable To Redirect",
        message:
          "Please try opening the retailer deal again or browse active drops on Dapper Drop.",
      }),
      {
        status: 503,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow",
        },
      },
    );
  }
}
