// Scheduled catalog sync and lifecycle dispatcher Edge Function for Dapper Drop.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

interface ScheduledRequestPayload {
  action?: "sync" | "lifecycle" | "notifications";
  syncType?: "INITIAL_FULL" | "SCHEDULED_DELTA";
  idempotencyKey?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }

  const cronSecret = Deno.env.get("CRON_SECRET")?.trim() ?? "";
  if (cronSecret.length < 32) {
    return new Response(
      JSON.stringify({ ok: false, error: "CRON_SECRET is not configured." }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      },
    );
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const supplied = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!supplied || !constantTimeEquals(supplied, cronSecret)) {
    return new Response(JSON.stringify({ ok: false, error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }

  const siteUrl = (
    Deno.env.get("APP_SITE_URL") ??
    Deno.env.get("NEXT_PUBLIC_SITE_URL") ??
    ""
  ).replace(/\/+$/, "");

  if (!siteUrl) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: "APP_SITE_URL or NEXT_PUBLIC_SITE_URL is required.",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      },
    );
  }

  let body: ScheduledRequestPayload = {};
  try {
    const text = await req.text();
    if (text.trim().length > 0) {
      body = JSON.parse(text) as ScheduledRequestPayload;
    }
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "Invalid JSON payload" }), {
      status: 400,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }

  const action =
    body.action === "lifecycle" || body.action === "notifications"
      ? body.action
      : "sync";
  const targetUrl = `${siteUrl}/api/cron/${action}`;
  const slotKey =
    body.idempotencyKey ??
    `edge:${action}:${new Date().toISOString().slice(0, 16)}`;

  const upstream = await fetch(targetUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cronSecret}`,
      "Content-Type": "application/json",
      "x-trigger-source": "EDGE_FUNCTION",
      "x-idempotency-key": slotKey,
    },
    body: JSON.stringify({
      ...(action === "sync"
        ? { syncType: body.syncType ?? "SCHEDULED_DELTA" }
        : {}),
      idempotencyKey: slotKey,
    }),
  });

  const responseText = await upstream.text();
  return new Response(responseText, {
    status: upstream.status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
});
