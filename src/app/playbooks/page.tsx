import type { Metadata } from "next";
import PlaybooksIndex from "../../views/playbooks/PlaybooksIndex";
import { getBookshelfPlaybooks } from "../../lib/playbooks";

const BASE_URL = "https://algermakiputin.com";

export const metadata: Metadata = {
  title: "Playbooks",
  description:
    "Premium, beginner-friendly playbooks with worksheets and templates — practical guides written from real experience, priced for Filipinos.",
  openGraph: {
    title: "Playbooks | Alger Makiputin",
    description:
      "Premium, beginner-friendly playbooks with worksheets and templates — practical guides written from real experience.",
    url: `${BASE_URL}/playbooks/`,
    images: [{ url: "/images/og-cover.jpg", width: 1200, height: 630, alt: "Alger Makiputin — Playbooks" }],
  },
  alternates: {
    canonical: `${BASE_URL}/playbooks/`,
  },
};

export default function Page() {
  const playbooks = getBookshelfPlaybooks();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Alger Makiputin — Playbooks",
    description:
      "Premium, beginner-friendly playbooks with worksheets and templates.",
    url: `${BASE_URL}/playbooks/`,
    author: {
      "@type": "Person",
      name: "Alger Makiputin",
      url: BASE_URL,
    },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: playbooks.length,
      itemListElement: playbooks.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: p.title,
        url: `${BASE_URL}/playbooks/${p.slug}/`,
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PlaybooksIndex playbooks={playbooks} />
    </>
  );
}
