// The connected kinds band's words (docs/specs/019-marketing/marketing-site.md "Brought up to the other apps'
// standard"): every kind of work a section can be filled from, in the Connect Content sheet's order
// (apps/live/components/site/connected/connected-words.ts KIND_APP), each with the app it comes from and the ways it
// can show. A kind joins this list only once the editor and the published site both draw it (the golden rule).
// Data only, so it tests without rendering.

export type ConnectedKindId =
  'articles' | 'docs' | 'form' | 'design' | 'diagram' | 'cards' | 'deck' | 'infographic';

export type ConnectedKind = {
  id: ConnectedKindId;
  /** The kind's plain name, as the Connected library lists it. */
  name: string;
  /** The app it is read from. */
  app: 'livedocuments' | 'liveknowledge' | 'liveplanner' | 'livedesign' | 'livediagram';
  /** One line: what it becomes on the site. */
  line: string;
  /** Three of the ways it shows, its Show options' own names (three, so every tile's row fits one line). */
  shows: readonly string[];
};

/** Each app's hue in the art: the brand prism's vivid stop (packages/brand/src/apps.ts). */
export const APP_HUE: Record<ConnectedKind['app'], string> = {
  livedocuments: '#d97706',
  liveknowledge: '#65a30d',
  liveplanner: '#7c3aed',
  livedesign: '#e11d48',
  livediagram: '#0284c7',
};

export const CONNECTED_KINDS: readonly ConnectedKind[] = [
  {
    id: 'articles',
    name: 'Articles',
    app: 'livedocuments',
    line: 'A blog or news page, each post at its own address, with an RSS feed.',
    shows: ['Latest 3', 'Grid', 'Magazine'],
  },
  {
    id: 'docs',
    name: 'Docs',
    app: 'liveknowledge',
    line: 'A knowledgebase as help pages, its page tree as their menu and a search box built in.',
    shows: ['Sidebar', 'Help Centre', 'Contents'],
  },
  {
    id: 'form',
    name: 'Forms',
    app: 'liveplanner',
    line: 'A form on the page whose answers land in its sheet, where the team already works.',
    shows: ['Card', 'Split', 'Inline'],
  },
  {
    id: 'design',
    name: 'Designs',
    app: 'livedesign',
    line: 'A design’s pages as pictures, for a portfolio, a case study or a showcase.',
    shows: ['Gallery', 'Showcase', 'Mosaic'],
  },
  {
    id: 'diagram',
    name: 'Diagrams',
    app: 'livediagram',
    line: 'A diagram drawn crisp at any size, one tab or all of them.',
    shows: ['Framed', 'Zoomable', 'Tabs'],
  },
  {
    id: 'cards',
    name: 'Cards',
    app: 'liveplanner',
    line: 'A plan’s cards or a sheet’s rows as a menu with prices, a team page or an events list.',
    shows: ['Grid', 'Menu', 'Board'],
  },
  {
    id: 'deck',
    name: 'Slide Decks',
    app: 'livedocuments',
    line: 'A deck you can click through on the page, its notes beside it if you like.',
    shows: ['Slideshow', 'Filmstrip', 'Featured'],
  },
  {
    id: 'infographic',
    name: 'Infographics',
    app: 'livedocuments',
    line: 'An infographic full width, framed or in a lightbox, sharp on every screen.',
    shows: ['Full Width', 'Scroll Panel', 'Lightbox'],
  },
];
