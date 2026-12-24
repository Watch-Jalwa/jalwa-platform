import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/database/admin";
import { createClient } from "@/lib/database/server";
import { requestRateKey } from "@/lib/security/request-key";
import {
  CLIENT_FUNNEL_EVENTS,
  sanitizeFunnelMetadata,
  sanitizePremiumAttribution,
} from "@/lib/premium-attribution.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > 8192) {
    return new NextResponse(null, { status: 413 });
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Invalid event" }, { status: 400 });

  const event = String(body.event ?? "");
  if (!CLIENT_FUNNEL_EVENTS.has(event)) {
    return NextResponse.json({ error: "Unsupported event" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: allowed } = await admin.rpc("consume_rate_limit", {
    p_bucket_key: requestRateKey(request, "premium-funnel", null),
    p_limit: 180,
    p_window_seconds: 3600,
  });
  if (!allowed) return new NextResponse(null, { status: 204 });

  const database = await createClient();
  const {
    data: { user },
  } = await database.auth.getUser();

  const attribution = sanitizePremiumAttribution(body.attribution);
  const metadata = sanitizeFunnelMetadata(body.metadata);
  const planCode = typeof body.planCode === "string" ? body.planCode.trim().slice(0, 80) : null;
  const properties = {
    ...metadata,
    source: typeof body.source === "string" ? body.source.trim().slice(0, 40) : "landing",
    client: typeof body.client === "string" ? body.client.trim().slice(0, 20) : "web",
    attribution,
  };

  const { error } = await admin.from("commercial_events").insert({
    user_id: user?.id ?? null,
    event_name: event,
    plan_code: planCode,
    properties,
  });
  if (error) return NextResponse.json({ error: "Event could not be saved" }, { status: 503 });
  return NextResponse.json({ accepted: true }, { status: 202 });
}
