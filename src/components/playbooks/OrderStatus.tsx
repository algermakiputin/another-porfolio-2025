"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { getOrderStatus, CheckoutError, type OrderState } from "../../lib/checkout/client";
import { isCheckoutConfigured } from "../../lib/checkout/config";
import { trackDownloaded, trackPurchase } from "../../lib/playbook-analytics";
import RecoveryForm from "./RecoveryForm";

type Phase =
  | { name: "no-order" }
  | { name: "verifying" }
  | { name: "paid"; order: OrderState }
  | { name: "pending"; order: OrderState }
  | { name: "failed"; order: OrderState }
  | { name: "unknown" }
  | { name: "error"; message: string };

/**
 * Success-page verifier. Purchase state comes ONLY from GET /v1/orders/:id
 * with the order token — landing on this URL (provider redirect, refresh,
 * or a shared link) proves nothing and renders no download links until the
 * backend answers status == "paid". trackPurchase fires only on that
 * verified transition, deduped per transaction id.
 */
export default function OrderStatus() {
  const params = useSearchParams();
  const [phase, setPhase] = useState<Phase>({ name: "verifying" });
  const purchaseFired = useRef<string | null>(null);

  const orderId = params.get("order") ?? "";
  const token = params.get("token") ?? "";

  useEffect(() => {
    if (!isCheckoutConfigured()) {
      setPhase({ name: "error", message: "Order verification isn't available yet." });
      return;
    }
    if (orderId === "" || token === "") {
      setPhase({ name: "no-order" });
      return;
    }
    let cancelled = false;
    let attempts = 0;
    const poll = async () => {
      attempts += 1;
      try {
        const order = await getOrderStatus(orderId, token);
        if (cancelled) return;
        if (!order) {
          setPhase({ name: "unknown" });
          return;
        }
        if (order.status === "paid") {
          if (purchaseFired.current !== order.orderId) {
            purchaseFired.current = order.orderId;
            trackPurchase(order.orderId, order.productId, order.amount / 100, order.currency);
          }
          setPhase({ name: "paid", order });
          return;
        }
        if (order.status === "failed" || order.status === "expired") {
          setPhase({ name: "failed", order });
          return;
        }
        // Still pending: the webhook may be seconds behind the redirect.
        if (attempts < 6) {
          window.setTimeout(() => void poll(), 3000);
        } else {
          setPhase({ name: "pending", order });
        }
      } catch (err) {
        if (cancelled) return;
        setPhase({
          name: "error",
          message: err instanceof CheckoutError ? err.message : "Couldn't verify your order.",
        });
      }
    };
    setPhase({ name: "verifying" });
    void poll();
    return () => {
      cancelled = true;
    };
  }, [orderId, token]);

  if (phase.name === "verifying") {
    return (
      <div className="playbooks-result__card" role="status" aria-live="polite">
        <h1 className="playbooks-result__title">Confirming your payment…</h1>
        <p className="playbooks-result__text">
          Checking with our payment provider — this usually takes a few seconds. Don&apos;t close this tab.
        </p>
      </div>
    );
  }

  if (phase.name === "paid") {
    const { order } = phase;
    return (
      <>
        <div className="playbooks-result__card">
          {order.testMode && (
            <p className="playbook-testmode" role="note">
              TEST MODE — sandbox order, no real payment was processed.
            </p>
          )}
          <h1 className="playbooks-result__title">Payment confirmed</h1>
          <p className="playbooks-result__text">
            Thank you — order <strong>{order.orderId}</strong> is paid. Your download links are below
            and on the way to your email.
          </p>
          <ul className="playbook-downloads">
            {(order.downloads ?? []).map((d) => (
              <li key={d.url}>
                <a
                  href={d.url}
                  className="playbook-card__cta playbook-card__cta--ghost"
                  onClick={() => trackDownloaded(order.productId, "full", d.label)}
                >
                  Download: {d.label}
                </a>
              </li>
            ))}
          </ul>
          <p className="playbooks-result__text">
            Links expire in 72 hours. Keep your confirmation email — you can re-request links anytime.
          </p>
          <Link href="/playbooks" className="playbook-card__cta">
            Back to playbooks
          </Link>
        </div>
        <RecoveryForm compact />
      </>
    );
  }

  if (phase.name === "pending") {
    return (
      <div className="playbooks-result__card">
        <h1 className="playbooks-result__title">Payment still processing</h1>
        <p className="playbooks-result__text">
          Order <strong>{phase.order.orderId}</strong> hasn&apos;t confirmed yet — e-wallet payments
          sometimes take a minute. Your download links will arrive by email as soon as it clears; no
          need to pay again.
        </p>
        <RecoveryForm compact />
      </div>
    );
  }

  if (phase.name === "failed") {
    return (
      <div className="playbooks-result__card">
        <h1 className="playbooks-result__title">Payment didn&apos;t go through</h1>
        <p className="playbooks-result__text">
          Order <strong>{phase.order.orderId}</strong> wasn&apos;t charged. You can try again — your
          email is already on the checkout form.
        </p>
        <Link href="/playbooks" className="playbook-card__cta">
          Try again
        </Link>
      </div>
    );
  }

  if (phase.name === "no-order" || phase.name === "unknown") {
    return (
      <>
        <div className="playbooks-result__card">
          <h1 className="playbooks-result__title">
            {phase.name === "no-order" ? "No order to confirm" : "Order not found"}
          </h1>
          <p className="playbooks-result__text">
            This page only confirms purchases through a checkout link. If you paid and lost your
            email, re-request your download links below.
          </p>
          <Link href="/playbooks" className="playbook-card__cta">
            Back to playbooks
          </Link>
        </div>
        <RecoveryForm compact />
      </>
    );
  }

  return (
    <div className="playbooks-result__card" role="alert">
      <h1 className="playbooks-result__title">Couldn&apos;t confirm your order</h1>
      <p className="playbooks-result__text">{phase.message}</p>
      <Link href="/playbooks" className="playbook-card__cta">
        Back to playbooks
      </Link>
    </div>
  );
}
