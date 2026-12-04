import fs from "fs";
import path from "path";
import matter from "gray-matter";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeRaw from "rehype-raw";
import rehypeStringify from "rehype-stringify";
import type {
  Playbook,
  PlaybookAudience,
  PlaybookChapter,
  PlaybookCredibilityStat,
  PlaybookFaq,
  PlaybookFrontmatter,
  PlaybookHero,
  PlaybookMeta,
  PlaybookOutcomeCard,
  PlaybookPart,
  PlaybookPricing,
  PlaybookResource,
  PlaybookTestimonial,
} from "../types/PlaybookType";

const PLAYBOOKS_DIR = path.join(process.cwd(), "content/playbooks");
const PUBLIC_DIR = path.join(process.cwd(), "public");

const REQUIRED_FIELDS = [
  "id",
  "slug",
  "title",
  "subtitle",
  "description",
  "category",
  "author",
  "cover",
  "pricing",
  "inclusions",
  "outcomes",
  "chapters",
  "publishedDate",
  "version",
  "availability",
] as const;

function getMdxFiles(): string[] {
  if (!fs.existsSync(PLAYBOOKS_DIR)) return [];
  return fs.readdirSync(PLAYBOOKS_DIR).filter((f) => f.endsWith(".mdx"));
}

/**
 * Only surface an asset path when the file actually exists on disk, so a
 * missing cover/sample/preview degrades to an omitted block instead of a
 * broken <img> or dead download link. External https URLs pass through.
 * (Same pattern as resolveHero in src/lib/blog.ts.)
 */
