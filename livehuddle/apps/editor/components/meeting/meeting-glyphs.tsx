'use client';

// The two ways a Space opens (docs/specs/012-collaboration/meetings.md): a cube for the 3D Space, a grid for a
// Meeting. Shared by the start's Create a Space / Start a Meeting tiles and Space Settings' Opens As.
import { lucideLayoutGrid } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livehuddle/ui';

/** The 3D Space: an isometric cube, drawn as lucide draws (2 px round strokes on a 24 grid). */
export function SpaceGlyph({ size = 20 }: { size?: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7Z" />
      <path d="M3.5 7 12 11.5 20.5 7M12 11.5v10" />
    </svg>
  );
}

const Grid20 = lucideGlyph(lucideLayoutGrid, 20);

export function MeetingGlyph() {
  return <Grid20 />;
}
