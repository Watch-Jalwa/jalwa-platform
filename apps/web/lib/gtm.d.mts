export const JALWA_GTM_SCRIPT_ID: string;
export const JALWA_GTM_CONTAINER_META: string;
export const JALWA_GTM_CONTAINER_ID: string;

export function resolveGtmContainerId(): string;
export function isGtmConfigured(): boolean;
export function gtmNoscriptSrc(): string;
export function bootGtm(): boolean;
export function pushGtmDataLayer(
  eventName: string,
  params?: Record<string, string | number | boolean | undefined>,
): void;
