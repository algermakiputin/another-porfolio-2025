"use client";

import { useEffect, useState } from "react";
import { trackCtaClicked } from "../../lib/playbook-analytics";

type Props = {
  price: string;
  ctaLabel: string;
  disabled: boolean;
  /** Playbook id for analytics (non-PII). */
  productId: string;
  value: number;
  currency: string;
};

/**
 * Sticky mobile purchase bar. Appears after scrolling past the hero and hides
 * while the pricing section is on screen (the real CTA is visible then).
 * Rendered only on small screens via CSS; inert otherwise.
 */
export default function PlaybookStickyCta({ price, ctaLabel, disabled, productId, value, currency }: Props) {
  const [pastHero, setPastHero] = useState(false);
  const [pricingVisible, setPricingVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setPastHero(window.scrollY > 640);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const pricing = document.getElementById("pricing");
    let observer: IntersectionObserver | null = null;
    if (pricing && "IntersectionObserver" in window) {
      observer = new IntersectionObserver(([entry]) => setPricingVisible(entry.isIntersecting), {
        threshold: 0.15,
      });
      observer.observe(pricing);
    }
    return () => {
      window.removeEventListener("scroll", onScroll);
      observer?.disconnect();
    };
  }, []);

  const visible = pastHero && !pricingVisible;
  return (
    <div
      className="playbook-sticky-cta"
      data-visible={visible ? "true" : "false"}
      aria-hidden={visible ? undefined : "true"}
    >
      <span className="playbook-sticky-cta__price">{price}</span>
      {disabled ? (
        <span className="playbook-sticky-cta__btn" aria-disabled="true">
          {ctaLabel}
        </span>
      ) : (
        <a
          href="#pricing"
          className="playbook-sticky-cta__btn"
          tabIndex={visible ? 0 : -1}
          onClick={() => trackCtaClicked(productId, "sticky-get-playbook", value, currency)}
        >
          {ctaLabel}
        </a>
      )}
    </div>
  );
}
