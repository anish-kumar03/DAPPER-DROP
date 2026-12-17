import { z } from "zod";
import { ALLOWED_MEDIA_BUCKETS } from "@/features/admin/schemas";
import { noStoreJson, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { parseWithSchema } from "@/lib/validation/parse";
import { adminRepository } from "@/repositories";
import { uploadValidatedAdminImage } from "@/services/media-upload.service";
import { ValidationError } from "@/utils/errors";

const mediaUploadMetaSchema = z.object({
  bucket: z.enum(ALLOWED_MEDIA_BUCKETS),
  entitySlug: z.string().trim().min(1).max(80).default("cms-asset"),
});

export async function POST(request: Request) {
  try {
    const session = await requireAdminApiContext();
    const formData = await request.formData();

    const fileEntry = formData.get("file");
    if (!(fileEntry instanceof File)) {
      throw new ValidationError("An image file is required under field 'file'.");
    }

    const meta = parseWithSchema(
      mediaUploadMetaSchema,
      {
        bucket: formData.get("bucket"),
        entitySlug: formData.get("entitySlug") ?? "cms-asset",
      },
      "Invalid media upload bucket or asset slug.",
    );

    const buffer = await fileEntry.arrayBuffer();
    const supabase = await createSupabaseServerClient();

    const uploaded = await uploadValidatedAdminImage({
      client: supabase,
      bucket: meta.bucket,
      entitySlug: meta.entitySlug,
      mimeType: fileEntry.type,
      bytes: new Uint8Array(buffer),
    });

    await adminRepository.recordAdminAuditLog(supabase, {
      actorUserId: session.userId,
      action: "MEDIA_UPLOADED",
      entityType: "storage_objects",
      entityId: `${uploaded.bucket}/${uploaded.path}`,
      status: "SUCCEEDED",
      payload: {
        bucket: uploaded.bucket,
        path: uploaded.path,
        mimeType: uploaded.mimeType,
        byteSize: uploaded.byteSize,
      },
    });

    return noStoreJson({ ok: true, asset: uploaded }, 201);
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
