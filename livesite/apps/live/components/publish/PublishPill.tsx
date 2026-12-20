'use client';

// The corner card's Publish pill (docs/specs/040-publishing/publishing.md "The Publish panel"): the brand's filled
// action beside Share, as Share and Copy are full-height corner actions. It opens the Publish sheet; while a publish
// runs it says so with a spinner, and a small dot marks changes waiting to go live.
import { HoverCard, lucideGlyph, Spinner } from '@livesite/ui';
import { lucideGlobe } from '@liveworkspace/icons/lucide';
import {
  CORNER_BTN,
  CORNER_ON,
} from '@liveworkspace/workbench/components/chrome/EditorCornerActions';
import { HeaderGlyph } from '@liveworkspace/workbench/components/chrome/header-action';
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
        className={`${CORNER_BTN} ${CORNER_ON} relative`}
      >
        <HeaderGlyph>{running ? <Spinner size={13} /> : <GlobeIcon />}</HeaderGlyph>
        <span className="phone:sr-only [[data-compact]_&]:sr-only">{label}</span>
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
