// Connected sections' variants (docs/specs/050-connected-content/connected-content.md "Layouts"): a heading the
// person writes, then the content read from the source, which the renderer draws after it by the link's Show. Each
// variant is one Show: inserting it presets Connect Content's Show, and choosing another Look sets the link's Show
// (CONNECTED_SHOWS). The first of each kind keeps the id sections were stored with before Shows.
import type {
  ArticlesShow,
  ConnectedSectionKind,
  DesignShow,
  DocsShow,
  FormShow,
  NodeProps,
} from '@livesites/design/site';
import { intro, section } from '../section-kit';
import type { SectionContent } from '../section-content';
import type { SectionVariant } from '../section-variant';

type Show = ArticlesShow | DocsShow | FormShow | DesignShow;

type ConnectedVariant = SectionVariant & { kind: ConnectedSectionKind; show: Show };

const v = (
  id: string,
  kind: ConnectedSectionKind,
  show: Show,
  label: string,
  blurb: string,
  props: NodeProps = {},
  heading: { align?: 'center' } = {},
): ConnectedVariant => ({
  id,
  kind,
  show,
  label,
  blurb,
  build: (c: SectionContent) => section(props, [intro(c, heading)]),
});

const CONNECTED: readonly ConnectedVariant[] = [
  v(
    'articles.connected',
    'articles',
    'latest',
    'Cards',
    'The three newest articles as cards in a row.',
  ),
  v('articles.list', 'articles', 'list', 'List', 'One article to a row, its first words beside.'),
  v(
    'articles.featured',
    'articles',
    'featured',
    'Featured and List',
    'The newest large, the rest as rows beside it.',
    {
      width: 'wide',
    },
  ),
  v('articles.index', 'articles', 'index', 'Index', 'A compact index of dates and titles.', {
    width: 'normal',
  }),
  v(
    'articles.carousel',
    'articles',
    'carousel',
    'Carousel',
    'Cards in a row that scrolls sideways.',
    {
      width: 'wide',
    },
  ),
  v(
    'articles.magazine',
    'articles',
    'magazine',
    'Magazine',
    'The newest across the width, the rest under it.',
    {
      width: 'wide',
    },
  ),
  // The docs need the room: wide, and no heading of their own by default (each page's title is its heading).
  v('docs.connected', 'docs', 'sidebar', 'Sidebar', 'Help pages with their tree down the left.', {
    width: 'wide',
    spacing: 'compact',
  }),
  v('docs.rail', 'docs', 'rail', 'Right Rail', 'The page first, its tree in a rail on the right.', {
    width: 'wide',
    spacing: 'compact',
  }),
  v('docs.focus', 'docs', 'focus', 'Focus', 'One centred column, the pages folded above.', {
    width: 'normal',
    spacing: 'compact',
  }),
  v('docs.cards', 'docs', 'cards', 'Cards', 'The front page, then each topic as a card.', {
    width: 'wide',
  }),
  v('docs.help', 'docs', 'help', 'Help Centre', 'A search band over groups of help links.', {
    width: 'wide',
  }),
  v('docs.contents', 'docs', 'contents', 'Contents', 'The front page, then a numbered contents.', {
    width: 'normal',
  }),
  v('form.connected', 'form', 'stacked', 'Stacked', 'A form whose answers land in a plan.', {
    width: 'narrow',
  }),
  v(
    'form.columns',
    'form',
    'columns',
    'Two Columns',
    'Short answers two across, long ones full width.',
    {
      width: 'normal',
    },
  ),
  v(
    'form.card',
    'form',
    'card',
    'Card',
    'The form on a raised card.',
    { width: 'normal' },
    { align: 'center' },
  ),
  v('form.split', 'form', 'split', 'Split', 'The form’s words on the left, its questions right.', {
    width: 'wide',
  }),
  v('form.inline', 'form', 'inline', 'Inline', 'The questions side by side in one row.', {
    width: 'wide',
  }),
  v('form.underlined', 'form', 'underlined', 'Underlined', 'Editorial fields ruled underneath.', {
    width: 'narrow',
  }),
  v('design.connected', 'design', 'gallery', 'Gallery', 'Design pages three across, each named.'),
  v(
    'design.showcase',
    'design',
    'showcase',
    'Showcase',
    'The first page large, the rest in a row under it.',
    {
      width: 'wide',
    },
  ),
  v(
    'design.filmstrip',
    'design',
    'filmstrip',
    'Filmstrip',
    'Large pages in a row that scrolls sideways.',
    {
      width: 'wide',
    },
  ),
  v(
    'design.browser',
    'design',
    'browser',
    'Browser Frames',
    'Each page in a browser window, two across.',
    {
      width: 'wide',
    },
  ),
  v('design.stack', 'design', 'stack', 'Stack', 'Each page full width, one under another.'),
  v(
    'design.mosaic',
    'design',
    'mosaic',
    'Mosaic',
    'One page large, the rest filling in around it.',
    {
      width: 'wide',
    },
  ),
];

export const CONNECTED_VARIANTS: readonly SectionVariant[] = CONNECTED;

/** Each connected variant's Show, by variant id. */
export const CONNECTED_SHOWS: Readonly<Record<string, Show>> = Object.fromEntries(
  CONNECTED.map((x) => [x.id, x.show]),
);

/** The Show a connected variant presets, or undefined for any other variant. */
export const connectedShowOf = (variantId: string | undefined): Show | undefined =>
  variantId ? CONNECTED_SHOWS[variantId] : undefined;

/** The connected variant that draws `show` for `kind` (Grid, a Show with no card of its own, has none). */
export const connectedVariantOf = (
  kind: ConnectedSectionKind,
  show: Show | undefined,
): string | undefined => CONNECTED.find((x) => x.kind === kind && x.show === show)?.id;
