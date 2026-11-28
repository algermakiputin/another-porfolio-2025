/* Chapters 1–2: what vibe coding is + picking a path. Server component. */

import { ChapterToc, DiagramZoom, PathQuiz, StepCheck } from "./islands";
import { VibeFlowDiagram } from "./diagrams";

function ChapterNav({ prev, next }: { prev?: [string, string]; next?: [string, string] }) {
  return (
    <nav className="fh-chapter-nav" aria-label="Chapter navigation">
      <span>{prev ? <a href={prev[1]}>← {prev[0]}</a> : <span />}</span>
      <span>{next ? <a href={next[1]}>{next[0]} →</a> : <span />}</span>
    </nav>
  );
}

export function GuideHero() {
  return (
    <header className="fh-hero">
      <span className="fh-kicker">Free step-by-step guide</span>
      <h1>Vibe Coding: Build a Website with Zero Programming</h1>
      <p className="fh-lead">
        For complete beginners: no coding experience needed. Describe the website you want in plain language, let AI
        build it, and follow the pictures — by Chapter 3 you can have a <strong>live website</strong>, on your phone
        or laptop.
      </p>
      <div className="fh-btn-row" style={{ justifyContent: "center" }}>
        <a className="fh-btn" href="#chapter-1">Start Chapter 1 →</a>
        <a className="fh-btn-secondary" href="/guides/vibe-coding/website-brief-template.txt" download>
          ⬇ Brief template (.txt)
        </a>
      </div>
      <div className="fh-meta-row">
        <span className="fh-meta-pill">
          ⏱ <strong>~3 hours</strong> end to end
        </span>
        <span className="fh-meta-pill">
          🌱 <strong>Beginner</strong> friendly
        </span>
        <span className="fh-meta-pill">
          💳 <strong>₱0</strong> to start
        </span>
        <span className="fh-meta-pill">
          📅 Verified: <strong>Nov 2026</strong>
        </span>
      </div>
    </header>
  );
}

export function GuideTakeaways() {
  return (
    <div className="fh-takeaways">
      <h2>📌 Key takeaways</h2>
      <ul>
        <li>
          <strong>Vibe coding</strong> means describing software in plain language while AI writes the code. You review
          the result, not the source.
        </li>
        <li>
          <strong>A first site takes one afternoon:</strong> most of the time goes to deciding what you want, not
          operating the tool.
        </li>
        <li>
          <strong>Clear input, good output:</strong> a one-paragraph brief beats ten vague prompts.
        </li>
        <li>
          Best for small sites (portfolio, menu, landing page). <strong>Read Chapter 5</strong> before trusting AI
          output with money, logins, or customer data.
        </li>
      </ul>
    </div>
  );
}

export function GuideToc() {
  return (
    <nav className="fh-toc" aria-label="Table of contents">
      <h2>📖 Chapters</h2>
      <ChapterToc />
    </nav>
  );
}

export function Chapter1() {
  return (
    <section className="fh-chapter" id="chapter-1" aria-labelledby="ch1-h">
      <h2 id="ch1-h">Chapter 1: What is vibe coding?</h2>
      <p className="fh-time">⏱ About 5 minutes · Nothing to do yet — just the mental model</p>

      <div className="fh-card">
        <h3>Say what you want, get a working page</h3>
        <p>
          Traditional web development goes: learn HTML, CSS, and JavaScript, then build. Template builders shortened
          that to: pick a theme, then fight its settings panel. <strong>Vibe coding removes the remaining gatekeeper
          </strong> — you never touch code or settings at all. You say “I want a one-page portfolio with my photo,
          three projects, and a contact button,” and the AI produces a working page.
        </p>
        <p>
          The term was coined by Andrej Karpathy in early 2025 for programming by describing intent and letting AI
          handle the implementation. Since then it has become the standard way non-developers ship small sites.
        </p>
      </div>

      <figure className="fh-diagram">
        <VibeFlowDiagram />
        <figcaption>The loop you will run in this guide: describe → AI builds → you review → publish.</figcaption>
        <DiagramZoom label="Vibe coding loop diagram">
          <VibeFlowDiagram />
        </DiagramZoom>
      </figure>

      <div className="fh-grid-2">
        <div className="fh-card">
          <h3>✅ A great fit for</h3>
          <ul>
            <li>Portfolios and resumes</li>
            <li>Landing and event pages</li>
            <li>Menus and price lists</li>
            <li>Invitations and announcements</li>
            <li>Simple business pages</li>
          </ul>
        </div>
        <div className="fh-card">
          <h3>🚫 A poor fit for</h3>
          <ul>
            <li>Logins and user accounts</li>
            <li>Payments and online stores</li>
            <li>Bookings that sync with a calendar</li>
            <li>Anything handling other people&apos;s data</li>
            <li>Complex business logic</li>
          </ul>
        </div>
      </div>

      <div className="fh-note">
        <strong>💡 The skill that matters is describing, not syntax.</strong>
        Under the hood the AI is still writing code — you just treat it as an implementation detail and judge only the
        visible result: does it look right, say the right things, and work when clicked?
      </div>

      <StepCheck id="c1">I understand the vibe coding loop and what it&apos;s good for.</StepCheck>
      <ChapterNav next={["Chapter 2", "#chapter-2"]} />
    </section>
  );
}

