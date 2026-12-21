import type { DealAlertNotificationType } from "@/features/alerts/schemas";
import type { CurrencyCode } from "@/types/domain";
import { formatDiscountLabel, formatMinorUnits } from "@/utils/format";

export interface NotificationTemplateContext {
  readonly type: DealAlertNotificationType;
  readonly productTitle: string;
  readonly productSlug: string;
  readonly brandName: string;
  readonly marketplaceName: string;
  readonly offerId?: string | null;
  readonly previousPriceMinor?: number | null;
  readonly currentPriceMinor: number;
  readonly mrpMinor?: number | null;
  readonly discountPercent: number;
  readonly currency: CurrencyCode;
  readonly verifiedAtIso: string;
  readonly offerExpiryIso?: string | null;
  readonly siteUrl: string;
  readonly unsubscribeUrl: string;
}

export interface RenderedNotificationTemplate {
  readonly subject: string;
  readonly inAppTitle: string;
  readonly inAppBody: string;
  readonly textBody: string;
  readonly htmlBody: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildActionUrl(ctx: NotificationTemplateContext): string {
  const base = ctx.siteUrl.replace(/\/+$/, "");
  if (ctx.offerId) {
    return `${base}/go/${encodeURIComponent(ctx.offerId)}`;
  }
  return `${base}/product/${encodeURIComponent(ctx.productSlug)}`;
}

export function renderDealNotificationTemplate(
  ctx: NotificationTemplateContext,
): RenderedNotificationTemplate {
  const currentPriceLabel = formatMinorUnits(ctx.currentPriceMinor, ctx.currency);
  const previousPriceLabel =
    ctx.previousPriceMinor && ctx.previousPriceMinor > 0
      ? formatMinorUnits(ctx.previousPriceMinor, ctx.currency)
      : null;
  const discountBadge =
    ctx.discountPercent > 0 ? ` (${formatDiscountLabel(ctx.discountPercent)})` : "";
  const verifiedDisplay = new Date(ctx.verifiedAtIso).toUTCString();
  const actionUrl = buildActionUrl(ctx);
  const detailUrl = `${ctx.siteUrl.replace(/\/+$/, "")}/product/${encodeURIComponent(ctx.productSlug)}`;

  let headline = "";
  let inAppTitle = "";
  let summarySentence = "";

  switch (ctx.type) {
    case "PRICE_DROP_ALERT":
      headline = `Price Drop: ${ctx.productTitle} is now ${currentPriceLabel}${discountBadge}`;
      inAppTitle = `Price dropped to ${currentPriceLabel}: ${ctx.productTitle}`;
      summarySentence = previousPriceLabel
        ? `Verified price dropped from ${previousPriceLabel} to ${currentPriceLabel}${discountBadge} on ${ctx.marketplaceName}.`
        : `Verified markdown to ${currentPriceLabel}${discountBadge} on ${ctx.marketplaceName}.`;
      break;
    case "BACK_IN_STOCK":
      headline = `Back in Stock: ${ctx.productTitle} (${currentPriceLabel})`;
      inAppTitle = `Back in Stock: ${ctx.productTitle}`;
      summarySentence = `Confirmed in stock at ${currentPriceLabel} via ${ctx.marketplaceName}.`;
      break;
    case "NEW_DEAL_ALERT":
      headline = `New Verified Deal: ${ctx.brandName} ${ctx.productTitle}${discountBadge}`;
      inAppTitle = `New Deal (${currentPriceLabel}): ${ctx.productTitle}`;
      summarySentence = `Newly verified ${ctx.brandName} listing available at ${currentPriceLabel}${discountBadge} on ${ctx.marketplaceName}.`;
      break;
    case "SAVED_PRODUCT_UPDATE":
      headline = `Saved Item Update: ${ctx.productTitle} (${currentPriceLabel})`;
      inAppTitle = `Saved Deal Update: ${ctx.productTitle}`;
      summarySentence = `Verified offer details updated to ${currentPriceLabel} on ${ctx.marketplaceName}.`;
      break;
    case "DEAL_EXPIRY_REMINDER":
      headline = `Expiring Soon: ${ctx.productTitle} at ${currentPriceLabel}`;
      inAppTitle = `Expiring Deal Reminder: ${ctx.productTitle}`;
      summarySentence = ctx.offerExpiryIso
        ? `This verified ${ctx.marketplaceName} offer at ${currentPriceLabel}${discountBadge} is scheduled to expire on ${new Date(ctx.offerExpiryIso).toUTCString()}.`
        : `This verified ${ctx.marketplaceName} offer at ${currentPriceLabel}${discountBadge} is ending soon.`;
      break;
  }

  const textBody = [
    headline,
    "",
    summarySentence,
    `Verified timestamp: ${verifiedDisplay}`,
    `Visit offer: ${actionUrl}`,
    `Product overview: ${detailUrl}`,
    "",
    "Disclosure: Clicking partner offer links redirects you to the external retailer storefront.",
    `Manage or unsubscribe from alerts: ${ctx.unsubscribeUrl}`,
  ].join("\n");

  const htmlBody = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#F7FAFD;font-family:Inter,system-ui,-apple-system,sans-serif;color:#172B40;">
    <table role="presentation" style="max-width:560px;width:100%;margin:0 auto;background:#FFFFFF;border:1px solid #E5EDF5;border-radius:16px;padding:28px;">
      <tr>
        <td>
          <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#2C6B9E;">
            Dapper Drop • Verified Alert
          </p>
          <h1 style="margin:0 0 12px;font-size:20px;line-height:1.35;color:#172B40;">
            ${escapeHtml(headline)}
          </h1>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#4E6075;">
            ${escapeHtml(summarySentence)}
          </p>
          <p style="margin:0 0 20px;font-size:12px;color:#718096;">
            Verified at ${escapeHtml(verifiedDisplay)} • Source: ${escapeHtml(ctx.marketplaceName)}
          </p>
          <p style="margin:0 0 20px;">
            <a href="${escapeHtml(actionUrl)}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#8FC9F4;color:#172B40;font-size:13px;font-weight:700;text-decoration:none;">
              View Offer on ${escapeHtml(ctx.marketplaceName)}
            </a>
            <a href="${escapeHtml(detailUrl)}" style="display:inline-block;margin-left:8px;padding:10px 16px;border-radius:10px;border:1px solid #E5EDF5;background:#FFFFFF;color:#172B40;font-size:13px;font-weight:600;text-decoration:none;">
              Price History & Specs
            </a>
          </p>
          <hr style="border:none;border-top:1px solid #E5EDF5;margin:20px 0;" />
          <p style="margin:0;font-size:11px;line-height:1.5;color:#718096;">
            Dapper Drop is a deal discovery platform and redirects you to partner storefronts to complete purchases.
            <a href="${escapeHtml(ctx.unsubscribeUrl)}" style="color:#2C6B9E;text-decoration:underline;">Unsubscribe or update preferences</a>.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return {
    subject: headline.slice(0, 180),
    inAppTitle: inAppTitle.slice(0, 200),
    inAppBody: summarySentence,
    textBody,
    htmlBody,
  };
}
