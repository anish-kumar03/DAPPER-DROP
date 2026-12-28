"use client";

import { useId, useState, type ChangeEvent } from "react";
import { Loader2, Upload } from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import type { MediaBucketId } from "@/features/admin/schemas";
import { extractErrorMessage } from "@/features/admin/utils/formatters";

export interface UploadedMediaAsset {
  bucket: MediaBucketId;
  path: string;
  publicUrl: string;
  mimeType: string;
  byteSize: number;
}

interface AdminMediaUploaderProps {
  bucket: MediaBucketId;
  entitySlug: string;
  label: string;
  helperText?: string;
  accept?: string;
  onUploaded: (asset: UploadedMediaAsset) => void;
}

export function AdminMediaUploader({
  bucket,
  entitySlug,
  label,
  helperText,
  accept = "image/jpeg,image/png,image/webp,image/avif",
  onUploaded,
}: AdminMediaUploaderProps) {
  const inputId = useId();
  const { showToast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setIsUploading(true);
    setErrorMessage(null);

    try {
      const formData = new FormData();
      formData.set("bucket", bucket);
      formData.set("entitySlug", entitySlug.trim() || "cms-asset");
      formData.set("file", file);

      const response = await fetch("/api/admin/media/upload", {
        method: "POST",
        body: formData,
      });

      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = extractErrorMessage(payload, "Media upload failed validation.");
        setErrorMessage(message);
        return;
      }

      if (
        payload &&
        typeof payload === "object" &&
        "asset" in payload &&
        payload.asset &&
        typeof payload.asset === "object"
      ) {
        const raw = payload.asset as Record<string, unknown>;
        if (
          typeof raw.bucket === "string" &&
          typeof raw.path === "string" &&
          typeof raw.publicUrl === "string" &&
          typeof raw.mimeType === "string" &&
          typeof raw.byteSize === "number"
        ) {
          onUploaded({
            bucket: raw.bucket as MediaBucketId,
            path: raw.path,
            publicUrl: raw.publicUrl,
            mimeType: raw.mimeType,
            byteSize: raw.byteSize,
          });
          showToast({
            tone: "success",
            title: "Asset uploaded to Supabase Storage",
            description: `${bucket}/${raw.path}`,
          });
        }
      }
    } catch {
      setErrorMessage("Network error while uploading image to Storage.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-xs font-semibold text-foreground">
          {label}
        </label>
        <span className="font-mono text-[11px] text-muted-foreground">
          bucket: {bucket}
        </span>
      </div>

      <label
        htmlFor={inputId}
        className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#66B3ED] bg-[#F7FAFD] px-3 py-2.5 text-xs font-semibold text-[#172B40] transition-colors focus-within:ring-2 focus-within:ring-[#66B3ED] hover:bg-[#EAF5FF]"
      >
        {isUploading ? (
          <>
            <Loader2
              className="size-4 animate-spin text-[#2C6B9E]"
              aria-hidden="true"
            />
            <span>Validating &amp; uploading…</span>
          </>
        ) : (
          <>
            <Upload className="size-4 text-[#2C6B9E]" aria-hidden="true" />
            <span>Choose image file to upload</span>
          </>
        )}
        <input
          id={inputId}
          type="file"
          accept={accept}
          disabled={isUploading}
          onChange={handleFileChange}
          className="sr-only"
        />
      </label>

      {helperText ? (
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          {helperText}
        </p>
      ) : null}

      {errorMessage ? (
        <p role="alert" className="text-xs font-medium text-[#B92D2D]">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