function resolveAsset(file?: string): string {
  if (!file) return "";
  if (/^https?:\/\//.test(file)) return file;
  const abs = path.join(PUBLIC_DIR, file.replace(/^\//, ""));
  return fs.existsSync(abs) ? file : "";
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function asChapters(value: unknown): PlaybookChapter[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((c) => c && typeof c === "object")
    .map((c) => {
      const ch = c as Record<string, unknown>;
      return {
        index: String(ch.index ?? ""),
        title: String(ch.title ?? ""),
        summary: String(ch.summary ?? ""),
        ...(typeof ch.pages === "number" ? { pages: ch.pages } : {}),
        ...(typeof ch.part === "string" && ch.part !== "" ? { part: ch.part } : {}),
      };
    });
}

function asTestimonials(value: unknown): PlaybookTestimonial[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((t) => t && typeof t === "object")
    .map((t) => {
      const tm = t as Record<string, unknown>;
      return {
        quote: String(tm.quote ?? ""),
        name: String(tm.name ?? ""),
        role: String(tm.role ?? ""),
      };
    });
}

function asFaqs(value: unknown): PlaybookFaq[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((f) => f && typeof f === "object")
    .map((f) => {
      const fq = f as Record<string, unknown>;
      return {
        question: String(fq.question ?? ""),
        answer: String(fq.answer ?? ""),
      };
    });
}

function asResources(value: unknown): PlaybookResource[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((r) => r && typeof r === "object")
    .map((r) => {
      const rs = r as Record<string, unknown>;
      return {
        label: String(rs.label ?? ""),
        description: String(rs.description ?? ""),
        file: String(rs.file ?? ""),
        format: String(rs.format ?? ""),
        ...(rs.inPdf === true ? { inPdf: true as const } : {}),
      };
    });
}

function asPricing(value: unknown): PlaybookPricing {
  const p = (value ?? {}) as Record<string, unknown>;
  return {
    regular: typeof p.regular === "number" ? p.regular : 0,
    launch: typeof p.launch === "number" ? p.launch : 0,
    currency: typeof p.currency === "string" ? p.currency : "PHP",
    promoActive: p.promoActive === true,
    ...(typeof p.promoEndsAt === "string" ? { promoEndsAt: p.promoEndsAt } : {}),
  };
}

function asParts(value: unknown): PlaybookPart[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((p) => p && typeof p === "object")
    .map((p) => {
      const pt = p as Record<string, unknown>;
      return {
        id: String(pt.id ?? ""),
        title: String(pt.title ?? ""),
        ...(typeof pt.blurb === "string" && pt.blurb !== "" ? { blurb: pt.blurb } : {}),
      };
    })
    .filter((p) => p.id !== "" && p.title !== "");
}

function asHero(value: unknown): PlaybookHero | undefined {
  if (!value || typeof value !== "object") return undefined;
  const h = value as Record<string, unknown>;
  const hero: PlaybookHero = {
    ...(typeof h.eyebrow === "string" ? { eyebrow: h.eyebrow } : {}),
    ...(Array.isArray(h.highlights) ? { highlights: asStringArray(h.highlights) } : {}),
    ...(typeof h.primaryCta === "string" ? { primaryCta: h.primaryCta } : {}),
    ...(typeof h.secondaryCta === "string" ? { secondaryCta: h.secondaryCta } : {}),
    ...(typeof h.microcopy === "string" ? { microcopy: h.microcopy } : {}),
  };
  return Object.keys(hero).length > 0 ? hero : undefined;
}

function asCredibility(value: unknown): PlaybookCredibilityStat[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((s) => s && typeof s === "object")
    .map((s) => {
      const st = s as Record<string, unknown>;
      return {
        value: String(st.value ?? ""),
        label: String(st.label ?? ""),
        ...(typeof st.note === "string" && st.note !== "" ? { note: st.note } : {}),
      };
    })
    .filter((s) => s.value !== "" && s.label !== "");
}

function asAudience(value: unknown): PlaybookAudience | undefined {
  if (!value || typeof value !== "object") return undefined;
  const a = value as Record<string, unknown>;
  if (typeof a.headline !== "string" || typeof a.intro !== "string") return undefined;
  return {
    headline: a.headline,
    intro: a.intro,
    challenges: asStringArray(a.challenges),
    transition: typeof a.transition === "string" ? a.transition : "",
  };
}

function asOutcomeCards(value: unknown): PlaybookOutcomeCard[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((o) => o && typeof o === "object")
    .map((o) => {
      const oc = o as Record<string, unknown>;
      return {
        title: String(oc.title ?? ""),
        description: String(oc.description ?? ""),
      };
    })
    .filter((o) => o.title !== "" && o.description !== "");
}

/**
 * Validate frontmatter at build time. Throws a descriptive error naming the
 * file and the missing/invalid field so content mistakes fail the build
 * loudly instead of shipping a half-empty product page.
 */
function validateFrontmatter(file: string, data: Record<string, unknown>): void {
  for (const field of REQUIRED_FIELDS) {
    const value = data[field];
    const missing =
      value === undefined ||
      value === null ||
      value === "" ||
      (Array.isArray(value) && value.length === 0);
    if (missing) {
      throw new Error(
        `[playbooks] ${file}: missing required frontmatter field "${field}".`
      );
    }
  }
  const availability = data.availability;
  if (availability !== "draft" && availability !== "published" && availability !== "upcoming") {
    throw new Error(
      `[playbooks] ${file}: availability must be "draft", "published", or "upcoming".`
    );
  }
  const author = data.author as Record<string, unknown> | undefined;
  if (!author || typeof author.name !== "string" || typeof author.bio !== "string") {
    throw new Error(`[playbooks] ${file}: author must include name and bio.`);
  }
  const pricing = data.pricing as Record<string, unknown> | undefined;
  if (!pricing || typeof pricing.regular !== "number" || typeof pricing.launch !== "number") {
    throw new Error(
      `[playbooks] ${file}: pricing must include numeric regular and launch prices (in centavos).`
    );
  }
}

function parseFrontmatter(file: string): PlaybookMeta {
  const raw = fs.readFileSync(path.join(PLAYBOOKS_DIR, file), "utf-8");
  const { data } = matter(raw);
  validateFrontmatter(file, data as Record<string, unknown>);

  const d = data as unknown as PlaybookFrontmatter;
  const cover = resolveAsset(d.cover);
  const sample = resolveAsset(d.assets?.sample);
  const resolvedPreviews = (d.previews ?? [])
    .map(resolveAsset)
    .filter((p) => p !== "");
  const configuredResources = asResources(d.assets?.resources);
  const resolvedResources = configuredResources
    .map((r) => ({ ...r, file: resolveAsset(r.file) }))
    .filter((r) => r.file !== "");

  return {
    id: d.id,
    slug: file.replace(".mdx", ""),
    title: d.title,
    subtitle: d.subtitle,
    description: d.description,
    category: d.category,
    author: {
      name: d.author.name,
      role: d.author.role ?? "",
      bio: d.author.bio,
      ...(d.author.portrait ? { portrait: resolveAsset(d.author.portrait) } : {}),
    },
    cover,
    previews: d.previews ?? [],
    pricing: asPricing(d.pricing),
    inclusions: asStringArray(d.inclusions),
    outcomes: asStringArray(d.outcomes),
    ...(asOutcomeCards(d.outcomeCards).length > 0
      ? { outcomeCards: asOutcomeCards(d.outcomeCards) }
      : {}),
    chapters: asChapters(d.chapters),
    ...(asParts(d.parts).length > 0 ? { parts: asParts(d.parts) } : {}),
    ...(asHero(d.hero) ? { hero: asHero(d.hero) } : {}),
    ...(asCredibility(d.credibility).length > 0
      ? { credibility: asCredibility(d.credibility) }
      : {}),
    ...(asAudience(d.audience) ? { audience: asAudience(d.audience) } : {}),
    ...(typeof d.purchaseMicrocopy === "string" && d.purchaseMicrocopy !== ""
      ? { purchaseMicrocopy: d.purchaseMicrocopy }
      : {}),
    testimonials: asTestimonials(d.testimonials),
    faqs: asFaqs(d.faqs),
    assets: {
      ...(sample ? { sample } : {}),
      ...(d.assets?.fullProduct ? { fullProduct: d.assets.fullProduct } : {}),
      resources: resolvedResources,
    },
    publishedDate: d.publishedDate,
    ...(d.lastUpdated ? { lastUpdated: d.lastUpdated } : {}),
    version: d.version,
    availability: d.availability,
    ...(d.featured ? { featured: true } : {}),
    ...(d.seo ? { seo: d.seo } : {}),
    resolvedCover: cover,
    resolvedSample: sample,
    resolvedPreviews,
    resolvedResources,
    allResources: configuredResources,
  };
}

/** All playbooks with valid frontmatter, newest first. */
export function getPlaybooks(): PlaybookMeta[] {
  return getMdxFiles()
    .map(parseFrontmatter)
    .sort(
      (a, b) =>
        new Date(b.publishedDate).getTime() - new Date(a.publishedDate).getTime()
    );
}

/** Bookshelf listing: only published + genuine upcoming (never drafts). */
export function getBookshelfPlaybooks(): PlaybookMeta[] {
  return getPlaybooks().filter(
    (p) => p.availability === "published" || p.availability === "upcoming"
  );
}

export async function getPlaybookBySlug(slug: string): Promise<Playbook | null> {
  const file = path.join(PLAYBOOKS_DIR, `${slug}.mdx`);
  if (!fs.existsSync(file)) return null;

  const meta = parseFrontmatter(`${slug}.mdx`);
  const raw = fs.readFileSync(file, "utf-8");
  const { content } = matter(raw);

  const processed = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeStringify)
    .process(content);

  return { ...meta, content: String(processed) };
}

/** Format a centavo amount as a display price, e.g. 49900 -> "₱499". */
export function formatPrice(centavos: number, currency = "PHP"): string {
  const major = centavos / 100;
  const symbol = currency === "PHP" ? "₱" : `${currency} `;
  const rounded = Number.isInteger(major) ? major.toString() : major.toFixed(2);
  return `${symbol}${Number(rounded).toLocaleString("en-PH")}`;
}
