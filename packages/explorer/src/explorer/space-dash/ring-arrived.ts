'use client';

// What a press on a space's Dashboard opens at (liveworkspace/docs/specs/004-index/one-explorer.md "A space's
// Dashboard"): a Gallery picture or a team member's row, scrolled into view and wearing the arrived ring
// (`data-arrived`, explorer.css), as an item arrived from its editor does (arrived-item.ts). Only the lazy pages that
// draw them import it, so it stays out of the Explorer's first load.

import { useEffect } from 'react';

/** A Gallery picture's tile, by its id. */
export const galleryImageSelector = (id: string) => `[data-gallery-image="${CSS.escape(id)}"]`;

/** A team member's row on People, by their member id; `drive` (DRIVE_TEAM_AT) is the space's Google Drive card, which
 *  the ⋯ menu's Google Drive Sync, the Sync Enabled pill and the way back from Google open at (drive.md "The space's
 *  card"). */
export const teamMemberSelector = (id: string) =>
  id === 'drive' ? '[data-team-drive]' : `[data-team-member="${CSS.escape(id)}"]`;

/** Rings the first drawn match of `selector` on the Explorer page, once it is drawn, for as long as the place shows;
 *  nothing for no selector. */
export function useRingArrived(selector: string | null): void {
  useEffect(() => {
    if (!selector) return;
    let row: HTMLElement | null = null;
    const observer = new MutationObserver(() => mark());
    function mark() {
      row = document.querySelector<HTMLElement>(`[data-explorer] :is(${selector})`);
      if (!row) return;
      observer.disconnect();
      row.setAttribute('data-arrived', '');
      row.setAttribute('aria-current', 'true');
      row.scrollIntoView?.({ block: 'center' });
    }
    mark();
    if (!row) observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      row?.removeAttribute('data-arrived');
      row?.removeAttribute('aria-current');
    };
  }, [selector]);
}
