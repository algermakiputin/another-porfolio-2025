/* Chapters 4–6: review checklist, watch-outs, FAQs + finish. Server component. */

import { CopyText, StepCheck } from "./islands";

const GUIDE_URL = "https://algermakiputin.com/guides/vibe-coding/";

function ChapterNav({ prev, next }: { prev?: [string, string]; next?: [string, string] }) {
  return (
    <nav className="fh-chapter-nav" aria-label="Chapter navigation">
      <span>{prev ? <a href={prev[1]}>← {prev[0]}</a> : <span />}</span>
      <span>{next ? <a href={next[1]}>{next[0]} →</a> : <span />}</span>
    </nav>
  );
}

function Trouble({
  symptom,
  cause,
  children,
}: {
  symptom: string;
  cause: string;
  children: React.ReactNode;
}) {
  return (
    <details className="fh-trouble">
      <summary>{symptom}</summary>
      <div className="fh-trouble-body">
        <dl>
          <div>
            <dt>Symptom</dt>
            <dd>{symptom}</dd>
          </div>
          <div>
            <dt>Likely cause</dt>
            <dd>{cause}</dd>
          </div>
        </dl>
        <div>
          <strong>How to handle it:</strong>
          {children}
        </div>
      </div>
    </details>
  );
}

export function Chapter4() {
  return (
    <section className="fh-chapter" id="chapter-4" aria-labelledby="ch4-h">
      <h2 id="ch4-h">Chapter 4: Review like a visitor</h2>
      <p className="fh-time">⏱ About 15 minutes · Check all five on your phone, then on desktop</p>

      <div className="fh-card">
        <h3>You are the quality check the AI doesn&apos;t have</h3>
        <p>
          The builder will happily publish wrong prices, dead buttons, and placeholder photos without warning you.
          Work through these five checks on the <strong>live preview</strong> — not just in the editor — and tick each
          one off.
        </p>
      </div>

      <StepCheck id="c4-s1">
        Words: every name, price, date, and claim is correct — nothing invented-sounding.
      </StepCheck>
      <StepCheck id="c4-s2">
        Links &amp; buttons: I clicked everything; each goes somewhere real, no dead ends.
      </StepCheck>
      <StepCheck id="c4-s3">
        Images: every placeholder is replaced with my own photo or a licensed image I may use.
      </StepCheck>
      <StepCheck id="c4-s4">
        Phone layout: I scrolled the whole page — no overflow, overlap, or tiny unreadable text.
      </StepCheck>
      <StepCheck id="c4-s5">
        Contact path: a stranger can reach me in one tap — I tested it myself.
      </StepCheck>

      <div className="fh-good-box">
        <strong>🧪 The friend test.</strong>
        Send the link to one friend and ask them to find your contact button. If they hesitate, that&apos;s your next
        iteration prompt.
      </div>

      <ChapterNav prev={["Chapter 3", "#chapter-3"]} next={["Chapter 5", "#chapter-5"]} />
    </section>
  );
}

