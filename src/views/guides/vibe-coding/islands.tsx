"use client";

/* Vibe Coding Guide — interactive islands: progress, checklists, copy buttons,
   path quiz, and diagram lightbox. No dependencies.
   Own localStorage namespace so progress never mixes with other guides. */

import { useCallback, useEffect, useRef, useState } from "react";

const STORAGE_KEY = "vc-guide-progress-v1";
const EVENT = "vc-progress-changed";

export type ChapterMeta = { id: string; num: string; title: string; time: string; anchor: string };

export const CHAPTERS: ChapterMeta[] = [
  { id: "c1", num: "1", title: "What is vibe coding?", time: "5 min", anchor: "#chapter-1" },
  { id: "c2", num: "2", title: "Pick your path", time: "8 min", anchor: "#chapter-2" },
  { id: "c3", num: "3", title: "Build your first site", time: "2 hours", anchor: "#chapter-3" },
  { id: "c4", num: "4", title: "Review like a visitor", time: "15 min", anchor: "#chapter-4" },
  { id: "c5", num: "5", title: "What to watch for", time: "10 min", anchor: "#chapter-5" },
  { id: "c6", num: "6", title: "FAQs, finish & share", time: "5 min", anchor: "#chapter-6" },
];

/** Every checkable item in the guide. Progress = checked / total. */
export const ALL_STEPS: string[] = [
  "c1",
  "c2",
  "c3-s0",
  "c3-s1",
  "c3-s2",
  "c3-s3",
  "c3-s4",
  "c3-s5",
  "c4-s1",
  "c4-s2",
  "c4-s3",
  "c4-s4",
  "c4-s5",
  "c5",
  "c6",
];

function readStored(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function useGuideProgress() {
  const [done, setDone] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setDone(readStored());
    setReady(true);
    const sync = () => setDone(readStored());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const toggle = useCallback((id: string) => {
    setDone((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* Storage full or blocked: progress just won't persist. */
      }
      window.dispatchEvent(new Event(EVENT));
      return next;
    });
  }, []);

  return { done, ready, toggle, total: ALL_STEPS.length };
}

/** Sticky completion bar. Rendered once near the top of the guide. */
export function GuideProgress() {
  const { done, ready } = useGuideProgress();
  const pct = Math.round((done.length / ALL_STEPS.length) * 100);
  return (
    <div className="fh-progress" role="status" aria-label="Guide progress">
      <div className="fh-progress-track">
        <div className="fh-progress-fill" style={{ width: ready ? `${pct}%` : "0%" }} />
      </div>
      <div className="fh-progress-label">
        {ready ? `${done.length} / ${ALL_STEPS.length} steps done (${pct}%) — auto-saved on your device` : "Loading progress…"}
      </div>
    </div>
  );
}

/** A single mark-as-complete checkbox. */
export function StepCheck({ id, children }: { id: string; children: React.ReactNode }) {
  const { done, toggle } = useGuideProgress();
  const checked = done.includes(id);
  return (
    <label className={`fh-check${checked ? " fh-checked" : ""}`}>
      <input type="checkbox" checked={checked} onChange={() => toggle(id)} />
      <span>{children}</span>
    </label>
  );
}

/** Table of contents with per-chapter completion dots. */
export function ChapterToc() {
  const { done } = useGuideProgress();
  return (
    <ol>
      {CHAPTERS.map((c) => (
        <li key={c.id}>
          <a href={c.anchor} className={done.includes(c.id) ? "fh-done" : undefined}>
            <span className="fh-ch-num">{done.includes(c.id) ? "✓" : c.num}</span>
            <span>{c.title}</span>
            <span className="fh-ch-time">{c.time}</span>
          </a>
        </li>
      ))}
    </ol>
  );
}

