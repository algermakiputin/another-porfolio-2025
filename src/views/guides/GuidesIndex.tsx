import Link from "next/link";
import Image from "next/image";
import "../blog/blog.css";

export type GuideMeta = {
  url: string;
  index: string;
  category: string;
  catColor: string;
  title: string;
  description: string;
  image: string;
  chapters: string;
  time: string;
  level: string;
  language: string;
};

export const GUIDES: GuideMeta[] = [
  {
    url: "/guides/vibe-coding",
    index: "01",
    category: "Step-by-step guide",
    catColor: "var(--portfolio-orange, #e7652d)",
    title: "Vibe Coding: Build a Website with Zero Programming",
    description:
      "Describe the website you want in plain language and let AI build it — brief, prompts, review checklist, and publishing. Live site in one afternoon, no coding needed.",
    image: "/images/vibe-coding-og.png",
    chapters: "6 chapters",
    time: "~3 hours",
    level: "Beginner",
    language: "English",
  },
  {
    url: "/guides/free-hosting",
    index: "02",
    category: "Step-by-step guide",
    catColor: "#38bdf8",
    title: "Paano Mag-host ng Website nang Libre",
    description:
      "Libreng Taglish guide: i-publish ang una mong website gamit ang GitHub Pages, Cloudflare Pages, Vercel, o Netlify. May pictures, quiz, sample project, at troubleshooting — kahit cellphone lang.",
    image: "/images/free-hosting-og.png",
    chapters: "7 chapters",
    time: "~90 min",
    level: "Beginner",
    language: "Taglish",
  },
];

function GuideRow({ guide }: { guide: GuideMeta }) {
  return (
    <article className="note-row">
      <Link href={guide.url} className="note-row__link">
        <div className="note-row__index" aria-hidden="true">
          <span>GUIDE</span>
          <span>{guide.index}</span>
        </div>

        <div className="note-row__content">
          <p
            className="note-row__category"
            style={{ "--cat-color": guide.catColor } as React.CSSProperties}
          >
            {guide.category}
          </p>
          <h3 className="note-row__title">{guide.title}</h3>
          <p className="note-row__description">{guide.description}</p>
          <div className="note-meta">
            <span>{guide.chapters}</span>
            <span aria-hidden="true">·</span>
            <span>{guide.time}</span>
            <span aria-hidden="true">·</span>
            <span>{guide.level}</span>
            <span aria-hidden="true">·</span>
            <span>{guide.language}</span>
          </div>
        </div>

        <figure className="note-row__visual" aria-hidden="true">
          <Image
            src={guide.image}
            alt=""
            fill
            sizes="(min-width: 1024px) 220px, 160px"
            className="note-row__img"
            loading="lazy"
          />
        </figure>

        <span className="note-row__arrow" aria-hidden="true">→</span>
      </Link>
    </article>
  );
}

export default function GuidesIndex() {
  return (
    <div className="archive-page">
      {/* ── Hero ────────────────────────────────────────────────── */}
      <header className="archive-hero">
        <div className="pf-container archive-hero__inner">
          <div className="archive-hero__title-col">
            <p className="archive-kicker"><span aria-hidden="true">—</span> Guides / Step-by-step tutorials</p>
            <h1 className="archive-title">Learn by<br />Building</h1>
            <p className="archive-hero__edition">
              Index <span>/</span> {GUIDES.length} published guides
            </p>
          </div>
          <div className="archive-hero__desc-col">
            <p className="archive-intro">
              Long-form, beginner-friendly walkthroughs with pictures, checklists,
              and copy-paste prompts. Each guide takes you from zero to a finished,
              published result in one sitting.
            </p>
          </div>
        </div>
        <span className="blog-hero__scene-label" aria-hidden="true">GUIDES / TUTORIAL INDEX</span>
      </header>

      {/* ── Main body ───────────────────────────────────────────── */}
      <div className="archive-body pf-container">
        <section className="notes-index" aria-label="All guides">
          <header className="notes-index__header">
            <div>
              <span className="notes-index__eyebrow">Guide index</span>
              <h2>All guides</h2>
            </div>
            <span>{GUIDES.length} entries / newest first</span>
          </header>
          <div className="notes-index__list">
            {GUIDES.map((guide) => (
              <GuideRow key={guide.url} guide={guide} />
            ))}
          </div>
        </section>

        {/* Static CTA */}
        <div className="archive-cta">
          <p className="archive-cta__label"><span>NEXT STEP</span> Building something complex?</p>
          <Link href="/contact" className="archive-cta__link">LET&apos;S TALK →</Link>
        </div>
      </div>
    </div>
  );
}
