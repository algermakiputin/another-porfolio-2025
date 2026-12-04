"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { recoverAccess, CheckoutError } from "../../lib/checkout/client";
import { isCheckoutConfigured } from "../../lib/checkout/config";

type Fields = { email: string };

/**
 * Email-based purchase recovery: no account required. The backend always
 * answers generically so addresses can't be enumerated; paid orders get
 * fresh signed links by email.
 */
export default function RecoveryForm({ compact = false }: { compact?: boolean }) {
  const { register, handleSubmit, formState } = useForm<Fields>();
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isCheckoutConfigured()) return null;

  const onSubmit = async (values: Fields) => {
    setSending(true);
    setError(null);
    setMessage(null);
    try {
      setMessage(await recoverAccess(values.email.trim().toLowerCase()));
    } catch (err) {
      setError(err instanceof CheckoutError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={compact ? "playbook-recovery playbook-recovery--compact" : "playbook-recovery"}>
      <h2 className="playbook-recovery__title">Lost your download links?</h2>
      <p className="playbook-recovery__text">
        Enter the email you bought with — fresh links are on the way if it has any paid orders.
      </p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="playbook-recovery__form">
        <label className="playbook-checkout__label" htmlFor="recovery-email">
          Purchase email
        </label>
        <input
          id="recovery-email"
          className="playbook-checkout__email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          {...register("email", {
            required: "Enter your purchase email.",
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
        {message && (
          <p className="playbook-recovery__done" role="status">
            {message}
          </p>
        )}
        <button type="submit" className="playbook-card__cta playbook-card__cta--ghost" disabled={sending}>
          {sending ? "Sending…" : "Re-send my links"}
        </button>
      </form>
    </div>
  );
}
