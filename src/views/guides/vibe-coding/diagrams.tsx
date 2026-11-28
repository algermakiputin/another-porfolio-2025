/* Vibe Coding Guide — concept diagrams. Server component (pure SVG). */

export function VibeFlowDiagram() {
  const ink = "#0f172a";
  const muted = "#475569";
  const blue = "#2457e6";
  const purple = "#7c3aed";
  const paper = "#ffffff";
  const wash = "#eef2ff";
  const font = "system-ui, -apple-system, Segoe UI, sans-serif";

  const box = (x: number, y: number, w: number, title: string, sub: string, hl: boolean) => (
    <g key={title}>
      <rect
        x={x}
        y={y}
        width={w}
        height={104}
        rx={14}
        fill={hl ? wash : paper}
        stroke={hl ? blue : "#cbd5e1"}
        strokeWidth={hl ? 3 : 2}
      />
      <text x={x + w / 2} y={y + 42} textAnchor="middle" fontFamily={font} fontSize={21} fontWeight={800} fill={ink}>
        {title}
      </text>
      <text x={x + w / 2} y={y + 70} textAnchor="middle" fontFamily={font} fontSize={15} fill={muted}>
        {sub}
      </text>
    </g>
  );

  const arrow = (x1: number, x2: number, y: number, key: string) => (
    <g key={key} stroke={blue} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <line x1={x1} y1={y} x2={x2} y2={y} />
      <path d={`M${x2 - 11} ${y - 7} L${x2} ${y} L${x2 - 11} ${y + 7}`} />
    </g>
  );

  return (
    <svg viewBox="0 0 760 330" role="img" aria-labelledby="vibe-flow-title vibe-flow-desc">
      <title id="vibe-flow-title">The vibe coding loop</title>
      <desc id="vibe-flow-desc">
        Four steps in a row: describe the site, AI builds it, you review the result, then publish. An iterate arrow
        loops from review back to describe.
      </desc>
      {box(8, 60, 164, "Describe", "plain words", false)}
      {box(200, 60, 164, "AI builds", "code + design", true)}
      {box(392, 60, 164, "You review", "like a visitor", false)}
      {box(584, 60, 168, "Publish", "one button", false)}
      {arrow(172, 200, 112, "a1")}
      {arrow(364, 392, 112, "a2")}
      {arrow(556, 584, 112, "a3")}
      <g stroke={purple} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="8 6">
        <path d="M474 164 V236 H120 V176" />
        <path d="M109 187 L120 164 L131 187" />
      </g>
      <text x={297} y={228} textAnchor="middle" fontFamily={font} fontSize={16} fontWeight={800} fill={purple}>
        iterate in words until it looks right
      </text>
      <text x={8} y={30} fontFamily={font} fontSize={17} fontWeight={800} fill={ink}>
        The vibe coding loop — you never touch code
      </text>
      <text x={8} y={300} fontFamily={font} fontSize={14} fill={muted}>
        Your job moves from implementation to judgment: describe clearly, review carefully.
      </text>
    </svg>
  );
}
