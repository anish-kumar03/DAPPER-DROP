import { noStoreJson, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import {
  adminRepository,
  marketplaceRepository,
  productRepository,
} from "@/repositories";

export async function GET() {
  try {
    await requireAdminApiContext();
    const supabase = await createSupabaseServerClient();

    const [metrics, recentProducts, syncLogs, marketplaces] = await Promise.all([
      adminRepository.getAdminDashboardMetrics(supabase),
      productRepository.listAdminProducts(supabase, { page: 1, limit: 8 }),
      adminRepository.listRecentSyncLogs(supabase, 10),
      marketplaceRepository.listActiveMarketplaces(supabase),
    ]);

    return noStoreJson({
      ok: true,
      metrics,
      recentProducts: recentProducts.items,
      syncLogs,
      marketplaces,
    });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
