import type { Metadata } from "next";
import GuidesIndex, { GUIDES } from "../../views/guides/GuidesIndex";

const BASE_URL = "https://algermakiputin.com";

export const metadata: Metadata = {
  title: "Step-by-Step Guides",
  description:
    "Beginner-friendly, long-form tutorials: vibe code your first website with AI, or publish a site free with GitHub Pages, Cloudflare, Vercel, or Netlify.",
  openGraph: {
    title: "Step-by-Step Guides | Alger Makiputin",
    description:
      "Beginner-friendly, long-form tutorials: vibe code your first website with AI, or publish a site free with GitHub Pages, Cloudflare, Vercel, or Netlify.",
    url: `${BASE_URL}/guides/`,
    images: [{ url: "/images/og-cover.jpg", width: 1200, height: 630, alt: "Alger Makiputin — Guides" }],
  },
  alternates: {
    canonical: `${BASE_URL}/guides/`,
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: "Alger Makiputin — Guides",
  description:
    "Beginner-friendly, long-form tutorials that take you from zero to a finished, published result.",
  url: `${BASE_URL}/guides/`,
  author: {
    "@type": "Person",
    name: "Alger Makiputin",
    url: BASE_URL,
  },
  mainEntity: {
    "@type": "ItemList",
    numberOfItems: GUIDES.length,
    itemListElement: GUIDES.map((g, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: g.title,
      url: `${BASE_URL}${g.url}/`,
    })),
  },
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <GuidesIndex />
    </>
  );
}