export function Chapter5() {
  return (
    <section className="fh-chapter" id="chapter-5" aria-labelledby="ch5-h">
      <h2 id="ch5-h">Chapter 5: What to watch for</h2>
      <p className="fh-time">⏱ About 10 minutes · Four traps, each with a way out</p>

      <Trouble
        symptom="The site states facts about my business that aren't true"
        cause="AI writes confident-sounding text even when it invents details like prices, addresses, or testimonials."
      >
        <ol>
          <li>Read every sentence on the live site as if a customer will screenshot it.</li>
          <li>Delete or correct anything you didn&apos;t provide — especially numbers and claims.</li>
          <li>Re-prompt with the correct facts pasted in, so future regenerations keep them.</li>
        </ol>
      </Trouble>

      <Trouble
        symptom="A feature I need is suddenly behind a paywall"
        cause="Builder branding, custom domains, and usage caps sit on paid tiers — and you only discover them mid-project. Concretely: Bolt free keeps Bolt branding and has no custom domains (both need Pro, $25/mo); Framer free has no custom domain (Basic, $10/mo, adds it); Lovable free has no custom domains (Pro, from $25/mo, adds them)."
      >
        <ol>
          <li>Before committing, open your tool&apos;s pricing page (linked in Chapter 2) and find three rows: branding, custom domain, usage cap.</li>
          <li>Decide what the site is worth to you before committing real content to the platform.</li>
          <li>Keep your text and images in your own files, so switching builders later is cheap.</li>
        </ol>
      </Trouble>

      <Trouble
        symptom="I pasted something private into the AI and now I'm worried"
        cause="Anything typed into a tool you don't control should be treated as shared."
      >
        <ol>
          <li>Never paste passwords, API keys, customer data, or unreleased business details.</li>
          <li>If you already did: rotate the secret (change the password, revoke the key) immediately.</li>
          <li>Rule of thumb: if you wouldn&apos;t post it publicly, don&apos;t paste it into the tool.</li>
        </ol>
      </Trouble>

      <Trouble
        symptom="My site needs logins, payments, or customer data"
        cause="Prompting alone can't guarantee reviewed code, backups, and security practices."
      >
        <ol>
          <li>Keep the vibe-coded page as the front door (landing, portfolio, menu).</li>
          <li>Have a developer build the rooms behind it — logins, payments, bookings.</li>
          <li>Bring your vibe-coded draft to the developer: it&apos;s an excellent spec that makes their job faster and cheaper.</li>
        </ol>
      </Trouble>

      <div className="fh-warn">
        <strong>⚠️ You own the content, including its mistakes.</strong>
        Typos, wrong prices, and unlicensed images are your responsibility once published, no matter which tool
        produced them. Proofread on the live site, not just in the editor.
      </div>

      <StepCheck id="c5">I know the four traps and what to do about each.</StepCheck>
      <ChapterNav prev={["Chapter 4", "#chapter-4"]} next={["Chapter 6", "#chapter-6"]} />
    </section>
  );
}