export function Chapter2() {
  return (
    <section className="fh-chapter" id="chapter-2" aria-labelledby="ch2-h">
      <h2 id="ch2-h">Chapter 2: Pick your path</h2>
      <p className="fh-time">⏱ About 8 minutes · Take the quiz, then commit to one path</p>

      <div className="fh-card">
        <h3>Three ways to vibe code a website</h3>
        <p>Same loop, different amounts of control. Beginners should start with Path 1.</p>
      </div>

      <div className="fh-table-scroll">
        <table className="fh-table">
          <thead>
            <tr>
              <th scope="col"> </th>
              <th scope="col">Path 1: Hosted AI builder (recommended)</th>
              <th scope="col">Path 2: Chat assistant + free hosting</th>
              <th scope="col">Path 3: Agentic coding assistant</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">How it works</th>
              <td>Type a description; the tool generates and hosts the site in one place.</td>
              <td>A chatbot writes the code; you upload the files to a free host.</td>
              <td>An AI agent reads and writes files in a real project folder itself.</td>
            </tr>
            <tr>
              <th scope="row">Coding needed</th>
              <td><span className="fh-yes">None</span></td>
              <td><span className="fh-maybe">Almost none</span> — you touch files</td>
              <td><span className="fh-no">Yes</span> — terminal + editor</td>
            </tr>
            <tr>
              <th scope="row">Control</th>
              <td>Low — limited to what the builder supports</td>
              <td>Medium — you own every file</td>
              <td>High — a real codebase</td>
            </tr>
            <tr>
              <th scope="row">First site</th>
              <td><span className="fh-yes">One afternoon</span></td>
              <td>A weekend</td>
              <td>Ongoing project</td>
            </tr>
            <tr>
              <th scope="row">Example tools</th>
              <td>Bolt, Lovable, Framer <span className="fh-src">(v0 if you lean developer)</span></td>
              <td>ChatGPT or Claude <span className="fh-src">+ a free host from our hosting guide</span></td>
              <td>Claude Code <span className="fh-src">(via Claude Pro)</span></td>
            </tr>
            <tr>
              <th scope="row">Cost to start</th>
              <td><span className="fh-yes">₱0</span> — Bolt free: 1M tokens/mo; Lovable free: 30 credits/mo; Framer free: 500 AI credits/mo</td>
              <td><span className="fh-yes">₱0</span> — both chatbots have free tiers; free hosts in our hosting guide</td>
              <td>From $20/mo — Claude Pro, includes Claude Code</td>
            </tr>
            <tr>
              <th scope="row">First paid step</th>
              <td>Framer Basic $10/mo; Bolt Pro $25/mo; Lovable Pro from $25/mo <span className="fh-src">(custom domain needs paid on all three)</span></td>
              <td>Rarely needed for a first site</td>
              <td>Max and API tiers for heavier use</td>
            </tr>
          </tbody>
        </table>
      </div>

      <PathQuiz />

      <div className="fh-card">
        <h3>📚 Sources (official pricing, Nov 2026)</h3>
        <ul className="fh-verify-list">
          <li>
            Bolt free + Pro —{" "}
            <a href="https://bolt.new/pricing">bolt.new/pricing</a>
          </li>
          <li>
            Lovable plans + credits —{" "}
            <a href="https://lovable.dev/pricing">lovable.dev/pricing</a> +{" "}
            <a href="https://docs.lovable.dev/introduction/subscription-plans">
              docs.lovable.dev…/subscription-plans
            </a>
          </li>
          <li>
            Framer plans —{" "}
            <a href="https://www.framer.com/pricing">framer.com/pricing</a>
          </li>
          <li>
            v0 plans —{" "}
            <a href="https://v0.app/pricing">v0.app/pricing</a>
          </li>
          <li>
            ChatGPT plans —{" "}
            <a href="https://chatgpt.com/pricing">chatgpt.com/pricing</a>
          </li>
          <li>
            Claude Pro + Claude Code —{" "}
            <a href="https://claude.com/pricing">claude.com/pricing</a>
          </li>
        </ul>
        <p className="fh-src">Figures checked Nov 28, 2026. Tiers change — confirm on the official page before paying.</p>
      </div>

      <div className="fh-good-box">
        <strong>🌱 If this is your first site, take Path 1.</strong>
        The rest of this guide assumes a hosted builder, but the describe → review → iterate loop in Chapter 3 works
        the same on every path.
      </div>

      <StepCheck id="c2">I picked my path (Path 1, 2, or front-page-plus-developer).</StepCheck>
      <ChapterNav prev={["Chapter 1", "#chapter-1"]} next={["Chapter 3", "#chapter-3"]} />
    </section>
  );
}
