'use client';

// The corner card's Publish button (docs/specs/004-interface-design/site-editor.md "Corner card"): beside Share, its
// fill says where the site stands (Thomas, 2026-12-29: "If nothing is published the Publish Button in the top right
// has no background, if its published and up to date, its green, if published but out of date, its orange"): plain
// like Share before the site is live (and when unpublished or held), green while live and up to date, amber while live
// with changes not published. The tone is the Publish panel's chip's (statusTone), its hover card says it in words,
// and the fill changes quietly (none under reduced motion). It opens the Publish sheet; while a publish runs it says so
// with a spinner.
import { HoverCard, lucideGlyph, Spinner } from '@livesites/ui';
import { lucideGlobe } from '@liveworkspace/icons/lucide';
import {
  CORNER_BTN,
  CORNER_TONE,
} from '@liveworkspace/workbench/components/chrome/EditorCornerActions';
import { useToolGate } from '@liveworkspace/workbench/components/chrome/tools-door';
import { openPublish, usePublishState } from './publish-store';
import { usePublishMode, usePublishStatus } from './usePublishStatus';
import {
  changesWords,
  pillDescription,
  pillLabel,
  readerPillWords,
  statusTone,
  type Tone,
} from './publish-words';

const GlobeIcon = lucideGlyph(lucideGlobe, 14);

// White on 700 in both themes: 5.5:1 on emerald, 5:1 on amber (AA for its 12 px label).
const FILL: Partial<Record<Tone, string>> = {
  live: 'bg-emerald-700 text-white hover:bg-emerald-800',
  pending: 'bg-amber-700 text-white hover:bg-amber-800',
};

/** `reader`: someone who may open the panel and not publish from it (a Participant). */
export function PublishPill({ reader = false }: { reader?: boolean }) {
  const reading = usePublishMode() === 'read' || reader;
  return reading ? <ReaderPill /> : <EditorPill />;
}

function EditorPill() {
  const status = usePublishStatus();
  const run = usePublishState((s) => s.run);
  const open = usePublishState((s) => s.open);
  const running = !!run && run.outcome === null;
  const changes = status?.state === 'live' ? (status.changes ?? 0) : 0;
  const label = pillLabel(running);
  const tone = statusTone(status);
  return (
    <HoverCard title="Publish" description={pillDescription(status)}>
      <button
        type="button"
        data-publish-pill=""
        data-publish-tone={tone}
        data-tour-id="publish"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={changes > 0 ? `${label}, ${changesWords(changes)} to publish` : label}
        onClick={openPublish}
        className={`${CORNER_BTN} ${FILL[tone] ?? CORNER_TONE} relative duration-short ease-out motion-reduce:transition-none`}
      >
        {/* Drawn as Share's glyph is, with no header icon slot, its label trimmed to the cap band: the filled pill
            centres its ink (optical-alignment.md). Where the card is compact the label is not drawn at all (its
            aria-label names the button), so the glyph alone centres in the square. On a phone it is sr-only, the
            class the Apps drawer's tiles undo, so the drawer's Publish tile keeps its name (corner-actions.css). */}
        {running ? <Spinner size={13} /> : <GlobeIcon />}
        <span className="text-optical-centre phone:sr-only [[data-compact]_&]:hidden">{label}</span>
      </button>
    </HoverCard>
  );
}

const DOT: Record<Tone, string> = {
  live: 'bg-emerald-500',
  pending: 'bg-amber-500',
  idle: 'bg-slate-400 dark:bg-slate-500',
  warning: 'bg-amber-500',
  error: 'bg-red-500',
};

/** The same pill to someone who only reads the panel (publishing.md "What a Participant reads"): the site's state in
 *  a word or two and a dot in its colour, in Share's plain tone, so it never looks or reads as a way to publish. */
function ReaderPill() {
  const words = readerPillWords(usePublishStatus());
  const open = usePublishState((s) => s.open);
  return (
    <HoverCard title="Site Status" description={words.description}>
      <button
        type="button"
        data-publish-pill=""
        data-publish-reader=""
        data-publish-tone={words.tone}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={words.label === 'Status' ? 'Site Status' : `Site Status, ${words.label}`}
        onClick={openPublish}
        className={`${CORNER_BTN} ${CORNER_TONE} relative`}
      >
        {/* On the globe's corner, out of the flow, so the glyph stays centred where the label is not drawn. */}
        <span className="relative flex">
          <GlobeIcon />
          <span
            aria-hidden
            className={`absolute -right-0.5 -top-0.5 size-1.5 rounded-full ${DOT[words.tone]}`}
          />
        </span>
        <span className="text-optical-centre whitespace-nowrap phone:sr-only [[data-compact]_&]:hidden">
          {words.label}
        </span>
      </button>
    </HoverCard>
  );
}

/** Publish where the site cannot publish yet: kept only in this browser (Offline), or its person a guest. The same pill
 *  in the same place, so a first-time person finds Publish where it always is; a press opens the shared gate (Sync
 *  This Site, or Sign In to Continue for a guest) that every gated tool uses (publishing.md "Who may publish"). */
export function GatedPublishPill() {
  const gate = useToolGate();
  if (!gate) return null;
  return (
    <HoverCard
      title="Publish"
      description="Put this site on the web at a free address. First it needs saving to your account."
    >
      <button
        type="button"
        data-publish-pill=""
        data-publish-gated=""
        data-tour-id="publish"
        aria-haspopup="dialog"
        aria-label="Publish"
        onClick={() => gate.open('publish')}
        className={`${CORNER_BTN} ${CORNER_TONE} relative`}
      >
        <GlobeIcon />
        <span className="text-optical-centre phone:sr-only [[data-compact]_&]:hidden">Publish</span>
      </button>
    </HoverCard>
  );
}
