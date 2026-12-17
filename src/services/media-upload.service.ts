import "server-only";

import { randomUUID } from "node:crypto";
import type { MediaBucketId } from "@/features/admin/schemas";
import type { AppSupabaseClient } from "@/repositories/repository-utils";
import { ExternalProviderError, ValidationError } from "@/utils/errors";

export interface BucketUploadPolicy {
  maxBytes: number;
  allowedMimeTypes: readonly string[];
}

export const BUCKET_UPLOAD_POLICIES: Record<MediaBucketId, BucketUploadPolicy> = {
  "product-uploads": {
    maxBytes: 5 * 1024 * 1024,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
  },
  "brand-assets": {
    maxBytes: 2 * 1024 * 1024,
    allowedMimeTypes: ["image/svg+xml", "image/png", "image/webp"],
  },
  "promotional-banners": {
    maxBytes: 5 * 1024 * 1024,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  },
  "editorial-media": {
    maxBytes: 5 * 1024 * 1024,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  },
  "category-artwork": {
    maxBytes: 5 * 1024 * 1024,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
  },
};

const MIME_TO_EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/svg+xml": "svg",
};

const FORBIDDEN_SVG_PATTERN =
  /(<script\b|<foreignObject\b|<iframe\b|<object\b|<embed\b|on[a-z]+\s*=|javascript:|vbscript:|data:text\/html)/i;

/**
 * Inspects file magic bytes or safe SVG markup to verify the uploaded payload
 * genuinely matches the declared MIME type (preventing polyglot/HTML uploads).
 */
export function validateImageUploadBuffer(params: {
  bucket: MediaBucketId;
  mimeType: string;
  bytes: Uint8Array;
}): void {
  const policy = BUCKET_UPLOAD_POLICIES[params.bucket];
  const normalizedMime = params.mimeType.trim().toLowerCase();

  if (!policy.allowedMimeTypes.includes(normalizedMime)) {
    throw new ValidationError(
      `MIME type "${normalizedMime}" is not permitted for bucket "${params.bucket}".`,
    );
  }

  if (params.bytes.byteLength === 0) {
    throw new ValidationError("Uploaded file cannot be empty.");
  }

  if (params.bytes.byteLength > policy.maxBytes) {
    const limitMb = Math.round(policy.maxBytes / (1024 * 1024));
    throw new ValidationError(
      `File exceeds maximum allowed size of ${limitMb} MB for bucket "${params.bucket}".`,
    );
  }

  const b = params.bytes;

  if (normalizedMime === "image/png") {
    const isPng =
      b.byteLength >= 8 &&
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47 &&
      b[4] === 0x0d &&
      b[5] === 0x0a &&
      b[6] === 0x1a &&
      b[7] === 0x0a;
    if (!isPng) {
      throw new ValidationError("File header does not match a valid PNG image.");
    }
    return;
  }

  if (normalizedMime === "image/jpeg") {
    const isJpeg = b.byteLength >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    if (!isJpeg) {
      throw new ValidationError("File header does not match a valid JPEG image.");
    }
    return;
  }

  if (normalizedMime === "image/webp") {
    const isWebp =
      b.byteLength >= 12 &&
      b[0] === 0x52 &&
      b[1] === 0x49 &&
      b[2] === 0x46 &&
      b[3] === 0x46 &&
      b[8] === 0x57 &&
      b[9] === 0x45 &&
      b[10] === 0x42 &&
      b[11] === 0x50;
    if (!isWebp) {
      throw new ValidationError("File header does not match a valid WebP image.");
    }
    return;
  }

  if (normalizedMime === "image/avif") {
    const headerStr = Buffer.from(b.subarray(4, Math.min(b.byteLength, 24))).toString(
      "ascii",
    );
    const isAvif =
      headerStr.includes("ftypavif") ||
      headerStr.includes("ftypavis") ||
      headerStr.includes("ftypmif1");
    if (!isAvif) {
      throw new ValidationError("File header does not match a valid AVIF image.");
    }
    return;
  }

  if (normalizedMime === "image/svg+xml") {
    const svgText = Buffer.from(b).toString("utf8").trim();
    if (!svgText.toLowerCase().includes("<svg")) {
      throw new ValidationError("Uploaded SVG file does not contain an <svg> root.");
    }
    if (FORBIDDEN_SVG_PATTERN.test(svgText)) {
      throw new ValidationError(
        "SVG contains disallowed scripts, event handlers, or active content.",
      );
    }
    return;
  }
}

/**
 * Generates an immutable, path-traversal-proof Storage path for uploaded media.
 */
export function buildSafeStorageObjectPath(params: {
  entitySlug: string;
  mimeType: string;
}): string {
  const safeSlug =
    params.entitySlug
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) || "asset";

  const ext = MIME_TO_EXTENSION[params.mimeType.trim().toLowerCase()];
  if (!ext) {
    throw new ValidationError("Unsupported file extension for MIME type.");
  }

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = randomUUID().replace(/-/g, "").slice(0, 10);
  return `${safeSlug}/${stamp}-${suffix}.${ext}`;
}

export async function uploadValidatedAdminImage(params: {
  client: AppSupabaseClient;
  bucket: MediaBucketId;
  entitySlug: string;
  mimeType: string;
  bytes: Uint8Array;
}): Promise<{
  bucket: MediaBucketId;
  path: string;
  publicUrl: string;
  mimeType: string;
  byteSize: number;
}> {
  validateImageUploadBuffer({
    bucket: params.bucket,
    mimeType: params.mimeType,
    bytes: params.bytes,
  });

  const objectPath = buildSafeStorageObjectPath({
    entitySlug: params.entitySlug,
    mimeType: params.mimeType,
  });

  const { error } = await params.client.storage
    .from(params.bucket)
    .upload(objectPath, params.bytes, {
      contentType: params.mimeType,
      cacheControl: "31536000",
      upsert: false,
    });

  if (error) {
    throw new ExternalProviderError("supabase-storage", error.message, error);
  }

  const { data: urlData } = params.client.storage
    .from(params.bucket)
    .getPublicUrl(objectPath);

  return {
    bucket: params.bucket,
    path: objectPath,
    publicUrl: urlData.publicUrl,
    mimeType: params.mimeType,
    byteSize: params.bytes.byteLength,
  };
}
