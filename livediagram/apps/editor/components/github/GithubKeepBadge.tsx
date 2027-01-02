'use client';

// The badge of a diagram kept in GitHub (docs/specs/027-repositories/github-diagrams.md "In the editor"): in the
// editor's corner card, left of Share, saying where it stands (Locked, Unlocked, "Sam Is Editing", In Review, Clash, File
// Problem). A press opens its panel, loaded then. A phone has no corner card, so there it is a glyph at the bottom left,
// in line with the canvas's own controls, and the panel is a sheet. A diagram no repository keeps draws nothing.
import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { HoverCard } from '@liveworkspace/ui';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { useGithubKeep } from '@/lib/github-keep-store';
import { MARK_ICON } from './github-glyphs';
import { takeGithubPanelAsk, useGithubPanelAsk } from './github-panel-door';
import { badgeWords, type GithubTone } from './github-words';

const loadPanel = () => import('./GithubKeepPanel').then((m) => m.GithubKeepPanel);
const GithubKeepPanel = dynamic(loadPanel, { ssr: false });

const TONE: Record<GithubTone, string> = {
  neutral:
    'bg-slate-50 text-slate-700 ring-slate-200 hover:ring-slate-400 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700 dark:hover:ring-slate-500',
  brand:
    'bg-brand-50 text-brand-800 ring-brand-200 hover:ring-brand-400 dark:bg-brand-500/10 dark:text-brand-200 dark:ring-brand-500/30 dark:hover:ring-brand-400/60',
  sky: 'bg-sky-50 text-sky-800 ring-sky-200 hover:ring-sky-400 dark:bg-sky-500/10 dark:text-sky-200 dark:ring-sky-500/30 dark:hover:ring-sky-400/60',
  amber:
    'bg-amber-50 text-amber-800 ring-amber-200 hover:ring-amber-400 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/30 dark:hover:ring-amber-400/60',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200 hover:ring-rose-400 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30 dark:hover:ring-rose-400/60',
};
// The corner card's buttons' shape (EditorCornerActions' CORNER_BTN), tinted and ringed as the approval's badge is.
const CORNER =
  'relative flex h-9 min-w-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap [[data-compact]_&]:px-0';
// On a phone, one of the cluster's own buttons in size, on an opaque ground (its tint is see-through in dark).
const PHONE = 'flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl';
const PHONE_GROUND =
  'pointer-events-auto mr-auto flex shrink-0 rounded-xl bg-white shadow-md shadow-slate-900/5 dark:bg-slate-900 dark:shadow-slate-950/40';
const SHARED =
  'ring-1 ring-inset transition aria-expanded:ring-2 aria-expanded:ring-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600';

export function GithubKeepBadge({ phone = false }: { phone?: boolean }) {
  const { documentId } = useEditorContext();
  const entry = useGithubKeep(documentId);
  const button = useRef<HTMLButtonElement>(null);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const asked = useGithubPanelAsk();
  const kept = entry !== null;
  useEffect(() => {
    if (!asked || !kept || !button.current) return;
    takeGithubPanelAsk();
    setAnchor(button.current);
  }, [asked, kept]);
  if (!entry) return null;
  const words = badgeWords(entry);
  const Icon = MARK_ICON[words.mark];
  const badge = (
    <button
      ref={button}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={anchor !== null}
      aria-label={`${words.label}. Kept in GitHub`}
      data-github-badge={entry.state}
      // Its code on the way before the press.
      onPointerEnter={() => void loadPanel()}
      onFocus={() => void loadPanel()}
      onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
      className={`${phone ? PHONE : CORNER} ${SHARED} ${TONE[words.tone]}`}
    >
      <Icon size={phone ? 18 : 14} />
      {phone ? null : (
        <span className="max-w-44 truncate [[data-compact]_&]:sr-only">{words.label}</span>
      )}
    </button>
  );
  return (
    <>
      {phone ? (
        <span className={PHONE_GROUND}>{badge}</span>
      ) : (
        <HoverCard titled title={words.label} description={words.line}>
          {badge}
        </HoverCard>
      )}
      {anchor ? <GithubKeepPanel anchor={anchor} onClose={() => setAnchor(null)} /> : null}
    </>
  );
}
