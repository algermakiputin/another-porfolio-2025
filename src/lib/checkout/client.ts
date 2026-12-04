/**
 * Typed client for the external checkout backend (see server/ + docs).
 *
 * The browser only: creates sessions (productId + email — never a price),
 * polls order status with the order token, and posts recovery requests.
 * Purchase state ALWAYS comes from GET /v1/orders/:id; a redirect to the
 * success page alone proves nothing and grants nothing.
 */

import { CHECKOUT_API_BASE, isCheckoutConfigured } from "./config";

export type OrderStatus = "pending" | "paid" | "failed" | "expired";

export type DownloadLink = {
  label: string;
  format: string;
  url: string;
  expiresAt: string;
};

export type CheckoutSession = {
  orderId: string;
  token: string;
  checkoutUrl: string;
  amount: number;
  currency: string;
  testMode: boolean;
  provider: string;
  /**
   * False for PayMongo Payment Links: the buyer pays on PayMongo and is NOT
   * redirected back, so the UI must explain email delivery instead of
   * expecting a success-page visit.
   */
  returnsToSite: boolean;
};

export type OrderState = {
  orderId: string;
  productId: string;
  productTitle?: string;
  status: OrderStatus;
  amount: number;
  currency: string;
  testMode: boolean;
  downloads?: DownloadLink[];
};

export class CheckoutNotConfiguredError extends Error {
  constructor() {
    super("Checkout isn't available yet. Please check back soon.");
    this.name = "CheckoutNotConfiguredError";
  }
}

export class CheckoutError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "CheckoutError";
    this.status = status;
  }
}

function endpoint(path: string): string {
  if (!isCheckoutConfigured()) throw new CheckoutNotConfiguredError();
  return `${CHECKOUT_API_BASE.replace(/\/$/, "")}${path}`;
}

async function parseError(response: Response, fallback: string): Promise<never> {
  const body = (await response.json().catch(() => null)) as { message?: unknown; error?: unknown } | null;
  const message =
    body && typeof body === "object"
      ? [body.message, body.error].find((v): v is string => typeof v === "string")
      : undefined;
  throw new CheckoutError(message ?? fallback, response.status);
}

/** Create a hosted-checkout session; resolves to the provider redirect URL. */
export async function createCheckoutSession(
  productId: string,
  email: string
): Promise<CheckoutSession> {
  const url = endpoint("/v1/checkout/sessions");
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ productId, email }),
    });
  } catch {
    throw new CheckoutError("Couldn't reach the checkout server. Check your connection and try again.", 0);
  }
  if (!response.ok) await parseError(response, "Checkout failed. Please try again.");
  return (await response.json()) as CheckoutSession;
}

/**
 * Verify an order against the backend. Returns null when the order/token
 * pair is unknown. Callers must treat null as "no access" — never fall
 * back to localStorage, URL params alone, or any client-side grant.
 */
export async function getOrderStatus(orderId: string, token: string): Promise<OrderState | null> {
  const url = endpoint(`/v1/orders/${encodeURIComponent(orderId)}?token=${encodeURIComponent(token)}`);
  let response: Response;
  try {
    response = await fetch(url, { headers: { Accept: "application/json" } });
  } catch {
    throw new CheckoutError("Couldn't reach the order server. Check your connection and try again.", 0);
  }
  if (response.status === 404) return null;
  if (!response.ok) await parseError(response, "Couldn't check your order. Please try again.");
  return (await response.json()) as OrderState;
}

/** Request fresh download links by email (always a generic response). */
export async function recoverAccess(email: string): Promise<string> {
  const url = endpoint("/v1/recover");
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email }),
    });
  } catch {
    throw new CheckoutError("Couldn't reach the server. Check your connection and try again.", 0);
  }
  if (!response.ok) await parseError(response, "Recovery failed. Please try again.");
  const body = (await response.json()) as { message?: string };
  return body.message ?? "If that email has any paid orders, fresh download links are on the way.";
}
