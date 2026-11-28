/* Chapter 3: the full build tutorial. Server component. */

import { readFileSync } from "fs";
import { join } from "path";
import { CodeBlock, StepCheck } from "./islands";

function ChapterNav({ prev, next }: { prev?: [string, string]; next?: [string, string] }) {
  return (
    <nav className="fh-chapter-nav" aria-label="Chapter navigation">
      <span>{prev ? <a href={prev[1]}>← {prev[0]}</a> : <span />}</span>
      <span>{next ? <a href={next[1]}>{next[0]} →</a> : <span />}</span>
    </nav>
  );
}

function readTemplate(name: string): string {
  try {
    return readFileSync(join(process.cwd(), "public", "guides", "vibe-coding", name), "utf-8").trim();
  } catch {
    return "";
  }
}

const GENERATE_PROMPT = `Build a website from this brief. Use placeholder images I can replace
later, write real section text (not lorem ipsum), and make it look good
on phones.

Brief: <paste your brief here>`;

const ITERATE_PROMPTS = `On the hero section, change the headline to "Maya Santos — Graphic
Designer in Davao City".

Make all body text slightly larger on mobile; it is hard to read.

Replace the second project image with an abstract orange pattern.

The contact button opens a blank page. Make it open an email draft to
hello@example.com instead.`;

