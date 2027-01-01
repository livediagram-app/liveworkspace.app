// The drawing parts this product's canvas cards are built from (@liveworkspace/marketing-site's feature-art/canvas-parts),
// with you in its own colour and its own pills.

import { createPill } from '@liveworkspace/marketing-site/components/feature-art/canvas-parts';

// Participant colours, as the editor hands them out: you first, then each teammate.
export { YOU } from '@/components/art-tokens';
export {
  ALEX,
  at,
  Avatar,
  AWAY,
  Box,
  CHECK_PATHS,
  CLOCK_PATHS,
  Connector,
  FOLDER_PATHS,
  from,
  Glyph,
  JORDAN,
  LINK_PATHS,
  LOCK_PATHS,
  MUTED,
  ON_CANVAS,
  Panel,
  PEOPLE_PATHS,
  Pointer,
  RULE,
  SAM,
  Scene,
  Tab,
  TEXT,
} from '@liveworkspace/marketing-site/components/feature-art/canvas-parts';

export const Pill = createPill({
  // The editor's primary button (@liveworkspace/ui Button variant primary): brand-700, brand-600 in dark.
  brand: { face: 'fill-brand-700 dark:fill-brand-600', ink: 'fill-white' },
});
