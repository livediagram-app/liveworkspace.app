// Connected sections' variants (docs/specs/030-site/section-library.md "Connected"): a heading the person writes,
// then the content read from the source, which the renderer draws after it. Their layout choices (Latest 3, Grid,
// Gallery) live on the link, not in the tree: a connected section has one variant each.
import { intro, section } from '../section-kit';
import type { SectionVariant } from '../section-variant';

export const CONNECTED_VARIANTS: readonly SectionVariant[] = [
  {
    id: 'articles.connected',
    kind: 'articles',
    label: 'Articles',
    build: (c) => section({}, [intro(c)]),
  },
  {
    id: 'docs.connected',
    kind: 'docs',
    label: 'Docs',
    // The docs need the room: wide, and no heading of their own by default (each page's title is its heading).
    build: (c) => section({ width: 'wide', spacing: 'compact' }, [intro(c)]),
  },
  {
    id: 'form.connected',
    kind: 'form',
    label: 'Form',
    build: (c) => section({ width: 'narrow' }, [intro(c)]),
  },
  {
    id: 'design.connected',
    kind: 'design',
    label: 'Designs',
    build: (c) => section({}, [intro(c)]),
  },
];
