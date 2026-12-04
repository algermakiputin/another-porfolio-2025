import type { Metadata } from "next";
import PlaybookPage from "../../../views/playbooks/PlaybookPage";
import { getPlaybooks, getPlaybookBySlug } from "../../../lib/playbooks";

const BASE_URL = "https://algermakiputin.com";

export async function generateStaticParams() {
  return getPlaybooks().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const playbook = getPlaybooks().find((p) => p.slug === slug);
  if (!playbook) return {};

  const url = `${BASE_URL}/playbooks/${slug}/`;
  const title = playbook.seo?.title ?? playbook.title;
  const description = playbook.seo?.description ?? playbook.description;
  const image: string | undefined =
    playbook.resolvedCover || playbook.seo?.ogImage || undefined;
  const noIndex = playbook.seo?.noIndex === true || playbook.availability === "draft";

  return {
    title,
    description,
    ...(playbook.seo?.keywords && { keywords: playbook.seo.keywords }),
    ...(noIndex && { robots: { index: false, follow: true } }),
    alternates: { canonical: url },
    openGraph: {
      title: `${title} | Alger Makiputin`,
      description,
      url,
      type: "book",
      ...(image
        ? { images: [{ url: image, width: 1200, height: 630, alt: playbook.title }] }
        : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: `${title} | Alger Makiputin`,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const playbook = await getPlaybookBySlug(slug);

  if (!playbook) {
    return (
      <div className="playbooks">
        <div className="playbooks-result">
          <div className="playbooks-result__card">
            <h1 className="playbooks-result__title">Playbook not found</h1>
            <p className="playbooks-result__text">
              This playbook doesn&apos;t exist yet — browse the shelf instead.
            </p>
            <a href="/playbooks" className="playbook-card__cta">
              Back to playbooks
            </a>
          </div>
        </div>
      </div>
    );
  }

  const url = `${BASE_URL}/playbooks/${slug}/`;
  const imageUrl = playbook.resolvedCover
    ? playbook.resolvedCover.startsWith("http")
      ? playbook.resolvedCover
      : `${BASE_URL}${playbook.resolvedCover}`
    : undefined;

  const showPromo = playbook.pricing.promoActive && playbook.pricing.launch > 0;
  const offerPrice = showPromo ? playbook.pricing.launch : playbook.pricing.regular;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: playbook.title,
    description: playbook.description,
    ...(imageUrl && { image: imageUrl }),
    url,
    brand: {
      "@type": "Person",
      name: playbook.author.name,
      url: BASE_URL,
    },
    // No aggregateRating/review nodes until verified buyer reviews exist.
    offers: {
      "@type": "Offer",
      priceCurrency: playbook.pricing.currency,
      price: (offerPrice / 100).toFixed(2),
      ...(showPromo && playbook.pricing.promoEndsAt
        ? { priceValidUntil: playbook.pricing.promoEndsAt }
        : {}),
      availability:
        playbook.availability === "published"
          ? "https://schema.org/InStock"
          : "https://schema.org/PreOrder",
      url,
    },
  };

  const bookLd = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: playbook.title,
    description: playbook.description,
    ...(imageUrl && { image: imageUrl }),
    url,
    inLanguage: "en",
    bookFormat: "https://schema.org/EBook",
    version: playbook.version,
    datePublished: playbook.publishedDate,
    author: {
      "@type": "Person",
      name: playbook.author.name,
      url: BASE_URL,
    },
    offers: {
      "@type": "Offer",
      priceCurrency: playbook.pricing.currency,
      price: (offerPrice / 100).toFixed(2),
      availability:
        playbook.availability === "published"
          ? "https://schema.org/InStock"
          : "https://schema.org/PreOrder",
      url,
    },
  };

  const faqLd =
    playbook.faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: playbook.faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: { "@type": "Answer", text: faq.answer },
          })),
        }
      : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(bookLd) }}
      />
      {faqLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
        />
      )}
      <PlaybookPage playbook={playbook} />
    </>
  );
}
