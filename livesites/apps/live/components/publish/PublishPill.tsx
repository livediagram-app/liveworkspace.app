'use client';

// The corner card's Publish pill (docs/specs/040-publishing/publishing.md "The Publish panel"): beside Share, filled in
// the brand colour once the site is live and plain before, as Share and Copy are full-height corner actions. It opens the Publish sheet; while a publish
// runs it says so with a spinner, and a small dot marks changes waiting to go live.
import { HoverCard, lucideGlyph, Spinner } from '@livesites/ui';
import { lucideGlobe } from '@liveworkspace/icons/lucide';
import {
  CORNER_BTN,
  CORNER_ON,
  CORNER_TONE,
} from '@liveworkspace/workbench/components/chrome/EditorCornerActions';
import { useToolGate } from '@liveworkspace/workbench/components/chrome/tools-door';
import { openPublish, usePublishState } from './publish-store';
import { usePublishStatus } from './usePublishStatus';
import { changesWords, pillDescription, pillLabel } from './publish-words';

const GlobeIcon = lucideGlyph(lucideGlobe, 14);

export function PublishPill() {
  const status = usePublishStatus();
  const run = usePublishState((s) => s.run);
  const open = usePublishState((s) => s.open);
  const running = !!run && run.outcome === null;
  const changes = status?.state === 'live' ? (status.changes ?? 0) : 0;
  const label = pillLabel(running);
  // Filled only while the site is live, so the fill says it is published; before that it is a plain corner action
  // like Share, the same padding and gaps as its neighbours.
  const live = status?.state === 'live';
  return (
    <HoverCard title="Publish" description={pillDescription(status)}>
      <button
        type="button"
        data-publish-pill=""
        data-tour-id="publish"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={changes > 0 ? `${label}, ${changesWords(changes)} to publish` : label}
        onClick={openPublish}
        className={`${CORNER_BTN} ${live ? CORNER_ON : CORNER_TONE} relative`}
      >
        {/* Drawn as Share's glyph is, with no header icon slot, its label trimmed to the cap band: the filled pill
            centres its ink (optical-alignment.md). Where the card is compact the label is not drawn at all (its
            aria-label names the button), so the glyph alone centres in the square. On a phone it is sr-only, the
            class the Apps drawer's tiles undo, so the drawer's Publish tile keeps its name (corner-actions.css). */}
        {running ? <Spinner size={13} /> : <GlobeIcon />}
        <span className="text-optical-centre phone:sr-only [[data-compact]_&]:hidden">{label}</span>
        {changes > 0 && !running ? (
          <span
            aria-hidden
            className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-white bg-amber-400 dark:border-slate-900"
          />
        ) : null}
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
