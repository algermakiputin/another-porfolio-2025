/**
 * Provider-independent lead-gen layer (Brevo-ready).
 *
 * The site is a fully static export, so the browser never holds API keys.
 * Providers POST to the external backend, which owns the Brevo API key, list
 * mapping, and double-opt-in handling. Swapping providers (Brevo, ConvertKit,
 * …) means adding a class that implements LeadProvider — the form thinks in
 * leads, never in vendor payloads.
 *
 * Contract: purchasers are NEVER auto-subscribed. The checkout/success flow
 * delivers files only and must not call getLeadProvider().subscribe().
 */

export type LeadSubscribeInput = {
  email: string;
  /** Optional display name. */
  name?: string;
  /** Where the signup happened, e.g. "playbook-preview". */
  source: string;
  /** Playbook id for tagging, e.g. "playbook-online-seller". */
  productId: string;
  /** Explicit consent checkbox state; must be true. */
  consent: boolean;
};

export interface LeadProvider {
  readonly name: string;
  subscribe(input: LeadSubscribeInput): Promise<void>;
}

/**
 * Public backend base URL (public-by-design client value, like the GA id).
 * Empty until the external backend exists — the lead-gen section stays hidden
 * while unconfigured (see isLeadGenConfigured).
 */
export const LEAD_API_BASE: string = "";

export function isLeadGenConfigured(): boolean {
  return LEAD_API_BASE !== "";
}

export class LeadNotConfiguredError extends Error {
  constructor() {
    super("Email signup is not available yet. Please try again later.");
    this.name = "LeadNotConfiguredError";
  }
}

/** Brevo-via-backend provider: POSTs a vendor-neutral payload; the backend translates to Brevo. */
export class BrevoLeadProvider implements LeadProvider {
  readonly name = "brevo";

  constructor(private readonly endpoint = `${LEAD_API_BASE}/leads`) {
    // Default endpoint derives from the public backend base URL.
  }

  async subscribe(input: LeadSubscribeInput): Promise<void> {
    if (!input.consent) throw new Error("Please tick the consent checkbox first.");
    if (!this.endpoint || !isLeadGenConfigured()) throw new LeadNotConfiguredError();
    let response: Response;
    try {
      response = await fetch(this.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          email: input.email,
          ...(input.name ? { name: input.name } : {}),
          source: input.source,
          productId: input.productId,
          consent: true,
        }),
      });
    } catch {
      throw new Error("Couldn't reach the signup server. Check your connection and try again.");
    }
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      const message =
        body && typeof body === "object" && "message" in body && typeof body.message === "string"
          ? body.message
          : "Something went wrong with the signup. Please try again.";
      throw new Error(message);
    }
  }
}

export function getLeadProvider(): LeadProvider {
  return new BrevoLeadProvider();
}