export function Chapter6() {
  return (
    <section className="fh-chapter" id="chapter-6" aria-labelledby="ch6-h">
      <h2 id="ch6-h">Chapter 6: FAQs, finish &amp; share</h2>
      <p className="fh-time">⏱ About 5 minutes · Check your progress above — 100% yet?</p>

      <div className="fh-good-box">
        <strong>🎓 You finished the guide!</strong>
        If you followed Chapters 1–4, you have a live website built from your own words. That puts the “I can&apos;t
        build websites” story behind you for good.
      </div>

      <div className="fh-card fh-faq">
        <h3>❓ Frequently asked questions</h3>
        <details className="fh-trouble" open>
          <summary>Do I need to learn any programming to vibe code a website?</summary>
          <div className="fh-trouble-body">
            <p>
              No. You need to describe what you want clearly, review the result carefully, and iterate in small steps.
              Those are communication skills, not coding skills.
            </p>
          </div>
        </details>
        <details className="fh-trouble">
          <summary>How long does a first vibe-coded site take?</summary>
          <div className="fh-trouble-body">
            <p>
              A one-page portfolio or landing page typically takes one afternoon: under an hour of tool time plus
              deciding on your content. Most of the clock goes to writing your brief and reviewing output.
            </p>
          </div>
        </details>
        <details className="fh-trouble">
          <summary>Which AI website builder should I use?</summary>
          <div className="fh-trouble-body">
            <p>
              Shortlist for beginners: <strong>Bolt</strong> (most generous free tier — 1M tokens a month with
              hosting; Pro $25/mo), <strong>Lovable</strong> (30 free build credits a month; Pro from $25/mo), or{" "}
              <strong>Framer</strong> (500 free AI credits a month; Basic $10/mo with a custom domain). All three
              start at $0 — try two with the same Chapter 3 brief and keep the one whose first draft needs fewer
              fixes. Figures checked Nov 28, 2026 — confirm on the official pricing pages linked in Chapter 2.
            </p>
          </div>
        </details>
        <details className="fh-trouble">
          <summary>How much does a vibe-coded site really cost?</summary>
          <div className="fh-trouble-body">
            <p>
              $0 to build and publish on a free subdomain. The two things that cost money later: a custom domain (a
              small yearly registrar fee — check any registrar, promos change often) and a paid builder tier if you
              outgrow the free credits or want builder branding removed (Framer Basic $10/mo; Bolt Pro $25/mo;
              Lovable Pro from $25/mo — all checked Nov 28, 2026).
            </p>
          </div>
        </details>
        <details className="fh-trouble">
          <summary>Is a vibe-coded site good enough for a real business?</summary>
          <div className="fh-trouble-body">
            <p>
              For a brochure-style presence — portfolio, menu, services page — yes, provided you review everything and
              use your own content. For payments, accounts, or customer data, treat the vibe-coded page as the front
              door and have a developer build the rooms behind it.
            </p>
          </div>
        </details>
        <details className="fh-trouble">
          <summary>What should I never paste into an AI builder?</summary>
          <div className="fh-trouble-body">
            <p>
              Passwords, API keys, private customer data, unreleased business details, and anyone else&apos;s
              copyrighted text or images. If you wouldn&apos;t post it publicly, don&apos;t paste it into a tool you
              don&apos;t control.
            </p>
          </div>
        </details>
        <details className="fh-trouble">
          <summary>When should I hire a developer instead?</summary>
          <div className="fh-trouble-body">
            <p>
              When the site handles money, logins, or other people&apos;s data; when you need behavior the builder
              can&apos;t express in words; or when five-plus iterations still feel wrong. Bring your vibe-coded draft —
              it makes the developer&apos;s job faster and cheaper.
            </p>
          </div>
        </details>
      </div>

      <div className="fh-card">
        <h3>🔗 Share this guide</h3>
        <p>One link — send it to a friend who keeps saying “I wish I had a website”:</p>
        <p>
          <code>{GUIDE_URL}</code>
        </p>
        <div className="fh-btn-row">
          <CopyText text={GUIDE_URL} label="Copy the link" />
          <a
            className="fh-btn-secondary"
            href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(GUIDE_URL)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Share on Facebook
          </a>
        </div>
      </div>

      <div className="fh-card">
        <h3>📚 Keep learning</h3>
        <ul>
          <li>
            <a href="/guides/free-hosting/">Free hosting guide</a> — publish a site you built as files (Path 2),
            still ₱0.
          </li>
          <li>
            <a href="/blog/agentic-coding-claude-write-edit-execute/">Agentic coding with Claude</a> — how developers
            turn this same idea into agents that read, write, and run code.
          </li>
          <li>
            <a href="/blog/seo-new-website-30-day-results/">30 days of SEO on a new site</a> — what to do after your
            new site goes live so people find it.
          </li>
        </ul>
      </div>

      <div className="fh-author">
        <span className="fh-avatar" aria-hidden="true">
          A
        </span>
        <div>
          <strong>Written by Alger Makiputin</strong>
          <br />
          <span style={{ color: "var(--fh-muted)", fontSize: "0.9rem" }}>
            Product Engineer (React, TypeScript, mobile &amp; web) — writing practical guides so beginners can ship
            real websites. Questions? Reply on the video or send a message.
          </span>
        </div>
      </div>

      <div className="fh-footer-cta">
        <h3 style={{ marginTop: 0 }}>Want a site beyond what prompting can reach?</h3>
        <p style={{ color: "var(--fh-muted)" }}>
          Logins, payments, custom features — bring your vibe-coded draft and let&apos;s scope the developer-built
          version.
        </p>
        <div className="fh-btn-row" style={{ justifyContent: "center" }}>
          <a className="fh-btn" href="/contact/">
            Get in touch →
          </a>
          <a className="fh-btn-secondary" href="/blog/">
            Read the blog
          </a>
        </div>
      </div>

      <StepCheck id="c6">I finished the whole guide — my site is live!</StepCheck>
      <ChapterNav prev={["Chapter 5", "#chapter-5"]} next={["Back to top ↑", "#chapter-1"]} />
    </section>
  );
}
