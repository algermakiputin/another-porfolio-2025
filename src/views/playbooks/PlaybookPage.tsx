import Image from "next/image";
import type { Playbook } from "../../types/PlaybookType";
import { formatPrice } from "../../lib/playbooks";
import { isLeadGenConfigured } from "../../lib/leadgen";
import RevealSection from "../../components/ui/RevealSection";
import PreviewGallery from "../../components/playbooks/PreviewGallery";
import CheckoutForm from "../../components/playbooks/CheckoutForm";
import LeadGenForm from "../../components/playbooks/LeadGenForm";
import { TrackPlaybookView, TrackedCta, TrackedDownload } from "../../components/playbooks/PlaybookTrackers";
import PlaybookStickyCta from "./PlaybookStickyCta";
import "./playbook.css";

const NAV_ITEMS = [
  { href: "#overview", label: "Overview" },
  { href: "#whats-inside", label: "What's Inside" },
  { href: "#preview", label: "Preview" },
  { href: "#author", label: "About the Author" },
  { href: "#faq", label: "FAQ" },
] as const;

/**
 * Generic product page driven entirely by the playbook config — every section
 * renders from content/playbooks/<slug>.mdx, so future playbooks need no code.
 * Optional blocks (credibility, audience, parts, outcome cards) render only
 * when configured; media/links render only when files resolve on disk.
 * Checkout wiring is a scaffold: the commerce agent completes purchase logic.
 */
