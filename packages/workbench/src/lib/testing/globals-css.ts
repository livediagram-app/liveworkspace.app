// The rules an editor's `app/globals.css` must hold for the shared modules that count on them, read as text: jsdom
// loads no stylesheet. Each editor hands its own file over in one test.
import { describe, expect, it } from 'vitest';
import {
  FRAME_LAYOUT_ATTR,
  LANDSCAPE_PHONE_MEDIA_QUERY,
  PHONE_MEDIA_QUERY,
  PHONE_SHORT_TOUCH_MEDIA_QUERY,
  PHONE_WIDTH_MEDIA_QUERY,
} from '../responsive';

export function describeGlobalsCss(
  css: string,
  {
    frameLayout = true,
  }: {
    /** Whether the editor's `phone:` variant drops the short touch screen in a frame laid out by its width. */
    frameLayout?: boolean;
  } = {},
): void {
  describe('globals.css', () => {
    it('matches the `phone:` CSS variant to the query the code reads, so both flip together', () => {
      const flat = css.replace(/\s+/g, ' ');
      if (!frameLayout) {
        expect(flat).toContain(`@media ${PHONE_MEDIA_QUERY}`);
        return;
      }
      // Its two halves, the short touch screen's off in a frame laid out by its width (live-embeds.md "Laid out by its
      // frame").
      expect(flat).toContain(
        `@custom-variant phone { @media ${PHONE_WIDTH_MEDIA_QUERY} { @slot; }`,
      );
      expect(flat).toContain(
        `@media ${PHONE_SHORT_TOUCH_MEDIA_QUERY} { &:where(:root:not([${FRAME_LAYOUT_ATTR}]) *) { @slot; }`,
      );
    });

    it('matches the `landscape-phone:` variant to its query', () => {
      expect(css.match(/@custom-variant landscape-phone \{\s*@media ([^{]+) \{/)?.[1]).toBe(
        LANDSCAPE_PHONE_MEDIA_QUERY,
      );
    });

    // The sticky's peel caster runs 9px past a note's sides, more than the gap between notes in a tight row: as
    // a hit target it swallowed a drop between two notes (e2e smoke "a note dropped between two notes").
    it('lets the sticky peel take no pointer, so a click or a drop beside a note reaches the board', () => {
      const rule = /\.lvd-sticky-peel::before \{([^}]*)\}/.exec(css);
      if (!rule) throw new Error('the peel caster rule is missing from globals.css');
      expect(rule[1]).toContain('pointer-events: none');
    });
  });
}
