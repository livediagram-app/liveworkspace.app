'use client';

import type { SaveRefusal } from '../../lib/save-health';
import { TopCenterBanner, TopCenterRow } from './TopCenter';

const COPY: Record<SaveRefusal, string> = {
  forbidden:
    'You can no longer edit this, so your latest changes aren’t saved. Export a copy to keep them.',
  'tab-too-large':
    'This tab is too big to save, so your latest changes aren’t saved. Move some of it to another tab.',
  'deck-too-large':
    'Your slides are too big to save, so your latest changes aren’t saved. Shorten some speaker notes.',
  deck: 'Couldn’t save your slides, so your latest changes to them aren’t saved. Keep this tab open.',
};

/** Up for as long as changes the server refused are only on this screen (docs/specs/007-editor/load-recovery.md "A
 *  refused save stays on screen"): the toast that says so goes after a few seconds, the lost work does not. */
export function SaveRefusedBanner({ refusal }: { refusal: SaveRefusal }) {
  return (
    <TopCenterRow across>
      <TopCenterBanner
        tone="danger"
        shape="card"
        className="max-w-[48rem] gap-3 px-4 py-2.5 text-sm font-medium"
      >
        <span role="status" className="leading-snug">
          {COPY[refusal]}
        </span>
      </TopCenterBanner>
    </TopCenterRow>
  );
}