/** Code snippet with a copy button. */
export function CodeBlock({ title, code }: { title: string; code: string }) {
  const [label, setLabel] = useState("Copy");
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    []
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setLabel("Copied ✓");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setLabel("Copy"), 2000);
  };

  return (
    <div className="fh-code">
      <div className="fh-code-head">
        <span>{title}</span>
        <button type="button" className="fh-copy-btn" onClick={copy}>
          {label}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

/** Small inline copy button for links and template texts. */
export function CopyText({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setDone(true);
    window.setTimeout(() => setDone(false), 2000);
  };
  return (
    <button type="button" className="fh-copy-btn" onClick={copy}>
      {done ? "Copied ✓" : label}
    </button>
  );
}

/** Tap a diagram to open it bigger. Uses the native dialog element. */
export function DiagramZoom({ label, children }: { label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="fh-zoom-btn" onClick={() => ref.current?.showModal()} aria-label={`${label} — enlarge`}>
        🔍 Enlarge diagram
      </button>
      <dialog
        ref={ref}
        className="fh-lightbox"
        aria-label={label}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
      >
        {children}
        <button type="button" className="fh-lightbox-close" onClick={() => ref.current?.close()}>
          Close
        </button>
      </dialog>
    </>
  );
}

type QuizState = { exp: string; goal: string; time: string };

function recommend(q: QuizState) {
  if (q.goal === "app") {
    return {
      name: "Path 1 for the front page + a developer for the app",
      chapter: "Chapter 3 for the landing page, then Chapter 5",
      why: "Logins, payments, and customer data need reviewed code, backups, and security practices that prompting alone can't guarantee. Vibe code the public page yourself on a free tier (Bolt, Lovable, or Framer — see the comparison table), and have a developer build the parts behind it.",
      alt: "On a tight budget? Ship the vibe-coded page first and add the app features as phase two. A Claude Pro subscription ($20/mo) includes Claude Code if you want to try the agent yourself.",
    };
  }
  if (q.exp === "yes" && q.time !== "today") {
    return {
      name: "Path 2 — ChatGPT or Claude + free hosting",
      chapter: "Chapter 3, then the free-hosting guide",
      why: "You've touched files before and you're not rushing, so the extra control is worth it: generate the code in ChatGPT or Claude (both have free tiers), preview it, and publish on a free host. More steps than Path 1, but you own every file.",
      alt: "In a hurry after all? Path 1 gets the same page live faster — you can rebuild it as Path 2 later.",
    };
  }
  return {
    name: "Path 1 — hosted AI builder (Bolt, Lovable, or Framer)",
    chapter: "Chapter 3",
    why: "Describe the site, review the result, publish in the same tool — no files, no terminal, no setup. All three start free: Bolt gives 1M tokens a month, Lovable 30 build credits, Framer 500 AI credits. For a first site it gets you from idea to a live link in one afternoon.",
    alt: "Curious how the code looks? Rebuild the same page as Path 2 for your second project.",
  };
}

/** "Which path fits you?" recommendation selector. */
export function PathQuiz() {
  const [q, setQ] = useState<QuizState>({ exp: "", goal: "", time: "" });
  const set = (k: keyof QuizState, v: string) => setQ((p) => ({ ...p, [k]: v }));
  const complete = q.exp !== "" && q.goal !== "" && q.time !== "";
  const rec = complete ? recommend(q) : null;

  return (
    <div className="fh-quiz" id="quiz">
      <h3 style={{ marginTop: 0 }}>Which path fits you?</h3>
      <p style={{ marginTop: 0 }}>Answer 3 questions to get a recommendation.</p>
      <fieldset>
        <legend>1. Have you ever edited website code or files?</legend>
        {[
          ["no", "Never — I want zero code"],
          ["little", "A little — I can follow file instructions"],
          ["yes", "Yes — I'm comfortable with files and folders"],
        ].map(([v, label]) => (
          <label key={v}>
            <input type="radio" name="q-exp" value={v} checked={q.exp === v} onChange={() => set("exp", v)} />
            {label}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>2. What are you building?</legend>
        {[
          ["simple", "One simple page — portfolio, menu, landing, invitation"],
          ["custom", "A custom site — specific design, several pages"],
          ["app", "App features — logins, payments, bookings, customer data"],
        ].map(([v, label]) => (
          <label key={v}>
            <input type="radio" name="q-goal" value={v} checked={q.goal === v} onChange={() => set("goal", v)} />
            {label}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>3. How much time do you have?</legend>
        {[
          ["today", "Today — I want a live link this afternoon"],
          ["weekend", "This weekend — I can spend a few sessions"],
          ["ongoing", "Ongoing — this is a longer project"],
        ].map(([v, label]) => (
          <label key={v}>
            <input type="radio" name="q-time" value={v} checked={q.time === v} onChange={() => set("time", v)} />
            {label}
          </label>
        ))}
      </fieldset>
      {rec && (
        <div className="fh-quiz-result" role="status">
          <h4>🎯 For you: {rec.name}</h4>
          <p>
            <strong>Why?</strong> {rec.why}
          </p>
          <p>
            <strong>Next step:</strong> go to <strong>{rec.chapter}</strong>.
          </p>
          <p style={{ marginBottom: 0 }}>
            <strong>Also fine:</strong> {rec.alt}
          </p>
        </div>
      )}
      {complete && (
        <button type="button" className="fh-quiz-reset" onClick={() => setQ({ exp: "", goal: "", time: "" })}>
          Retake the quiz
        </button>
      )}
    </div>
  );
}
