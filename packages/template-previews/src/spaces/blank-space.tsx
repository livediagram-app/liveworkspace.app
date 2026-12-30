import type { ReactElement } from 'react';
import { pv } from '../motion';

// The Blank Space (livehuddle/docs/specs/007-editor/templates-by-mode.md "Five blanks").
// A static SVG preview tile.

const FRAME = 'rgb(148 163 184)';
const PAD_LIGHT = 'rgb(34 211 238)';

export function blankSpacePreview(kind: string): ReactElement | null {
  switch (kind) {
    case 'blank-session':
      // Blank Space: an empty floor framed like the other blanks, holding only the Avatar Pad people arrive on, a
      // little below the middle (livehuddle/docs/specs/007-editor/templates-by-mode.md): the picture is what you choose
      // the room by (Settings › Calls), so it draws nothing the Space lacks. Hover story: the pad's ring lights up.
      return (
        <svg width="72" height="40" viewBox="0 0 80 44" aria-hidden>
          <rect
            x="3"
            y="3"
            width="74"
            height="38"
            rx="3"
            fill="rgb(248 250 252)"
            stroke={FRAME}
            strokeWidth="1"
          />
          {/* The Avatar Pad: a round platform, its ring of light in the avatar's cyan. */}
          <ellipse
            cx="40"
            cy="28"
            rx="11"
            ry="4.4"
            fill="rgb(226 232 240)"
            stroke={FRAME}
            strokeWidth="0.8"
          />
          <ellipse cx="40" cy="27.5" rx="7" ry="2.6" fill="none" stroke={FRAME} strokeWidth="0.8" />
          <ellipse
            className="pv-draw"
            pathLength="1"
            strokeDasharray="1 0"
            cx="40"
            cy="27.5"
            rx="7"
            ry="2.6"
            fill="none"
            stroke={PAD_LIGHT}
            strokeWidth="1.2"
            style={pv({ '--pv-at': '200ms', '--pv-dur': '900ms' })}
          />
        </svg>
      );
    default:
      return null;
  }
}
