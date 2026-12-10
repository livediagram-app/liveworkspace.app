// The Build with CLI page's picture (liveworkspace/docs/specs/010-site/site.md "Build with CLI and Web Extension"): a
// terminal running the CLI. Drawn in the page, still, decorative: one accessible name on the frame, the lines hidden.

const LINES: { kind: 'in' | 'out' | 'ok'; text: string }[] = [
  { kind: 'in', text: 'npm install -g liveworkspace' },
  { kind: 'in', text: 'liveworkspace auth login' },
  { kind: 'ok', text: 'You’re signed in, in every app' },
  { kind: 'in', text: 'liveplanner project create "Sprint 14" --template kanban' },
  { kind: 'in', text: 'livediagram pull "Shop" --to docs --svg' },
  { kind: 'out', text: 'docs/shop.livediagram.json, plus an SVG per tab' },
];

export function TerminalArt() {
  return (
    <figure
      aria-label="A terminal: installing the CLI, signing in once, making a plan and pulling a diagram to files"
      className="w-full max-w-[34rem]"
    >
      <div
        aria-hidden
        className="overflow-hidden rounded-2xl bg-slate-900 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.6)] ring-1 ring-slate-900/10 dark:bg-slate-950 dark:ring-white/10"
      >
        <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-2.5">
          <span className="size-2.5 rounded-full bg-slate-600" />
          <span className="size-2.5 rounded-full bg-slate-600" />
          <span className="size-2.5 rounded-full bg-slate-600" />
          <span className="ml-3 font-mono text-xs text-slate-400">Terminal</span>
        </div>
        <div className="space-y-1.5 px-4 py-4 font-mono text-[12.5px] leading-relaxed">
          {LINES.map((line, i) => (
            <p key={i} className="truncate">
              {line.kind === 'in' ? (
                <>
                  <span className="text-emerald-400">$ </span>
                  <span className="text-slate-100">{line.text}</span>
                </>
              ) : line.kind === 'ok' ? (
                <span className="text-emerald-300">✓ {line.text}</span>
              ) : (
                <span className="text-slate-400">{line.text}</span>
              )}
            </p>
          ))}
        </div>
      </div>
    </figure>
  );
}
