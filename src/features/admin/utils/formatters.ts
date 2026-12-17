import { calculateDealMetrics } from "@/features/deals/utils/discount";

export function slugifyValue(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]+/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export function formatAdminTimestamp(iso: string | null | undefined): string {
  if (!iso) {
    return "Not recorded";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "Invalid timestamp";
  }
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) {
    return "";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const tzOffsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - tzOffsetMs).toISOString().slice(0, 16);
}

export function fromDatetimeLocalValue(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!trimmed) {
    return null;
  }
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toISOString();
}

export function formatInrAmount(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return "—";
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function previewOfferDiscountPercent(
  mrpInput: string,
  sellingInput: string,
): number | null {
  const selling = Number(sellingInput);
  const mrp = Number(mrpInput);
  if (!Number.isFinite(selling) || selling <= 0) {
    return null;
  }
  if (!Number.isFinite(mrp) || mrp <= selling) {
    return 0;
  }
  const metrics = calculateDealMetrics(
    Math.round(mrp * 100),
    Math.round(selling * 100),
  );
  return metrics.discountPercent;
}

export function resolveStoragePublicUrl(
  supabaseUrl: string | undefined,
  bucket: string | null | undefined,
  storagePath: string | null | undefined,
): string | null {
  if (!supabaseUrl || !bucket || !storagePath) {
    return null;
  }
  const cleanBase = supabaseUrl.replace(/\/+$/, "");
  const cleanPath = storagePath.replace(/^\/+/, "");
  return `${cleanBase}/storage/v1/object/public/${bucket}/${cleanPath}`;
}

export function extractErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object" && "message" in payload) {
    const msg = payload.message;
    if (typeof msg === "string" && msg.trim().length > 0) {
      return msg;
    }
  }
  return fallback;
}

export interface ParsedSectionConfig {
  heroBannerSlug: string;
  pinnedProductIds: string[];
  spotlightBrandIds: string[];
  pinnedCollectionSlugs: string[];
}

function readStringArrayField(record: Record<string, unknown>, key: string): string[] {
  const val = record[key];
  if (!Array.isArray(val)) {
    return [];
  }
  return val.filter(
    (item): item is string => typeof item === "string" && item.trim().length > 0,
  );
}

export function parseHomepageSectionConfig(config: unknown): ParsedSectionConfig {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return {
      heroBannerSlug: "",
      pinnedProductIds: [],
      spotlightBrandIds: [],
      pinnedCollectionSlugs: [],
    };
  }
  const rec = config as Record<string, unknown>;
  return {
    heroBannerSlug:
      typeof rec.heroBannerSlug === "string" ? rec.heroBannerSlug.trim() : "",
    pinnedProductIds: readStringArrayField(rec, "pinnedProductIds"),
    spotlightBrandIds: readStringArrayField(rec, "spotlightBrandIds"),
    pinnedCollectionSlugs: readStringArrayField(rec, "pinnedCollectionSlugs"),
  };
}
