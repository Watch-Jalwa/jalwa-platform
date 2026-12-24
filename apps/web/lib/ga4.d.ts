export const JALWA_GA4_SCRIPT_ID: string;
export const JALWA_GA_MEASUREMENT_META: string;
export const JALWA_GA_MEASUREMENT_ID: string;

export function resolveGaMeasurementId(): string;
export function isGa4Configured(): boolean;
export function bootGa4(): boolean;
export function trackGa4PageView(options?: {
  pagePath?: string;
  pageTitle?: string;
  pageLocation?: string;
  params?: Record<string, string | number | boolean | undefined>;
}): void;
export function logGa4Event(
  eventName: string,
  params?: Record<string, string | number | boolean | undefined>,
): void;
