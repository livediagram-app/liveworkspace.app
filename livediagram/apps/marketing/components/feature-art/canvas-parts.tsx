// The drawing parts this product's canvas cards are built from (@liveworkspace/marketing-site's feature-art/canvas-parts),
// with you in its own colour and its own lettering on an avatar.

import type { ComponentProps } from 'react';
import { Avatar as SharedAvatar } from '@liveworkspace/marketing-site/components/feature-art/canvas-parts';

// Participant colours, as the editor hands them out: you first, then each teammate.
export { YOU } from '@/components/art-tokens';
export {
  ALEX,
  at,
  AWAY,
  Box,
  CHECK_PATHS,
  CLOCK_PATHS,
  Connector,
  FOLDER_PATHS,
  from,
  Glyph,
  JORDAN,
  LINE,
  LINK_PATHS,
  LOCK_PATHS,
  MUTED,
  ON_CANVAS,
  PANEL,
  Panel,
  PEOPLE_PATHS,
  Pill,
  Pointer,
  RULE,
  SAM,
  Scene,
  Tab,
  TEXT,
  TextBar,
} from '@liveworkspace/marketing-site/components/feature-art/canvas-parts';

// An avatar's initials, a third of its radius below the middle.
const lettersY = (cy: number, r: number) => cy + r * 0.36;

/** A participant's avatar: their colour, their initials, a ring in the colour behind it. */
export const Avatar = (props: ComponentProps<typeof SharedAvatar>) => (
  <SharedAvatar {...props} baselineY={lettersY} />
);
