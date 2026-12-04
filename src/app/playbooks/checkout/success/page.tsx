import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import OrderStatus from "../../../../components/playbooks/OrderStatus";
import "../../../../views/playbooks/playbook.css";

const BASE_URL = "https://algermakiputin.com";

/**
 * Checkout success (static shell + verified client island). Download links
 * render ONLY after OrderStatus confirms status == "paid" with the backend
 * order token — this URL alone (redirect, refresh, shared link) grants
 * nothing. Purchasers are never auto-subscribed to any marketing list here.
 */
export const metadata: Metadata = {
  title: "Order Confirmed",
  description: "Your playbook order is confirmed. Download links are on the way.",
  robots: { index: false, follow: false },
  alternates: { canonical: `${BASE_URL}/playbooks/checkout/success/` },
};

export default function Page() {
  return (
    <div className="playbooks">
      <div className="playbooks-result">
        <Suspense
          fallback={
            <div className="playbooks-result__card" role="status">
              <h1 className="playbooks-result__title">Confirming your payment…</h1>
              <p className="playbooks-result__text">One moment while we check your order.</p>
              <Link href="/playbooks" className="playbook-card__cta">
                Back to playbooks
              </Link>
            </div>
          }
        >
          <OrderStatus />
        </Suspense>
      </div>
    </div>
  );
}