export default function PlaybookPage({ playbook }: { playbook: Playbook }) {
  const { pricing } = playbook;
  const showPromo = pricing.promoActive && pricing.launch > 0;
  const upcoming = playbook.availability === "upcoming";
  const price = formatPrice(showPromo ? pricing.launch : pricing.regular, pricing.currency);
  const regularPrice = formatPrice(pricing.regular, pricing.currency);
  const priceValue = (showPromo ? pricing.launch : pricing.regular) / 100;
  // Lead-gen renders only when the free sample exists AND the signup backend
  // is configured; the direct sample link below covers the gap either way.
  const showLeadGen = playbook.resolvedSample !== "" && isLeadGenConfigured();

  const hero = playbook.hero;
  const eyebrow = hero?.eyebrow ?? `${playbook.category} · v${playbook.version}`;
  const primaryCta = upcoming ? "Launching soon" : (hero?.primaryCta ?? "Get the playbook");
  const secondaryCta = hero?.secondaryCta ?? "See what's inside";

  // Dynamic counts from metadata only — never assumed. Page totals appear
  // only when at least one chapter declares pages.
  const chapterCount = playbook.chapters.length;
  const partCount = playbook.parts?.length ?? 0;
  const resourceCount = playbook.allResources.length;
  const countedPages = playbook.chapters.reduce(
    (sum, ch) => sum + (typeof ch.pages === "number" ? ch.pages : 0),
    0
  );
  const hasPageData = playbook.chapters.some((ch) => typeof ch.pages === "number");
  const countBits = [
    `${chapterCount} chapter${chapterCount === 1 ? "" : "s"}`,
    partCount > 0 ? `${partCount} part${partCount === 1 ? "" : "s"}` : null,
    hasPageData ? `${countedPages} pages` : null,
    resourceCount > 0 ? `${resourceCount} resources` : null,
  ].filter((b): b is string => b !== null);

  const resolvedFiles = new Set(playbook.resolvedResources.map((r) => r.label));
  const grouped = (playbook.parts ?? []).map((part) => ({
    part,
    chapters: playbook.chapters.filter((ch) => ch.part === part.id),
  }));
  const ungrouped = playbook.chapters.filter(
    (ch) => !ch.part || !(playbook.parts ?? []).some((p) => p.id === ch.part)
  );
  const useParts = grouped.length > 0 && grouped.some((g) => g.chapters.length > 0);

  return (
    <div className="playbooks">
      <TrackPlaybookView productId={playbook.id} />
      {/* ── Compact product nav ──────────────────────────────── */}
      <nav className="playbook-nav" aria-label="Product sections">
        <div className="playbook-nav__inner">
          <ul className="playbook-nav__list">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <a href={item.href}>{item.label}</a>
              </li>
            ))}
          </ul>
          {upcoming ? (
            <span className="playbook-nav__cta" aria-disabled="true">
              Get Playbook
            </span>
          ) : (
            <a href="#pricing" className="playbook-nav__cta">
              Get Playbook
            </a>
          )}
        </div>
      </nav>

      <div className="playbooks__inner">
        <p className="playbook-breadcrumb">
          <a href="/playbooks/">← All playbooks</a>
        </p>
        {/* ── Hero (two-column editorial) ────────────────────── */}
        <header className="playbook-hero" id="overview">
          <div>
            <p className="playbook-hero__eyebrow">
              {eyebrow}
              {upcoming ? " · Coming soon" : ""}
            </p>
            <h1 className="playbook-hero__title">{playbook.title}</h1>
            <p className="playbook-hero__subtitle">{playbook.subtitle}</p>
            {hero?.highlights && hero.highlights.length > 0 && (
              <ul className="playbook-hero__highlights">
                {hero.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            )}
            <div className="playbook-cta-row">
              {upcoming ? (
                <span className="playbook-card__cta" aria-disabled="true">
                  {primaryCta}
                </span>
              ) : (
                <TrackedCta
                  href="#pricing"
                  className="playbook-card__cta"
                  productId={playbook.id}
                  cta="hero-get-playbook"
                  value={priceValue}
                  currency={pricing.currency}
                >
                  {primaryCta} — {price}
                </TrackedCta>
              )}
              <a href="#whats-inside" className="playbook-card__cta playbook-card__cta--ghost">
                {secondaryCta}
              </a>
            </div>
            {hero?.microcopy && <p className="playbook-hero__microcopy">{hero.microcopy}</p>}
          </div>

          <div>
            <div
              className={
                playbook.resolvedCover
                  ? "playbook-hero__cover"
                  : "playbook-hero__cover playbook-hero__cover--empty"
              }
            >
              {playbook.resolvedCover ? (
                <Image
                  src={playbook.resolvedCover}
                  alt={`${playbook.title} cover`}
                  fill
                  sizes="(min-width: 900px) 440px, 100vw"
                  priority
                />
              ) : (
                <span aria-hidden="true">{playbook.title}</span>
              )}
            </div>
            {playbook.resolvedPreviews.length > 0 && (
              <ul className="playbook-hero__thumbs" aria-label="Interior previews">
                {playbook.resolvedPreviews.slice(0, 3).map((src, i) => (
                  <li key={src}>
                    <a href="#preview" aria-label={`View interior preview ${i + 1}`}>
                      <Image
                        src={src}
                        alt={`${playbook.title} — interior preview ${i + 1}`}
                        width={160}
                        height={120}
                        loading="lazy"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </header>

        {/* ── Credibility strip ──────────────────────────────── */}
        {playbook.credibility && playbook.credibility.length > 0 && (
          <RevealSection>
            <dl className="playbook-credibility" aria-label="Seller track record">
              {playbook.credibility.map((stat) => (
                <div className="playbook-credibility__stat" key={stat.label}>
                  <dt>{stat.label}</dt>
                  <dd>
                    {stat.value}
                    {stat.note && <span className="playbook-credibility__note">{stat.note}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </RevealSection>
        )}

        {/* ── Problem / audience ─────────────────────────────── */}
        {playbook.audience && (
          <RevealSection>
            <section className="playbook-section" aria-labelledby="pb-audience">
              <h2 className="playbook-section__title" id="pb-audience">
                {playbook.audience.headline}
              </h2>
              <p className="playbooks-lede">{playbook.audience.intro}</p>
              {playbook.audience.challenges.length > 0 && (
                <ul className="playbook-challenges">
                  {playbook.audience.challenges.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              )}
              {playbook.audience.transition !== "" && (
                <p className="playbook-transition">{playbook.audience.transition}</p>
              )}
            </section>
          </RevealSection>
        )}

        {/* ── About / body ───────────────────────────────────── */}
        <RevealSection>
          <section className="playbook-section" aria-labelledby="pb-about">
            <h2 className="playbook-section__title" id="pb-about">
              About this playbook
            </h2>
            <p className="playbooks-lede">{playbook.description}</p>
            {playbook.content.trim() !== "" && (
              <div
                className="playbook-body"
                dangerouslySetInnerHTML={{ __html: playbook.content }}
              />
            )}
          </section>
        </RevealSection>

        {/* ── Outcomes (editorial grid) ──────────────────────── */}
        {(playbook.outcomeCards?.length ?? 0) > 0 ? (
          <RevealSection>
            <section className="playbook-section" aria-labelledby="pb-outcomes">
              <h2 className="playbook-section__title" id="pb-outcomes">
                What you&apos;ll be able to do
              </h2>
              <ul className="playbook-outcomes">
                {(playbook.outcomeCards ?? []).map((card) => (
                  <li className="playbook-outcome" key={card.title}>
                    <h3>{card.title}</h3>
                    <p>{card.description}</p>
                  </li>
                ))}
              </ul>
            </section>
          </RevealSection>
        ) : (
          playbook.outcomes.length > 0 && (
            <RevealSection>
              <section className="playbook-section" aria-labelledby="pb-outcomes">
                <h2 className="playbook-section__title" id="pb-outcomes">
                  What you&apos;ll be able to do
                </h2>
                <ul className="playbook-list">
                  {playbook.outcomes.map((outcome) => (
                    <li key={outcome}>{outcome}</li>
                  ))}
                </ul>
              </section>
            </RevealSection>
          )
        )}

        {/* ── What's inside (expandable parts) ───────────────── */}
        {chapterCount > 0 && (
          <RevealSection>
            <section className="playbook-section" aria-labelledby="pb-inside" id="whats-inside">
              <h2 className="playbook-section__title" id="pb-inside">
                What&apos;s inside
              </h2>
              {countBits.length > 0 && (
                <p className="playbook-counts" aria-label="Playbook contents summary">
                  {countBits.join(" · ")}
                </p>
              )}
              {useParts ? (
                <div className="playbook-parts">
                  {grouped
                    .filter((g) => g.chapters.length > 0)
                    .map((g, i) => (
                      <details
                        className="playbook-part"
                        key={g.part.id}
                        open={i === 0 ? true : undefined}
                      >
                        <summary>
                          <span className="playbook-part__kicker">Part {i + 1}</span>
                          <span className="playbook-part__title">{g.part.title}</span>
                          <span className="playbook-part__count">
                            {g.chapters.length} chapter{g.chapters.length === 1 ? "" : "s"}
                          </span>
                        </summary>
                        {g.part.blurb && <p className="playbook-part__blurb">{g.part.blurb}</p>}
                        <ol className="playbook-chapters">
                          {g.chapters.map((chapter) => (
                            <li className="playbook-chapter" key={chapter.index}>
                              <span className="playbook-chapter__index" aria-hidden="true">
                                {chapter.index}
                              </span>
                              <div>
                                <h3 className="playbook-chapter__title">{chapter.title}</h3>
                                <p className="playbook-chapter__summary">{chapter.summary}</p>
                              </div>
                            </li>
                          ))}
                        </ol>
                      </details>
                    ))}
                  {ungrouped.length > 0 && (
                    <ol className="playbook-chapters">
                      {ungrouped.map((chapter) => (
                        <li className="playbook-chapter" key={chapter.index}>
                          <span className="playbook-chapter__index" aria-hidden="true">
                            {chapter.index}
                          </span>
                          <div>
                            <h3 className="playbook-chapter__title">{chapter.title}</h3>
                            <p className="playbook-chapter__summary">{chapter.summary}</p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              ) : (
                <ol className="playbook-chapters">
                  {playbook.chapters.map((chapter) => (
                    <li className="playbook-chapter" key={chapter.index}>
                      <span className="playbook-chapter__index" aria-hidden="true">
                        {chapter.index}
                      </span>
                      <div>
                        <h3 className="playbook-chapter__title">{chapter.title}</h3>
                        <p className="playbook-chapter__summary">{chapter.summary}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </RevealSection>
        )}

        {/* ── Preview ────────────────────────────────────────── */}
        <RevealSection>
          <section className="playbook-section" aria-labelledby="pb-preview" id="preview">
            <h2 className="playbook-section__title" id="pb-preview">
              Take a look inside
            </h2>
            {playbook.resolvedPreviews.length > 0 ? (
              <PreviewGallery
                images={playbook.resolvedPreviews}
                title={playbook.title}
                productId={playbook.id}
              />
            ) : (
              <p className="playbooks-lede">
                Interior previews are on the way — the playbook is being finalized and sample
                pages will appear here before launch.
              </p>
            )}
            {playbook.resolvedSample !== "" && (
              <p className="playbook-sample">
                <TrackedDownload
                  href={playbook.resolvedSample}
                  className="playbook-card__cta playbook-card__cta--ghost"
                  productId={playbook.id}
                  file="sample"
                  label="preview-direct"
                >
                  Download the free sample chapter (PDF)
                </TrackedDownload>
              </p>
            )}
            {showLeadGen && (
              <LeadGenForm productId={playbook.id} sampleUrl={playbook.resolvedSample} />
            )}
          </section>
        </RevealSection>

        {/* ── Resources toolkit ──────────────────────────────── */}
        {resourceCount > 0 && (
          <RevealSection>
            <section className="playbook-section" aria-labelledby="pb-resources" id="resources">
              <h2 className="playbook-section__title" id="pb-resources">
                Resources toolkit
              </h2>
              <p className="playbooks-lede">
                Every resource below is included with the playbook. Worksheets marked
                “Inside the PDF” live in the book itself; separate files are delivered
                with your purchase.
              </p>
              <ul className="playbook-resources">
                {playbook.allResources.map((r) => (
                  <li className="playbook-resource" key={r.label}>
                    <div>
                      <h3>{r.label}</h3>
                      <p>{r.description}</p>
                      <p className="playbook-resource__meta">
                        <span
                          className={
                            r.inPdf
                              ? "playbook-resource__badge playbook-resource__badge--pdf"
                              : "playbook-resource__badge"
                          }
                        >
                          {r.inPdf ? "Inside the PDF" : "Separate file"}
                        </span>
                        <span>{r.format}</span>
                      </p>
                    </div>
                    {!r.inPdf && resolvedFiles.has(r.label) && r.file !== "" && (
                      <a href={r.file} className="playbook-resource__link">
                        Download
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          </RevealSection>
        )}

        {/* ── Author ─────────────────────────────────────────── */}
        <RevealSection>
          <section className="playbook-section" aria-labelledby="pb-author" id="author">
            <h2 className="playbook-section__title" id="pb-author">
              About the author
            </h2>
            <div className="playbook-author">
              {playbook.author.portrait && (
                <span className="playbook-author__portrait">
                  <Image
                    src={playbook.author.portrait}
                    alt={playbook.author.name}
                    fill
                    sizes="96px"
                    loading="lazy"
                  />
                </span>
              )}
              <div>
                <p className="playbook-author__name">{playbook.author.name}</p>
                {playbook.author.role && (
                  <p className="playbook-author__role">{playbook.author.role}</p>
                )}
                <p className="playbook-author__bio">{playbook.author.bio}</p>
              </div>
            </div>
          </section>
        </RevealSection>

        {/* ── Testimonials (verified buyers only) ────────────── */}
        {playbook.testimonials.length > 0 && (
          <RevealSection>
            <section className="playbook-section" aria-labelledby="pb-reviews">
              <h2 className="playbook-section__title" id="pb-reviews">
                What readers say
              </h2>
              <ul className="playbook-testimonials">
                {playbook.testimonials.map((t) => (
                  <li key={`${t.name}-${t.quote.slice(0, 24)}`}>
                    <blockquote>“{t.quote}”</blockquote>
                    <p>
                      {t.name}
                      {t.role !== "" ? ` — ${t.role}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          </RevealSection>
        )}

        {/* ── Pricing (single product) ───────────────────────── */}
        <RevealSection>
          <section className="playbook-section" aria-labelledby="pb-pricing" id="pricing">
            <h2 className="playbook-section__title" id="pb-pricing">
              Get the playbook
            </h2>
            <div className="playbook-pricing">
              <p className="playbook-pricing__price">
                {showPromo && <s>{regularPrice}</s>}
                {price}
              </p>
              {showPromo && pricing.promoEndsAt && (
                <p className="playbook-pricing__promo">
                  Launch price ends{" "}
                  {new Date(pricing.promoEndsAt).toLocaleDateString("en-PH", {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              )}
              {playbook.inclusions.length > 0 && (
                <ul className="playbook-list">
                  {playbook.inclusions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
              {upcoming ? (
                <div className="playbook-cta-row">
                  <span className="playbook-card__cta" aria-disabled="true">
                    {primaryCta}
                  </span>
                </div>
              ) : (
                <CheckoutForm
                  productId={playbook.id}
                  slug={playbook.slug}
                  priceLabel={`${primaryCta} — ${price}`}
                  priceValue={priceValue}
                  currency={pricing.currency}
                  ctaLabel={`Continue to secure checkout — ${price}`}
                />
              )}
              {playbook.purchaseMicrocopy && (
                <p className="playbook-hero__microcopy">{playbook.purchaseMicrocopy}</p>
              )}
            </div>
          </section>
        </RevealSection>

        {/* ── FAQ ────────────────────────────────────────────── */}
        {playbook.faqs.length > 0 && (
          <RevealSection>
            <section className="playbook-section" aria-labelledby="pb-faq" id="faq">
              <h2 className="playbook-section__title" id="pb-faq">
                Frequently asked questions
              </h2>
              <div className="playbook-faq">
                {playbook.faqs.map((faq) => (
                  <details key={faq.question}>
                    <summary>{faq.question}</summary>
                    <p>{faq.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          </RevealSection>
        )}
      </div>

      <PlaybookStickyCta
        price={price}
        ctaLabel={upcoming ? "Launching soon" : "Get Playbook"}
        disabled={upcoming}
        productId={playbook.id}
        value={priceValue}
        currency={pricing.currency}
      />
    </div>
  );
}
