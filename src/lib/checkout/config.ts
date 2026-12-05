/**
 * Public checkout configuration (public-by-design client values only).
 *
 * CHECKOUT_API_BASE is the backend's public base URL (e.g.
 * "https://pay.algermakiputin.com"). It is the ONLY backend value the
 * browser ever learns — no secrets, API keys, or webhook tokens here.
 * Empty until the backend is deployed; checkout UI degrades to an honest
 * "coming soon" notice while unconfigured (never a fake checkout).
 */

export const CHECKOUT_API_BASE: string = "https://pay.algermakiputin.com";

export function isCheckoutConfigured(): boolean {
  return CHECKOUT_API_BASE !== "";
}
