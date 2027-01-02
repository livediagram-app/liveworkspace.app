// The three example sites the marketing pages draw (docs/specs/019-marketing/marketing-site.md "Example sites"):
// a bakery, a software product and an architecture practice, each a home page drawn from these words and its Theme
// at Desktop, Tablet and Phone (SiteFrame.tsx). They are examples made for the page, never customers, and the page
// says so. Each is a real site too, at its address: @livesites/example-sites holds its pages, and example-tiles.test.ts
// holds its home page to these words and colours. Their colours are each site's own, the same in light and dark, as a published site's would be.

export type Breakpoint = 'desktop' | 'tablet' | 'phone';

/** The three widths a page is laid out at (livesites/docs/specs/003-system-architecture/domain-language.md). */
export const BREAKPOINT_WIDTH: Readonly<Record<Breakpoint, number>> = {
  desktop: 1440,
  tablet: 834,
  phone: 402,
};

export const BREAKPOINT_LABEL: Readonly<Record<Breakpoint, string>> = {
  desktop: 'Desktop',
  tablet: 'Tablet',
  phone: 'Phone',
};

/** The device each breakpoint opens on in the editor (device-preview.md, keys 1 to 3), named without a size as the
 *  device selector and the line over the frame name it. */
export const DEVICE_NAME: Readonly<Record<Breakpoint, string>> = {
  desktop: 'Desktop',
  tablet: 'iPad Pro 11"',
  phone: 'iPhone 17',
};

/** A site's Theme, as much of it as a drawing needs: type, colour, shape. */
export type SiteTheme = {
  name: string;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
  band: string;
  bandInk: string;
  heading: string;
  body: string;
  headingWeight: number;
  /** How wide a heading letter sets, as a share of its size, for wrapping. */
  headingWidth: number;
  /** The corner radius the Theme's shape gives buttons and cards. */
  radius: number;
};

export type SiteCard = { tag: string; title: string; meta: string; aside?: string };

export type SiteArt = 'loaves' | 'chart' | 'section';

export type ExampleSite = {
  id: 'bakery' | 'software' | 'architects';
  name: string;
  /** What kind of site it is, for the gallery's caption. */
  kind: string;
  address: string;
  nav: string[];
  cta: string;
  eyebrow: string;
  heading: string;
  body: string;
  primary: string;
  secondary: string;
  art: SiteArt;
  listTitle: string;
  listAside: string;
  cards: SiteCard[];
  band: { title: string; body: string; button: string };
  theme: SiteTheme;
  /** Where Style takes it: a second look for the same words. */
  remix: SiteTheme;
  /** The pages it has, by route, for the Pages list. */
  routes: { title: string; route: string; connected?: 'livedocuments' | 'liveknowledge' }[];
  /** The sections the gallery names, in page order. */
  sections: string[];
};

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

export const BAKERY: ExampleSite = {
  id: 'bakery',
  name: 'Harbour & Hearth',
  kind: 'A bakery',
  address: 'livesites.app/live/harbourandhearth',
  nav: ['Menu', 'Visit', 'Journal'],
  cta: 'Order for Saturday',
  eyebrow: 'Gloucester Road, Bristol · Open 7am to 3pm',
  heading: 'Slow bread for quick mornings.',
  body: 'Naturally leavened loaves, laminated pastry and good coffee, baked through the night by four people who would rather be up early.',
  primary: 'See today’s bake',
  secondary: 'How we bake',
  art: 'loaves',
  listTitle: 'Today’s bake',
  listAside: 'Updated 6:40am',
  cards: [
    { tag: 'Ready 7am', title: 'Country sourdough', meta: '36-hour ferment', aside: '£5.20' },
    { tag: 'Ready 7am', title: 'Seeded rye', meta: 'Sunflower and treacle', aside: '£5.80' },
    { tag: 'Sells out by 11', title: 'Cardamom knot', meta: 'Swedish-style', aside: '£3.40' },
    { tag: 'Ready 8am', title: 'Pain au chocolat', meta: 'Three-day dough', aside: '£3.10' },
  ],
  band: {
    title: 'Order for Saturday',
    body: 'Reserve loaves by Thursday 6pm and skip the queue.',
    button: 'Reserve',
  },
  theme: {
    name: 'Warm Craft',
    bg: '#F6EFE4',
    surface: '#FBF7F0',
    ink: '#2B1D14',
    muted: '#5A4636',
    accent: '#A84A24',
    accentInk: '#FFF8EE',
    band: '#5B6236',
    bandInk: '#F6EFE4',
    heading: SERIF,
    body: SANS,
    headingWeight: 500,
    headingWidth: 0.5,
    radius: 14,
  },
  remix: {
    name: 'Coastal',
    bg: '#EAF0EE',
    surface: '#FFFFFF',
    ink: '#10282B',
    muted: '#3E5A5C',
    accent: '#0E6B70',
    accentInk: '#F2FBFA',
    band: '#10282B',
    bandInk: '#EAF0EE',
    heading: SANS,
    body: SANS,
    headingWeight: 700,
    headingWidth: 0.52,
    radius: 4,
  },
  routes: [
    { title: 'Home', route: '/' },
    { title: 'Menu', route: '/menu' },
    { title: 'Visit', route: '/visit' },
    { title: 'Journal', route: '/journal', connected: 'livedocuments' },
    { title: 'Story', route: '/journal/*', connected: 'livedocuments' },
  ],
  sections: ['Hero', 'Work', 'Articles', 'Call to Action'],
};

