"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { trackCtaClicked, trackDownloaded, trackPlaybookViewed } from "../../lib/playbook-analytics";

/** Fires playbook_viewed once when the product page mounts. Renders nothing. */
export function TrackPlaybookView({ productId }: { productId: string }) {
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    trackPlaybookViewed(productId);
  }, [productId]);
  return null;
}

type TrackedCtaProps = {
  href: string;
  productId: string;
  /** CTA identifier, e.g. "hero-get-playbook". */
  cta: string;
  value?: number;
  currency?: string;
  className?: string;
  children: ReactNode;
};

type TrackedDownloadProps = {
  href: string;
  productId: string;
  file: "sample" | "resource" | "full";
  label?: string;
  className?: string;
  children: ReactNode;
};

/** Download link that reports a downloaded event (non-PII) before navigating. */
export function TrackedDownload({ href, productId, file, label, className, children }: TrackedDownloadProps) {
  return (
    <a
      href={href}
      className={className}
      onClick={() => trackDownloaded(productId, file, label)}
    >
      {children}
    </a>
  );
}

/** Anchor that reports a cta_clicked event (non-PII) before navigating. */
export function TrackedCta({ href, productId, cta, value, currency, className, children }: TrackedCtaProps) {
  return (
    <a
      href={href}
      className={className}
      onClick={() => trackCtaClicked(productId, cta, value, currency)}
    >
      {children}
    </a>
  );
}
