import type { Metadata } from "next";
import VibeCodingGuide from "../../../views/guides/vibe-coding/VibeCodingGuide";

const BASE_URL = "https://algermakiputin.com";
const GUIDE_URL = `${BASE_URL}/guides/vibe-coding/`;

const TITLE = "Vibe Coding: Build a Website with Zero Programming (2027 Guide for Beginners)";
const DESCRIPTION =
  "Free step-by-step English guide: describe the website you want in plain language and let AI build it — brief, prompts, review checklist, and publishing. Live site in one afternoon, no coding needed.";

export const metadata: Metadata = {
  title: "Vibe Coding Guide: Build a Website with Zero Programming (2027)",
  description: DESCRIPTION,
  keywords: [
    "vibe coding",
    "vibe coding guide",
    "build website with AI no code",
    "AI website builder tutorial",
    "create website without coding",
    "vibe code portfolio website",
    "beginner website guide Philippines",
  ],
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: GUIDE_URL,
    siteName: "Alger Makiputin",
    locale: "en_US",
    type: "article",
    images: [{ url: "/images/vibe-coding-og.png", width: 1200, height: 630, alt: "Vibe coding guide — Alger Makiputin" }],
  },
  twitter: {
    card: "summary_large_image",
    site: "@algermakiputin",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/images/vibe-coding-og.png"],
  },
  alternates: {
    canonical: GUIDE_URL,
  },
};

const graphJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BlogPosting",
      "@id": `${GUIDE_URL}#article`,
      headline: TITLE,
      description: DESCRIPTION,
      inLanguage: "en",
      datePublished: "2026-11-28",
      dateModified: "2026-11-28",
      author: { "@id": `${GUIDE_URL}#author` },
      publisher: { "@id": `${BASE_URL}/#organization` },
      image: { "@id": `${GUIDE_URL}#primaryimage` },
      mainEntityOfPage: { "@type": "WebPage", "@id": GUIDE_URL },
      wordCount: 2100,
      articleBody:
        "For complete beginners: no coding experience needed. Describe the website you want in plain language, let AI build it, and by Chapter 3 you can have a live website — on your phone or laptop.",
    },
    {
      "@type": "Person",
      "@id": `${GUIDE_URL}#author`,
      name: "Alger Makiputin",
      jobTitle: "Product Engineer",
      url: BASE_URL,
    },
    {
      "@type": "Organization",
      "@id": `${BASE_URL}/#organization`,
      name: "Alger Makiputin",
      url: BASE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${BASE_URL}/alger-world/favicon.svg`,
        width: 64,
        height: 64,
      },
    },
    {
      "@type": "ImageObject",
      "@id": `${GUIDE_URL}#primaryimage`,
      url: `${BASE_URL}/images/vibe-coding-og.png`,
      width: 1200,
      height: 630,
      caption: "Vibe coding guide — Alger Makiputin",
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${GUIDE_URL}#breadcrumb`,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: `${BASE_URL}/`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Vibe Coding Guide",
          item: GUIDE_URL,
        },
      ],
    },
    {
      "@type": "HowTo",
      "@id": `${GUIDE_URL}#howto`,
      name: TITLE,
      description: DESCRIPTION,
      inLanguage: "en",
      author: { "@id": `${GUIDE_URL}#author` },
      datePublished: "2026-11-28",
      dateModified: "2026-11-28",
      totalTime: "PT3H",
      estimatedCost: { "@type": "MonetaryAmount", currency: "PHP", value: "0" },
      tool: [{ "@type": "HowToTool", name: "Phone or laptop with internet" }],
      step: [
        { "@type": "HowToStep", position: 1, name: "Write a one-paragraph brief" },
        { "@type": "HowToStep", position: 2, name: "Generate the first version" },
        { "@type": "HowToStep", position: 3, name: "Review it once, quickly" },
        { "@type": "HowToStep", position: 4, name: "Iterate with one change per prompt" },
        { "@type": "HowToStep", position: 5, name: "Publish it" },
      ],
    },
    {
      "@type": "FAQPage",
      "@id": `${GUIDE_URL}#faq`,
      mainEntity: [
        {
          "@type": "Question",
          name: "Do I need to learn any programming to vibe code a website?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "No. You need to describe what you want clearly, review the result carefully, and iterate in small steps. Those are communication skills, not coding skills.",
          },
        },
        {
          "@type": "Question",
          name: "How long does a first vibe-coded site take?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "A one-page portfolio or landing page typically takes one afternoon: under an hour of tool time plus deciding on your content.",
          },
        },
        {
          "@type": "Question",
          name: "Is a vibe-coded site good enough for a real business?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "For a brochure-style presence — portfolio, menu, services page — yes, provided you review everything and use your own content. For payments, accounts, or customer data, have a developer build those parts.",
          },
        },
        {
          "@type": "Question",
          name: "When should I hire a developer instead?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "When the site handles money, logins, or other people's data; when you need behavior the builder can't express in words; or when five-plus iterations still feel wrong.",
          },
        },
        {
          "@type": "Question",
          name: "Which AI website builder should I use?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "For beginners: Bolt (1M free tokens a month, Pro $25/mo), Lovable (30 free build credits a month, Pro from $25/mo), or Framer (500 free AI credits a month, Basic $10/mo). All start at $0; try two with the same brief.",
          },
        },
        {
          "@type": "Question",
          name: "How much does a vibe-coded site really cost?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "$0 to build and publish on a free subdomain. Later costs: a custom domain (yearly registrar fee) and a paid builder tier if you outgrow free credits or want branding removed (Framer Basic $10/mo, Bolt Pro $25/mo, Lovable Pro from $25/mo).",
          },
        },
      ],
    },
  ],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graphJsonLd) }} />
      <VibeCodingGuide />
    </>
  );
}
