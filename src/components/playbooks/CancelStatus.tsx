"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { getOrderStatus } from "../../lib/checkout/client";
import { isCheckoutConfigured } from "../../lib/checkout/config";

/**
 * Cancel-page status check. Whether "no charge was made" is answered by the
 * backend order state — never assumed from the redirect alone. A paid order
 * landing here (e.g. paid in another tab) is routed to the success page.
 */
export default function CancelStatus() {
  const params = useSearchParams();
  const [note, setNote] = useState<string | null>(null);

  const orderId = params.get("order") ?? "";
  const token = params.get("token") ?? "";

  useEffect(() => {
    if (!isCheckoutConfigured() || orderId === "" || token === "") return;
    let cancelled = false;
    void getOrderStatus(orderId, token)
      .then((order) => {
        if (cancelled || !order) return;
        if (order.status === "paid") {
          window.location.replace(
            `/playbooks/checkout/success/?order=${encodeURIComponent(orderId)}&token=${encodeURIComponent(token)}`
          );
        } else if (order.status === "pending") {
          setNote(`Order ${orderId} is still unpaid — no charge was made.`);
        } else {
          setNote(`Order ${orderId} is ${order.status} — no charge was made.`);
        }
      })
      .catch(() => {
        if (!cancelled) setNote(null);
      });
    return () => {
      cancelled = true;
    };
  }, [orderId, token]);

  return (
    <div className="playbooks-result__card">
      <h1 className="playbooks-result__title">Checkout cancelled</h1>
      <p className="playbooks-result__text">
        {note ?? "No charge was made. Your playbook will be here whenever you're ready."}
      </p>
      <Link href="/playbooks" className="playbook-card__cta">
        Back to playbooks
      </Link>
    </div>
  );
}