export function Chapter3() {
  const brief = readTemplate("website-brief-template.txt");
  return (
    <section className="fh-chapter" id="chapter-3" aria-labelledby="ch3-h">
      <h2 id="ch3-h">Chapter 3: Build your first site</h2>
      <p className="fh-time">⏱ About 2 hours · Includes account setup (Step 0)</p>

      <div className="fh-note">
        <strong>💡 Worked example: Maya&apos;s portfolio.</strong>
        Every step below uses the same example — a one-page portfolio for Maya, a freelance graphic designer. Swap in
        your own details as you go.
      </div>

      <div className="fh-step">
        <div className="fh-step-head">
          <span className="fh-step-num">0</span>
          <h3>Create your free account (10 min)</h3>
        </div>
        <p>
          Everything in this chapter starts free. Pick one builder to follow along — you can try the others later
          with the same brief:
        </p>
        <ul>
          <li>
            <strong>Bolt</strong> (default pick — most generous free tier): sign up at{" "}
            <a href="https://bolt.new">bolt.new</a>. Free gives 300K tokens a day (1M a month) plus hosting, so a
            first site won&apos;t touch the cap. Custom domains and branding removal need Pro ($25/mo).
          </li>
          <li>
            <strong>Lovable</strong>: sign up at <a href="https://lovable.dev">lovable.dev</a>. Free gives 5 build
            credits a day (30 a month) — enough for one small site if you prompt carefully. Custom domains need Pro
            (from $25/mo).
          </li>
          <li>
            <strong>Framer</strong>: sign up at <a href="https://www.framer.com">framer.com</a>. Free gives 500 AI
            credits a month on a Framer subdomain. Custom domains start at Basic ($10/mo).
          </li>
        </ul>
        <p>
          On Path 2 instead? Create free accounts at <a href="https://chatgpt.com">ChatGPT</a> and{" "}
          <a href="https://claude.com">Claude</a>, then come back — publishing is covered by the{" "}
          <a href="/guides/free-hosting/">free-hosting guide</a>.
        </p>
        <StepCheck id="c3-s0">I have a free account and know my free-tier cap.</StepCheck>
      </div>

      <div className="fh-step">
        <div className="fh-step-head">
          <span className="fh-step-num">1</span>
          <h3>Write a one-paragraph brief (15 min)</h3>
        </div>
        <p>
          The AI can only build what you describe, so spend ten minutes writing a short brief <em>before</em> you open
          the tool. Cover four things: who the site is for, what sections it needs, how it should look and feel, and
          what content goes in it.
        </p>
        {brief ? <CodeBlock title="website-brief-template.txt — copy and fill in" code={brief} /> : null}
        <div className="fh-btn-row">
          <a className="fh-btn-secondary" href="/guides/vibe-coding/website-brief-template.txt" download>
            ⬇ Download the template
          </a>
        </div>
        <p>
          Notice what the brief does <em>not</em> contain: no color codes, no font names, no layout jargon. Plain
          words are enough. If you cannot describe a section in one sentence, cut it — you can add it later.
        </p>
        <StepCheck id="c3-s1">My brief covers audience, sections, style, and content.</StepCheck>
      </div>

      <div className="fh-step">
        <div className="fh-step-head">
          <span className="fh-step-num">2</span>
          <h3>Generate the first version (10 min)</h3>
        </div>
        <p>Paste your brief into the builder&apos;s prompt box with a short instruction in front:</p>
        <CodeBlock title="First-generation prompt" code={GENERATE_PROMPT} />
        <p>Two details in that prompt earn their place:</p>
        <ul>
          <li>
            <strong>“Placeholder images I can replace later”</strong> stops the AI from generating fixed images you
            cannot easily swap.
          </li>
          <li>
            <strong>“Real section text, not lorem ipsum”</strong> stops it from shipping filler Latin you might forget
            to replace.
          </li>
        </ul>
        <div className="fh-note">
          <strong>💡 Expect 70%, not 100%.</strong>
          The text will be close but generic, and something visual will be slightly off. That is normal — generation
          gets you most of the way in minutes, and iteration covers the rest.
        </div>
        <StepCheck id="c3-s2">I generated a first draft and skimmed it on desktop and phone.</StepCheck>
      </div>

      <div className="fh-step">
        <div className="fh-step-head">
          <span className="fh-step-num">3</span>
          <h3>Review it once, quickly (20 min)</h3>
        </div>
        <p>
          Open the preview on your <strong>phone first</strong>, since most visitors will arrive on one. Write down
          every issue as a plain sentence — that list becomes your iteration plan. (Chapter 4 has the full checklist;
          for now, capture the obvious: wrong words, dead buttons, placeholders, broken mobile layout.)
        </p>
        <StepCheck id="c3-s3">I have a written list of issues, in plain sentences.</StepCheck>
      </div>

      <div className="fh-step">
        <div className="fh-step-head">
          <span className="fh-step-num">4</span>
          <h3>Iterate with one change per prompt (45 min)</h3>
        </div>
        <p>Fix issues one at a time, smallest first. Each prompt names the exact element and the exact change:</p>
        <CodeBlock title="Example follow-up prompts (send one at a time)" code={ITERATE_PROMPTS} />
        <p>One change per prompt for a practical reason: when something breaks, you know exactly which prompt broke it
          and can ask to undo just that change. Stacked mega-prompts (“make it better, add pricing, change colors, fix
          mobile”) produce stacked surprises that are hard to untangle.
        </p>
        <div className="fh-warn">
          <strong>⚠️ Past five rounds and still unhappy?</strong>
          Stop patching. It is faster to regenerate from a sharper brief than to keep fixing a design you never liked.
        </div>
        <StepCheck id="c3-s4">I fixed my issues one prompt at a time (2–3 rounds is typical).</StepCheck>
      </div>

      <div className="fh-step">
        <div className="fh-step-head">
          <span className="fh-step-num">5</span>
          <h3>Publish it (10 min)</h3>
        </div>
        <p>Publishing on a hosted builder is usually one button. Before you press it, decide two things:</p>
        <ul>
          <li>
            <strong>Address:</strong> start with the free subdomain the builder gives you. Buy a custom domain later,
            once the site has proven useful.
          </li>
          <li>
            <strong>Visibility:</strong> check for a search-engine or “private vs public” setting. A portfolio should
            be public; a wedding invitation probably should not be.
          </li>
        </ul>
        <p>
          After publishing, open the live link on your phone <strong>and</strong> in a different browser than the one
          you built in. Caches and logged-in sessions hide real problems — a fresh visitor&apos;s view is the one that
          counts.
        </p>
        <StepCheck id="c3-s5">My site is live, and I checked it in a fresh browser.</StepCheck>
      </div>

      <ChapterNav prev={["Chapter 2", "#chapter-2"]} next={["Chapter 4", "#chapter-4"]} />
    </section>
  );
}
