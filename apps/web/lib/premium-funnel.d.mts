export function postPremiumFunnelEvent(input: {
  event: "landing_view" | "paywall_viewed" | "plan_selected" | "add_to_cart";
  campaign?: Record<string, unknown>;
  landing?: string;
  landingPath?: string;
  planCode?: string;
  metadata?: Record<string, string | number | boolean>;
}): Promise<void>;
