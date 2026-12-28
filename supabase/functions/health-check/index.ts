// Follow this setup guide to integrate the Deno language server with your editor:
// https://deno.land/manual/getting_started/setup_your_environment
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

/**
 * Scheduled task / Edge Function runtime foundation for Dapper Drop.
 * Future phases will schedule catalog sync and alert dispatch jobs here.
 */
Deno.serve((_req: Request) => {
  return new Response(
    JSON.stringify({
      ok: true,
      service: "dapper-drop-edge",
      status: "foundation-ready",
      timestamp: new Date().toISOString(),
    }),
    {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    },
  );
});
