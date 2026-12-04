import type { Metadata } from "next";
import "../../views/playbooks/playbook.css";

const BASE_URL = "https://algermakiputin.com";

export const metadata: Metadata = {
  title: "Privacy Notice",
  description:
    "How algermakiputin.com handles your email address for playbook samples, orders, and analytics.",
  alternates: { canonical: `${BASE_URL}/privacy/` },
  openGraph: {
    title: "Privacy Notice | Alger Makiputin",
    description:
      "How algermakiputin.com handles your email address for playbook samples, orders, and analytics.",
    url: `${BASE_URL}/privacy/`,
    type: "website",
  },
};

/**
 * Short, honest privacy notice backing the lead-gen consent checkbox.
 * Update the email provider / backend names here if they change.
 */
export default function Page() {
  return (
    <div className="playbooks">
      <div className="playbooks__inner">
        <article className="playbook-privacy">
          <p className="playbook-breadcrumb">
            <a href="/playbooks/">← All playbooks</a>
          </p>
          <h1>Privacy notice</h1>
          <p className="playbooks-lede">Last updated: November 30, 2026.</p>
          <h2>What we collect</h2>
          <ul>
            <li>
              <strong>Free sample signups:</strong> your email address and, only if you provide
              it, your name — used to send the sample and occasional playbook updates.
            </li>
            <li>
              <strong>Orders:</strong> your email address — used to deliver download links and
              receipts. Buyers are never added to the marketing list automatically.
            </li>
            <li>
              <strong>Anonymous analytics:</strong> page views and button taps via Google
              Analytics, with no names or emails attached.
            </li>
          </ul>
          <h2>Who processes it</h2>
          <p>
            Email delivery runs through our email provider (Brevo) and our order backend. We
            never sell your address or share it beyond what is needed to deliver what you
            asked for.
          </p>
          <h2>Your choices</h2>
          <ul>
            <li>Every marketing email carries an unsubscribe link — one tap and you are out.</li>
            <li>
              To ask what we hold about you, or to have it deleted, email us via the{" "}
              <a href="/contact/">contact page</a>.
            </li>
          </ul>
        </article>
      </div>
    </div>
  );
}
