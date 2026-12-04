"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  createCheckoutSession,
  CheckoutError,
  CheckoutNotConfiguredError,
  type CheckoutSession,
} from "../../lib/checkout/client";
import { isCheckoutConfigured } from "../../lib/checkout/config";
import { trackBeginCheckout, trackCtaClicked } from "../../lib/playbook-analytics";

type Props = {
  productId: string;
  slug: string;
  priceLabel: string;
  priceValue: number;
  currency: string;
  ctaLabel: string;
};

type Fields = { email: string };

/**
 * Purchase form: email -> backend session -> provider hosted payment page
 * (GCash / Maya / cards — card data never touches our servers). While the
 * backend is undeployed the form degrades to an honest notice; it never
 * renders a fake checkout or a simulated payment.
 *
 * PayMongo Payment Links do NOT redirect back to the site, so for those the
 * form ends in a "ready to pay" step: a PayMongo button plus an explicit
 * email-delivery explainer. Redirect providers navigate straight away.
 */
export default function CheckoutForm({ productId, slug, priceLabel, priceValue, currency, ctaLabel }: Props) {
  const { register, handleSubmit, formState } = useForm<Fields>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState<{ session: CheckoutSession; email: string } | null>(null);

  if (!isCheckoutConfigured()) {
    return (
      <div className="playbook-checkout">
        <p className="playbook-checkout__price">{priceLabel}</p>
        <p className="playbook-hero__microcopy">
          Secure checkout is opening soon — the playbook launches with GCash, Maya, and card payments.
        </p>
      </div>
    );
  }

  if (ready) {
    return (
      <div className="playbook-checkout">
        <p className="playbook-checkout__price">{priceLabel}</p>
        <p className="playbook-hero__microcopy">
          Your payment link is ready — complete your payment on PayMongo.
        </p>
        <a href={ready.session.checkoutUrl} className="playbook-card__cta playbook-checkout__btn">
          {ctaLabel}
        </a>
        <p className="playbook-hero__microcopy">
          PayMongo doesn&apos;t send you back here after payment. Your download links will be emailed
          to <strong>{ready.email}</strong> as soon as it clears — no account needed. Lost the
          email? <a href="/playbooks/checkout/recover/">Re-request your links anytime</a>.
        </p>
      </div>
    );
  }

  const onSubmit = async (values: Fields) => {
    setSubmitting(true);
    setError(null);
    trackCtaClicked(productId, `pricing-buy-${slug}`, priceValue, currency);
    try {
      const email = values.email.trim().toLowerCase();
      const session = await createCheckoutSession(productId, email);
      trackBeginCheckout(productId, priceValue, currency);
      if (session.returnsToSite === false) {
        setReady({ session, email });
        setSubmitting(false);
        return;
      }
      window.location.href = session.checkoutUrl;
    } catch (err) {
      if (err instanceof CheckoutNotConfiguredError) setError(err.message);
      else if (err instanceof CheckoutError) setError(err.message);
      else setError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <form className="playbook-checkout" onSubmit={handleSubmit(onSubmit)} noValidate>
      <p className="playbook-checkout__price">{priceLabel}</p>
      <label className="playbook-checkout__label" htmlFor={`checkout-email-${slug}`}>
        Email for your download links
      </label>
      <input
        id={`checkout-email-${slug}`}
        className="playbook-checkout__email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        aria-invalid={formState.errors.email ? "true" : undefined}
        {...register("email", {
          required: "Enter the email for your download links.",
          pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, message: "That email doesn't look right." },
        })}
      />
      {formState.errors.email && (
        <p className="playbook-checkout__error" role="alert">
          {formState.errors.email.message}
        </p>
      )}
      {error && (
        <p className="playbook-checkout__error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="playbook-card__cta playbook-checkout__btn" disabled={submitting}>
        {submitting ? "Opening secure checkout…" : ctaLabel}
      </button>
      <p className="playbook-hero__microcopy">
        Secure hosted checkout · GCash, Maya, cards · No account needed
      </p>
    </form>
  );
}
