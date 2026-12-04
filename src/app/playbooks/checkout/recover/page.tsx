import type { Metadata } from "next";
import Link from "next/link";
import RecoveryForm from "../../../../components/playbooks/RecoveryForm";
import "../../../../views/playbooks/playbook.css";

const BASE_URL = "https://algermakiputin.com";

/**
 * Email-based purchase recovery: no account required. Buyers re-request
 * fresh signed download links with their purchase email; the backend
 * answers generically so addresses can't be enumerated.
 */
export const metadata: Metadata = {
  title: "Re-send Download Links",
  description: "Lost your playbook download email? Re-request your links with your purchase email.",
  robots: { index: false, follow: false },
  alternates: { canonical: `${BASE_URL}/playbooks/checkout/recover/` },
};

export default function Page() {
  return (
    <div className="playbooks">
      <div className="playbooks-result">
        <div className="playbooks-result__card">
          <h1 className="playbooks-result__title">Your download links</h1>
          <RecoveryForm />
          <p className="playbooks-result__text">
            <Link href="/playbooks">Back to playbooks</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
