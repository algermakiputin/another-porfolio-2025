import Link from "next/link";
import Image from "next/image";
import type { PlaybookMeta } from "../../types/PlaybookType";
import { formatPrice } from "../../lib/playbooks";
import RevealSection from "../../components/ui/RevealSection";
import "./playbook.css";

function BookCard({ playbook }: { playbook: PlaybookMeta }) {
  const { pricing } = playbook;
  const showPromo = pricing.promoActive && pricing.launch > 0;
  const upcoming = playbook.availability === "upcoming";

  return (
    <article className="playbook-card">
      <Link
        href={`/playbooks/${playbook.slug}`}
        className={
          playbook.resolvedCover
            ? "playbook-card__cover"
            : "playbook-card__cover playbook-card__cover--empty"
        }
        aria-label={`${playbook.title} — view details`}
      >
        {playbook.resolvedCover ? (
          <Image
            src={playbook.resolvedCover}
            alt={`${playbook.title} cover`}
            fill
            sizes="(min-width: 1024px) 340px, (min-width: 640px) 50vw, 100vw"
            loading="lazy"
          />
        ) : (
          <span aria-hidden="true">{playbook.title}</span>
        )}
      </Link>

      <div className="playbook-card__body">
        <div className="playbook-card__meta-row">
          <p className="playbook-card__category">{playbook.category}</p>
          <span
            className={
              upcoming
                ? "playbook-card__status playbook-card__status--upcoming"
                : "playbook-card__status"
            }
          >
            {upcoming ? "Coming soon" : "Available now"}
          </span>
        </div>

        <h3 className="playbook-card__title">{playbook.title}</h3>
        <p className="playbook-card__subtitle">{playbook.subtitle}</p>

        <div className="playbook-card__foot">
          <p className="playbook-card__price">
            {showPromo && <s>{formatPrice(pricing.regular, pricing.currency)}</s>}
            {formatPrice(
              showPromo ? pricing.launch : pricing.regular,
              pricing.currency
            )}
          </p>
          <Link
            href={`/playbooks/${playbook.slug}`}
            className="playbook-card__cta"
          >
            {upcoming ? "Preview" : "View playbook"}
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function PlaybooksIndex({
  playbooks,
}: {
  playbooks: PlaybookMeta[];
}) {
  return (
    <div className="playbooks">
      <header className="playbooks-hero">
        <p className="playbooks-kicker">Playbooks</p>
        <h1 className="playbooks-title">Practical guides, bound for action</h1>
        <p className="playbooks-lede">
          Premium, beginner-friendly playbooks with worksheets and templates —
          written from real experience, priced for Filipinos.
        </p>
      </header>

      <div className="playbooks__inner">
        {playbooks.length === 0 ? (
          <p className="playbooks-lede" style={{ textAlign: "center" }}>
            The first playbook is on its way — check back soon.
          </p>
        ) : (
          <div className="playbooks-shelf" role="list">
            {playbooks.map((playbook, i) => (
              <RevealSection key={playbook.slug} delay={Math.min(i, 5) * 80}>
                <div role="listitem">
                  <BookCard playbook={playbook} />
                </div>
              </RevealSection>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
