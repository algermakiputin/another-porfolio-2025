/**
 * Reusable product config/content schema for playbooks.
 *
 * Each playbook is one MDX file under content/playbooks/<slug>.mdx whose
 * frontmatter must satisfy `PlaybookFrontmatter`. Adding a future playbook is
 * content + assets only: drop in the MDX file plus cover/preview files under
 * public/playbooks/ and the bookshelf, product page, sitemap, and SEO pick it
 * up automatically at build time. No code changes required.
 */

export type PlaybookAvailability = "draft" | "published" | "upcoming";

export type PlaybookPricing = {
  /** Regular price in centavos (e.g. 49900 = PHP 499.00). */
  regular: number;
  /** Launch/promo price in centavos. Rendered only when promoActive is true. */
  launch: number;
  /** ISO 4217 currency code, e.g. "PHP". */
  currency: string;
  /** Promo block (launch price + countdown) renders only when true. */
  promoActive: boolean;
  /** ISO datetime when the promo ends; required when promoActive is true. */
  promoEndsAt?: string;
};

export type PlaybookAssets = {
  /** Cover image path under /playbooks/. Empty when the file is missing. */
  sample?: string;
  /** Free sample PDF path. Lead-gen section renders only when this resolves. */
  fullProduct?: string;
  /** Full product file id/SKU for checkout (never a public URL). */
  previews: string[];
  /** Cropped preview images only — never the full PDF. */
  resources: PlaybookResource[];
};

export type PlaybookResource = {
  label: string;
  description: string;
  /** Path under /playbooks/ or an external https URL. */
  file: string;
  format: string;
  /**
   * True when the resource lives inside the playbook PDF itself (a worksheet
   * chapter) rather than as a separate delivered file. In-PDF resources need
   * no file on disk; separate files render links only when resolved.
   */
  inPdf?: boolean;
};

export type PlaybookChapter = {
  index: string;
  title: string;
  summary: string;
  pages?: number;
  /** Part id this chapter belongs to (see PlaybookPart). Omit for flat lists. */
  part?: string;
};

export type PlaybookPart = {
  id: string;
  title: string;
  blurb?: string;
};

export type PlaybookHero = {
  /** Small line above the title. Falls back to "category · vX". */
  eyebrow?: string;
  /** 2–4 short trust bullets under the copy. */
  highlights?: string[];
  primaryCta?: string;
  secondaryCta?: string;
  /** One honest line under the CTAs (delivery, updates — no fake urgency). */
  microcopy?: string;
};

export type PlaybookCredibilityStat = {
  value: string;
  label: string;
  /** Qualifier, e.g. "sales, not profit". Rendered with the stat. */
  note?: string;
};

export type PlaybookAudience = {
  headline: string;
  intro: string;
  challenges: string[];
  transition: string;
};

export type PlaybookOutcomeCard = {
  title: string;
  description: string;
};

export type PlaybookTestimonial = {
  quote: string;
  name: string;
  role: string;
};

export type PlaybookFaq = {
  question: string;
  answer: string;
};

export type PlaybookSeo = {
  title?: string;
  description?: string;
  keywords?: string[];
  ogImage?: string;
  noIndex?: boolean;
};

export type PlaybookAuthor = {
  name: string;
  role: string;
  bio: string;
  portrait?: string;
};

/** Frontmatter shape of content/playbooks/<slug>.mdx. */
export type PlaybookFrontmatter = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  author: PlaybookAuthor;
  cover: string;
  previews: string[];
  pricing: PlaybookPricing;
  inclusions: string[];
  outcomes: string[];
  /** Editorial outcome cards (title + copy). Falls back to `outcomes` list. */
  outcomeCards?: PlaybookOutcomeCard[];
  chapters: PlaybookChapter[];
  /** Part groups for "What's inside". Omit for a flat chapter list. */
  parts?: PlaybookPart[];
  hero?: PlaybookHero;
  credibility?: PlaybookCredibilityStat[];
  audience?: PlaybookAudience;
  /** Honest line under the pricing CTA (delivery, updates). */
  purchaseMicrocopy?: string;
  testimonials: PlaybookTestimonial[];
  faqs: PlaybookFaq[];
  assets: {
    sample?: string;
    fullProduct?: string;
    resources: PlaybookResource[];
  };
  publishedDate: string;
  lastUpdated?: string;
  version: string;
  availability: PlaybookAvailability;
  featured?: boolean;
  seo?: PlaybookSeo;
};

/** Resolved playbook: frontmatter + rendered body + validated asset paths. */
export type Playbook = PlaybookFrontmatter & {
  /** Cover path, or "" when the file is missing on disk. */
  resolvedCover: string;
  /** Sample PDF path, or "" when missing (lead-gen hidden). */
  resolvedSample: string;
  /** Only previews whose files exist on disk. */
  resolvedPreviews: string[];
  /** Only resources whose files exist on disk (or external URLs). */
  resolvedResources: PlaybookResource[];
  /**
   * Every configured resource (names/descriptions always render so buyers see
   * what's included; download links render only for resolved files).
   */
  allResources: PlaybookResource[];
  /** Rendered HTML body of the MDX file (below the frontmatter). */
  content: string;
};

export type PlaybookMeta = Omit<Playbook, "content">;
