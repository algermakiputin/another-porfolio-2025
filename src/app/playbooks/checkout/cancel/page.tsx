import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import CancelStatus from "../../../../components/playbooks/CancelStatus";
import "../../../../views/playbooks/playbook.css";

const BASE_URL = "https://algermakiputin.com";

/**
 * Checkout cancel (static shell + status island). "No charge was made" is
 * confirmed against the backend order state, and a paid order landing here
 * is routed to the success page — never assumed from the redirect alone.
 */
export const metadata: Metadata = {
  title: "Checkout Cancelled",
  description: "Your checkout was cancelled. No charge was made.",
  robots: { index: false, follow: false },
  alternates: { canonical: `${BASE_URL}/playbooks/checkout/cancel/` },
};

export default function Page() {
  return (
    <div className="playbooks">
      <div className="playbooks-result">
        <Suspense
          fallback={
            <div className="playbooks-result__card">
              <h1 className="playbooks-result__title">Checkout cancelled</h1>
              <p className="playbooks-result__text">
                No worries — no charge was made. Your playbook will be here whenever you&apos;re
                ready.
              </p>
              <Link href="/playbooks" className="playbook-card__cta">
                Back to playbooks
              </Link>
            </div>
          }
        >
          <CancelStatus />
        </Suspense>
      </div>
    </div>
  );
}