export const SOFTWARE: ExampleSite = {
  id: 'software',
  name: 'Northwind',
  kind: 'A software product',
  address: 'livesites.app/live/northwind',
  nav: ['Product', 'Docs', 'Changelog'],
  cta: 'Start Free',
  eyebrow: 'v4.2 · Retention cohorts by feature',
  heading: 'Know which feature kept them.',
  body: 'Product analytics that answers the question your board actually asks, readable by people who do not write SQL.',
  primary: 'Start Free',
  secondary: 'Book a demo',
  art: 'chart',
  listTitle: 'From the docs',
  listAside: 'All guides',
  cards: [
    { tag: 'Docs', title: 'Send your first event', meta: 'Quickstarts for every SDK' },
    { tag: 'Changelog', title: 'Cohorts by feature', meta: 'Compare week-8 retention' },
    { tag: 'Docs', title: 'Warehouse sync', meta: 'Hourly, schema on read' },
    { tag: 'Guide', title: 'Boards for your team', meta: 'Share what you found' },
  ],
  band: {
    title: 'See your own data in a day',
    body: 'Connect a warehouse, pick a first event, and the cohorts fill in.',
    button: 'Start Free',
  },
  theme: {
    name: 'Night',
    bg: '#0B0F14',
    surface: '#111823',
    ink: '#E6EDF3',
    muted: '#9FB0C3',
    accent: '#5B8CFF',
    accentInk: '#0B0F14',
    band: '#2A3B5E',
    bandInk: '#E6EDF3',
    heading: SANS,
    body: SANS,
    headingWeight: 650,
    headingWidth: 0.53,
    radius: 10,
  },
  remix: {
    name: 'Clean SaaS',
    bg: '#F7F8FB',
    surface: '#FFFFFF',
    ink: '#0E1A2B',
    muted: '#4B5B70',
    accent: '#3157D8',
    accentInk: '#FFFFFF',
    band: '#E3E9FA',
    bandInk: '#0E1A2B',
    heading: SANS,
    body: SANS,
    headingWeight: 650,
    headingWidth: 0.53,
    radius: 10,
  },
  routes: [
    { title: 'Home', route: '/' },
    { title: 'Product', route: '/product' },
    { title: 'Docs', route: '/docs/*', connected: 'liveknowledge' },
    { title: 'Changelog', route: '/changelog/*', connected: 'livedocuments' },
    { title: 'Pricing', route: '/pricing' },
  ],
  sections: ['Hero', 'Text', 'Docs', 'Articles', 'Pricing'],
};

export const ARCHITECTS: ExampleSite = {
  id: 'architects',
  name: 'Okafor Lowe',
  kind: 'An architecture practice',
  address: 'livesites.app/live/okaforlowe',
  nav: ['Work', 'Practice', 'Journal'],
  cta: 'Contact',
  eyebrow: 'London / Lagos',
  heading: 'Buildings that age in public.',
  body: 'A practice of 22 architects making civic buildings, schools and homes in brick, timber and lime. Built to be repaired.',
  primary: 'Selected work',
  secondary: 'The practice',
  art: 'section',
  listTitle: 'Selected work',
  listAside: 'All 38',
  cards: [
    { tag: '014 · Civic', title: 'Peckham Library', meta: 'London, 2025' },
    { tag: '013 · Market', title: 'Yaba Market Hall', meta: 'Lagos, 2024' },
    { tag: '012 · Housing', title: 'Granary Wharf', meta: 'Leeds, 2023' },
    { tag: '011 · School', title: 'St Clement’s', meta: 'London, 2022' },
  ],
  band: {
    title: 'Five years on at St Clement’s',
    body: 'We go back to every building after five years to see what we got wrong.',
    button: 'Read the journal',
  },
  theme: {
    name: 'Brutal',
    bg: '#EDEDE8',
    surface: '#E4E4DE',
    ink: '#111111',
    muted: '#4F4F4A',
    accent: '#BC220D',
    accentInk: '#FFFFFF',
    band: '#111111',
    bandInk: '#EDEDE8',
    heading: SANS,
    body: SANS,
    headingWeight: 800,
    headingWidth: 0.56,
    radius: 0,
  },
  remix: {
    name: 'Studio',
    bg: '#F3EEE6',
    surface: '#E9E0D2',
    ink: '#2A2118',
    muted: '#6B5A48',
    accent: '#8A5A2B',
    accentInk: '#FFFFFF',
    band: '#2A2118',
    bandInk: '#F3EEE6',
    heading: SERIF,
    body: SANS,
    headingWeight: 500,
    headingWidth: 0.5,
    radius: 2,
  },
  routes: [
    { title: 'Home', route: '/' },
    { title: 'Work', route: '/work' },
    { title: 'Project', route: '/work/*' },
    { title: 'Practice', route: '/practice' },
    { title: 'Journal', route: '/journal/*', connected: 'livedocuments' },
  ],
  sections: ['Hero', 'Work', 'Text', 'Articles'],
};

/** Where a tile goes: its site on this same host, `/live/<name>/`. */
export const examplePath = (site: Pick<ExampleSite, 'address'>): string =>
  `${site.address.slice(site.address.indexOf('/'))}/`;

export const EXAMPLE_SITES: readonly ExampleSite[] = [BAKERY, SOFTWARE, ARCHITECTS];

export { MONO as SITE_MONO };
