// The site model (docs/specs/030-site/site-model.md): what a Site is, as data. This file is the contract every reader
// of a site shares: the editor, the room, the static build (publishing) and agents. Pure types and the closed lists
// they name; no behaviour. A site rides on its tab as `Tab.site` and travels with it (saves, the room, offline,
// snapshots); its pages and sections merge by id (./site-steps.ts).
//
// Changing a shape here is a change to the stored format: add optional fields only, and read old data defensively
// (./parse.ts).

import type { SiteConcept } from './concept-graphic';
import type { CardSlot } from '@liveworkspace/connected-content/cards-slots';
import type { PicturesLook, PictureShow } from './pictures';
import type { MediaLook, MediaMode, SiteEmbed, SiteVideo } from './media';

// --- Breakpoints --------------------------------------------------------------------------------------------------

/** The three widths a page is laid out at, largest first. Desktop is the base; Tablet and Phone hold overrides. */
import { PAGE_PATTERNS, type PagePattern } from '@liveworkspace/page-background';
import { PAGE_DESIGN_IDS, type PageDesignId } from '@liveworkspace/page-designs/catalogue';
export const BREAKPOINTS = ['desktop', 'tablet', 'phone'] as const;
export type Breakpoint = (typeof BREAKPOINTS)[number];
/** A breakpoint that may hold overrides (every one but Desktop). */
export type OverrideBreakpoint = Exclude<Breakpoint, 'desktop'>;

/** The width each breakpoint's frame is drawn at in the editor, in CSS px. */
export const BREAKPOINT_WIDTHS: Readonly<Record<Breakpoint, number>> = {
  desktop: 1440,
  tablet: 834,
  // The most popular phone's width: iPhone 17, 402 x 874 CSS px (Counterpoint Q2 2026; site-model.md).
  phone: 402,
};

/** The widest a page may be for a breakpoint's overrides to apply: Tablet below 1024, Phone below 640. A published
 *  page and an editor frame both read these through container queries on the page's root (render-css.ts). */
export const BREAKPOINT_MAX_WIDTH: Readonly<Record<OverrideBreakpoint, number>> = {
  tablet: 1023,
  phone: 639,
};

// --- Theme tokens ------------------------------------------------------------------------------------------------

/** The palette's roles. Every colour a section uses should name one of these. */
export const PALETTE_ROLES = [
  'background',
  'surface',
  'text',
  'muted',
  'accent',
  'accent-ink',
] as const;
export type PaletteRole = (typeof PALETTE_ROLES)[number];

/** A colour: a palette role (preferred; follows the theme) or a raw `#rrggbb` (kept when the theme changes). */
export type ColourRef = { token: PaletteRole } | { hex: string };

/** The site's named text styles, largest first. Sizes come from the theme's type scale. */
export const TEXT_STYLES = [
  'display',
  'h1',
  'h2',
  'h3',
  'lead',
  'body',
  'small',
  'eyebrow',
] as const;
export type TextStyleId = (typeof TEXT_STYLES)[number];

/** Corners: every radius the theme governs follows it. */
export const THEME_SHAPES = ['square', 'soft', 'round'] as const;
export type ThemeShape = (typeof THEME_SHAPES)[number];

/** Motion: how sections reveal and controls respond. `none` is still; every preset honours prefers-reduced-motion. */
export const THEME_MOTIONS = ['none', 'calm', 'lively', 'snappy'] as const;
export type ThemeMotion = (typeof THEME_MOTIONS)[number];

/** A node's entrance as it scrolls into view (docs/specs/030-site/animation.md). */
export const ANIM_EFFECTS = [
  'fade',
  'fade-up',
  'fade-down',
  'fade-left',
  'fade-right',
  'zoom-in',
  'zoom-out',
  'blur-in',
  'slide-up',
  'flip',
  'rise',
] as const;
export type AnimEffect = (typeof ANIM_EFFECTS)[number];
/** An entrance's easing; absent follows the theme's Motion. */
export const ANIM_EASINGS = ['smooth', 'bouncy', 'snappy', 'linear'] as const;
export type AnimEasing = (typeof ANIM_EASINGS)[number];
export type SiteAnim = {
  effect: AnimEffect;
  /** ms, 100 to 3000; absent is the theme's. */
  duration?: number;
  /** ms before it starts, 0 to 3000; absent is none. */
  delay?: number;
  easing?: AnimEasing;
  /** Plays each time it comes into view; absent plays once. */
  repeat?: true;
  /** A group's or section's children play in turn, this many ms apart (20 to 1000); absent: the box at once. */
  stagger?: number;
};
/** A button's, group's or picture's effect under the pointer. */
export const HOVER_EFFECTS = ['lift', 'grow', 'glow', 'tilt'] as const;
export type HoverEffect = (typeof HOVER_EFFECTS)[number];

export type ThemeType = {
  /** Heading and body faces: ids from SITE_FONTS (./fonts.ts). */
  heading: string;
  body: string;
  /** Heading weight, 400 to 800. */
  headingWeight: number;
  /** Headings in capitals. */
  headingUpper?: true;
  /** Poster Headings: a hero's heading of 24 letters or fewer is drawn larger than Display (theme-studio.md "Poster
   *  Headings"). Absent is off. */
  posterHeadings?: true;
  /** Heading letter spacing, in em (-0.06 to 0.1). */
  headingTracking: number;
  /** How far each text style steps up from the body (1.125 to 1.4). A site saved before 2026-12-31 may hold up to
   *  1.75, which is kept and drawn as 1.4. */
  scale: number;
  /** The body size at Desktop, px (15 to 20). */
  baseSize: number;
};

export type ThemePalette = Record<PaletteRole, string>;

/** Dark Mode for Visitors: whether the published site turns dark, never, with the visitor's system, or always. */
export const DARK_MODES = ['off', 'system', 'always'] as const;
export type DarkMode = (typeof DARK_MODES)[number];

/** Page Transitions (docs/specs/030-site/theme-studio.md "Page Transitions"): how a page gives way to the next when a
 *  visitor follows a link within the site. `none` changes at once. */
export const PAGE_TRANSITIONS = [
  'none',
  'fade',
  'fade-through',
  'slide',
  'push',
  'rise',
  'zoom',
  'wipe',
] as const;
export type PageTransition = (typeof PAGE_TRANSITIONS)[number];
/** A page transition's speed: its own timing at 0.65, 1 or 1.5 times. */
export const TRANSITION_SPEEDS = ['quick', 'standard', 'slow'] as const;
export type TransitionSpeed = (typeof TRANSITION_SPEEDS)[number];

export type SiteTheme = {
  /** The preset this theme was last applied from or shuffled near (a label, not a link: the theme is a copy). */
  preset?: string;
  type: ThemeType;
  /** `#rrggbb` per role. */
  palette: ThemePalette;
  /** The palette roles Shuffle and Remix keep. */
  locks?: PaletteRole[];
  shape: ThemeShape;
  motion: ThemeMotion;
  /** Dark Mode for Visitors; absent is off. */
  darkMode?: DarkMode;
  /** The dark palette, when the theme has its own (a preset's dark pair, or one chosen by hand); absent derives one
   *  from `palette` (darkPalette in ./theme.ts). */
  dark?: ThemePalette;
  /** Page Transitions; absent is none. */
  transition?: PageTransition;
  /** The page transition's speed; absent is standard. */
  transitionSpeed?: TransitionSpeed;
};

// --- Spacing ------------------------------------------------------------------------------------------------------

/** Gaps and padding inside a section, in px at Desktop. */
export const SPACE_TOKENS = [
  'none',
  '2xs',
  'xs',
  'sm',
  'md',
  'lg',
  'xl',
  '2xl',
  '3xl',
  '4xl',
] as const;
export type SpaceToken = (typeof SPACE_TOKENS)[number];

/** A section's vertical padding. */
export const SECTION_SPACINGS = ['none', 'tight', 'compact', 'normal', 'roomy'] as const;
export type SectionSpacing = (typeof SECTION_SPACINGS)[number];

/** How wide a section's content runs. */
export const CONTENT_WIDTHS = ['narrow', 'normal', 'wide', 'wider', 'full'] as const;
export type ContentWidth = (typeof CONTENT_WIDTHS)[number];

// --- Nodes --------------------------------------------------------------------------------------------------------

/**
 * What a node is. A section's root is a `section`; inside it, `stack`s lay out their children in a row, a column or
 * a grid (auto layout); the rest are leaves.
 * - `text`: words in a text style (a heading's level follows its style).
 * - `button`: a link drawn as a button.
 * - `link`: a link drawn as text.
 * - `image`: a picture (`src`) or, while none is chosen, generated `art` in the theme's colours.
 * - `icon`: a glyph from the icon set.
 * - `divider`: a rule.
 * - `nav`: the site's navigation, the pages marked for it (`SitePage.nav`), drawn by the header.
 * - `field`: a form field (label and input) in a contact or sign-up section; publishing decides where it posts.
 */
export const NODE_TYPES = [
  'section',
  'stack',
  'text',
  'button',
  'link',
  'image',
  'icon',
  'divider',
  'nav',
  'field',
] as const;
export type NodeType = (typeof NODE_TYPES)[number];

/** Where a button or link goes. */
export type SiteLink =
  | { kind: 'page'; pageId: string }
  | { kind: 'url'; url: string }
  | { kind: 'email'; email: string }
  | { kind: 'section'; sectionId: string };

/** Generated art an image shows while it has no picture: shapes in the theme's colours (render-art.ts). */
export const ART_KINDS = [
  'arches',
  'sun',
  'waves',
  'grid',
  'blob',
  'stripes',
  'rings',
  'stack',
  'portrait',
  'plate',
  'leaf',
  'peaks',
] as const;
export type ArtKind = (typeof ART_KINDS)[number];

/** The built-in logo marks a logo may draw (logo-marks.ts holds their drawings and names). */
export const LOGO_MARK_IDS = [
  'orbit',
  'summit',
  'bloom',
  'strata',
  'tide',
  'hexa',
  'spark',
  'arch',
  'link',
  'facet',
  'sprout',
  'quad',
] as const;
export type LogoMarkId = (typeof LOGO_MARK_IDS)[number];

/** How a row of like things (cards, people, logos) lays out on a phone (the Design panel's On Phone). */
export const PHONE_LAYOUTS = ['stack', 'swipe', 'two-up'] as const;
export type PhoneLayout = (typeof PHONE_LAYOUTS)[number];

/** A section's or group's background fill beyond one colour (site-model.md "Sections and nodes"), its colours the
 *  theme's roles so it follows light and dark: a two-stop gradient (perhaps flowing), a design (livedocuments' page
 *  designs that suit a website section, @liveworkspace/page-designs, drawn in the theme's colours, perhaps moving), or
 *  a pattern in one role over another. */
export const SITE_DESIGNS_LEFT_OUT = [
  // Frames draw a border, a margin rail or torn edges round a whole page: stacked sections would read as boxed pages.
  'corner-accents',
  'edge-bands',
  'side-rail',
  'torn-paper',
  'offset-border',
  // Cards and photo frames drawn at full strength read as content on a website, beside its real cards and pictures,
  // and a section has no contrast guard to lay plates under words that land on them.
  'layered-cards',
  'card-cascade',
  'polaroids',
] as const satisfies readonly PageDesignId[];
export type SiteDesign = Exclude<PageDesignId, (typeof SITE_DESIGNS_LEFT_OUT)[number]>;
/** The designs a section offers, in the catalogue's order. */
export const SITE_DESIGNS = PAGE_DESIGN_IDS.filter(
  (id): id is SiteDesign => !(SITE_DESIGNS_LEFT_OUT as readonly string[]).includes(id),
);
/** The patterns livedocuments' pages draw (`@liveworkspace/page-background`), the same three. */
export const SITE_PATTERNS: readonly PagePattern[] = PAGE_PATTERNS;
export type SitePattern = PagePattern;
export type SiteFill =
  | { kind: 'gradient'; from: ColourRef; to: ColourRef; angle?: number; moving?: boolean }
  | {
      kind: 'design';
      design: SiteDesign;
      /** One of the design's own styles (its catalogue `variants`); absent, its first. */
      variant?: string;
      /** How strongly it shows, 0.1 to 1; absent, the design's own default. */
      intensity?: number;
      /** Its layers move (a design that animates only). */
      moving?: boolean;
    }
  | { kind: 'pattern'; pattern: SitePattern; ground?: ColourRef; ink?: ColourRef };
/** A box's background: one colour, or a fill. A picture or video lies over it (`bgMedia`). */
export type SiteBackground = ColourRef | SiteFill;

/** Where a Features item's detail sits: over its title, at the end of the title's line, or in a column of its own. */
export const FEATURE_DETAILS = ['above', 'beside', 'column'] as const;
export type FeatureDetails = (typeof FEATURE_DETAILS)[number];

/** What a section or group draws behind its content (site-model.md "Sections and nodes"). Absent is none. */
export const BG_MEDIA = ['picture', 'video'] as const;
export type BgMedia = (typeof BG_MEDIA)[number];
/** The part of a background picture kept in view when it is cropped. */
export const BG_FOCI = [
  'top-left',
  'top',
  'top-right',
  'left',
  'center',
  'right',
  'bottom-left',
  'bottom',
  'bottom-right',
] as const;
export type BgFocus = (typeof BG_FOCI)[number];

/** Every style and content property a node may carry. One flat bag, so an override is a Partial of it. A node reads
 *  only the props that mean something for its type; the rest are ignored. */
export type NodeProps = {
  // Layout (section, stack)
  direction?: 'row' | 'column' | 'grid';
  /** Grid columns at Desktop (1 to 6). Tablet and Phone derive theirs unless overridden. */
  columns?: number;
  gap?: SpaceToken;
  padding?: SpaceToken;
  /** `baseline`: a row's children on their first lines' baseline (a date beside a title). */
  align?: 'start' | 'center' | 'end' | 'stretch' | 'baseline';
  justify?: 'start' | 'center' | 'end' | 'between';
  /** A row's children wrap onto new lines instead of shrinking. */
  wrap?: boolean;
  /** How a row or grid lays out on a phone. Absent is `stack` (one column). */
  phoneLayout?: PhoneLayout;
  /** A child's share of its row (1 is equal; 2 takes twice the room). */
  grow?: number;
  /** A row drawn right to left: its last child first (alternating feature rows). A row that becomes a column on a
   *  phone stacks in its own order, so the words still come before or after the picture the same way each time. */
  reverse?: boolean;
  /** A row's or grid's children all as tall as the tallest, each one's last button or link at its foot. */
  equalHeight?: boolean;
  /** A grid drawn as a ruled wall: no gap, hairlines in the rule colour between and round its children. */
  ruled?: boolean;
  /** A row that scrolls sideways without end, its children repeated, pausing under the pointer; still and wrapped
   *  under reduced motion, a still theme and in the editor. */
  marquee?: boolean;
  /** Its children lie over each other, centred (words over a film). */
  over?: boolean;
  /** A box straight in its section that runs past the section's width to the window's edges (Filmstrip's strip),
   *  while the rest of the section keeps its column, lined up with its neighbours'. */
  bleed?: boolean;
  // Section
  spacing?: SectionSpacing;
  width?: ContentWidth;
  /** The section fills the window's height (a hero). */
  tall?: boolean;
  /** How the section's pictures sit in their frames (pictures.ts), at every size. Absent is as the layout draws them. */
  pictures?: PicturesLook;
  /** Where a Features section's items show their detail (a date, a price): on the section's root, for the layouts
   *  that build from it. Absent is `above`. */
  details?: FeatureDetails;
  /** A header that stays in view as visitors scroll (sticky-header.ts), at every size. Absent scrolls away. */
  sticky?: boolean;
  // Background picture or video (section, stack): behind the content, over the background colour
  /** Picture or video behind the content; absent is none (the other bg props are kept, unshown). */
  bgMedia?: BgMedia;
  /** The background picture (a picture address, as `src`), or a video's poster. */
  bgSrc?: string;
  /** The background picture `bgSrc` was cut out of by Remove Background, for Restore Background (as `originalSrc`). */
  bgOriginalSrc?: string;
  /** The built-in picture drawn while `bgSrc` is absent. */
  bgArt?: ArtKind;
  /** An https address of an MP4 or WebM file: muted, looping, inline; never on a phone or under reduced motion. */
  bgVideo?: string;
  /** `cover` fills the box, cropped; `contain` shows all of it. Absent is cover. */
  bgFit?: 'cover' | 'contain';
  /** The part kept in view when cropped. Absent is center. */
  bgFocus?: BgFocus;
  /** A tint over the picture so the words read; the words follow it. Absent is none. */
  bgOverlay?: ColourRef;
  /** The tint's strength, 0 to 90 per cent. Absent is 50. */
  bgOverlayOpacity?: number;
  /** How much of the picture or video shows, 0 to 100 per cent, apart from the content's `opacity`. Absent is 100. */
  bgOpacity?: number;
  // Appearance (every node)
  background?: SiteBackground;
  color?: ColourRef;
  border?: ColourRef;
  /** Corners: `theme` follows the theme's shape; `pill` is fully round; `none` is square. Absent is none. */
  radius?: 'none' | 'theme' | 'pill';
  /** How much of the node shows, 0 to 100 per cent (a section's: the whole of it). Absent is 100. */
  opacity?: number;
  /** Hidden at this breakpoint (and, by the cascade, smaller ones). */
  hidden?: boolean;
  // Text, button, link, field
  text?: string;
  textStyle?: TextStyleId;
  textAlign?: 'start' | 'center' | 'end';
  /** Longest line, in characters (a readable measure). */
  measure?: number;
  /** Kept on one line, never broken (a price, a date, a short label beside a title). */
  nowrap?: boolean;
  // Button
  variant?: 'primary' | 'secondary' | 'ghost';
  link?: SiteLink;
  // Image (and a link's logo: a link with a `src` draws that picture before its words, a header's logo)
  src?: string;
  /** The picture `src` was cut out of by Remove Background (site-editor.md "Right panel", Remove Background): a
   *  picture address as `src`, kept so Restore Background brings it back. Never published. */
  originalSrc?: string;
  alt?: string;
  art?: ArtKind;
  /** Width over height ('16/9', '4/3', '1/1', '3/4', '21/9'), or 'auto' for the picture's own; absent is 4:3. */
  aspect?: string;
  /** `cover` fills the frame, cropping the picture (Fill); `contain` shows all of it (Fit). Absent is cover. */
  fit?: 'cover' | 'contain';
  /** This picture's own choice in a section that has one for all of them: whole in its frame, a frame of its own shape,
   *  or filling it. Absent follows the section's, else `fit`. */
  show?: PictureShow;
  /** The frame's shape chosen for this picture, whatever its layout's (`aspect`); absent is the layout's. */
  shape?: string;
  /** The part kept in view when the picture is cut to its frame. Absent is center. */
  focus?: BgFocus;
  /** A fixed width in px (at most the space it sits in); absent fills the width it is given. */
  imageWidth?: number;
  // A video or an embed in the picture's place (./media.ts), the same at every size but for its height
  media?: MediaMode;
  video?: SiteVideo;
  embed?: SiteEmbed;
  /** An embed's height in px, 160 to 1600; absent follows its shape. */
  mediaHeight?: number;
  mediaLook?: MediaLook;
  // Logo (an image drawn as a logo, a Logos section's: section-library.md "A logo may be a picture")
  /** Drawn as a logo: as tall as its section's Logo Height, its width its own, never cropped, no ground. With no
   *  picture and no mark it draws nothing, and its item's words show in its place. */
  logo?: boolean;
  /** The built-in logo mark a logo draws while it has no picture (logo-marks.ts). */
  mark?: LogoMarkId;
  /** A Logos section's colours: `original` as drawn, `mono` greyscale and soft until pointed at. Absent is mono. */
  logoTone?: 'original' | 'mono';
  /** A Logos section's logo height in px, 20 to 96. Absent is 36. */
  logoHeight?: number;
  // Icon
  icon?: string;
  // Field
  fieldKind?: 'text' | 'email' | 'textarea' | 'select';
  placeholder?: string;
  // Motion
  /** The reveal as this node scrolls in: `theme` follows the theme's motion. Absent is none. */
  reveal?: 'theme' | 'none';
  /** Its entrance as it scrolls into view (animation.md); Desktop's only, the same at every size. Absent is none. */
  anim?: SiteAnim;
  /** Its effect under the pointer: a button's, a group's or a picture's. Absent is none. */
  hover?: HoverEffect;
};

export type NodeOverrides = Partial<Record<OverrideBreakpoint, NodeProps>>;

/** One node of a section's tree. Its `props` are its Desktop values; `overrides` hold what differs at Tablet and
 *  Phone, cascading Desktop -> Tablet -> Phone (./breakpoints.ts). */
export type SiteNode = {
  id: string;
  type: NodeType;
  /** A name for the Layers list and the Design panel's heading (`Heading`, `Bake Card`); absent uses the type's. */
  name?: string;
  props: NodeProps;
  overrides?: NodeOverrides;
  children?: SiteNode[];
};

// --- Sections, pages, components ----------------------------------------------------------------------------------

/** The Section Library's kinds, and the site-wide `header` and `footer`, and `custom` for one built by hand or by AI. */
export const SECTION_KINDS = [
  'header',
  'hero',
  'features',
  'work',
  'text',
  'gallery',
  'testimonials',
  'team',
  'pricing',
  'faq',
  'contact',
  'cta',
  'logos',
  'stats',
  'footer',
  'custom',
  'articles',
  'docs',
  'form',
  'design',
  'diagram',
  'cards',
  'deck',
  'infographic',
  'concept',
  'video',
  'embed',
] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];

// --- Connected sections (docs/specs/050-connected-content) -----------------------------------------------------------

/** How an Articles section lists its posts. */
export const ARTICLES_SHOWS = [
  'latest',
  'grid',
  'list',
  'featured',
  'index',
  'carousel',
  'magazine',
] as const;
export type ArticlesShow = (typeof ARTICLES_SHOWS)[number];
/** How a Docs section lays its pages out; a link with none is `sidebar`. */
export const DOCS_SHOWS = ['sidebar', 'rail', 'focus', 'cards', 'help', 'contents'] as const;
export type DocsShow = (typeof DOCS_SHOWS)[number];
/** How a Forms section lays its questions out; a link with none is `stacked`. */
export const FORM_SHOWS = ['stacked', 'columns', 'card', 'split', 'inline', 'underlined'] as const;
export type FormShow = (typeof FORM_SHOWS)[number];
/** How a Designs section lays its pages out. */
export const DESIGN_SHOWS = [
  'gallery',
  'showcase',
  'filmstrip',
  'browser',
  'stack',
  'mosaic',
] as const;
export type DesignShow = (typeof DESIGN_SHOWS)[number];
/** How a Diagrams section draws its tabs. */
export const DIAGRAM_SHOWS = ['full', 'framed', 'split', 'gallery', 'zoom', 'tabs'] as const;
export type DiagramShow = (typeof DIAGRAM_SHOWS)[number];
/** How a Cards section lays its cards out. */
export const CARDS_SHOWS = [
  'grid',
  'list',
  'menu',
  'table',
  'board',
  'checklist',
  'agenda',
] as const;
export type CardsShow = (typeof CARDS_SHOWS)[number];
/** How a Cards section orders its cards. */
export const CARDS_SORTS = ['board', 'title', 'date', 'newest', 'changed'] as const;
export type CardsSort = (typeof CARDS_SORTS)[number];
/** A Cards section's slots: each shows one card field (connected-content.md "Cards"). */
export { CARD_SLOTS, type CardSlot } from '@liveworkspace/connected-content/cards-slots';
/** How a Slides section shows its deck. */
export const DECK_SHOWS = ['slideshow', 'filmstrip', 'grid', 'featured', 'stack', 'split'] as const;
export type DeckShow = (typeof DECK_SHOWS)[number];
/** How an Infographics section shows its pages. */
export const INFOGRAPHIC_SHOWS = [
  'full',
  'framed',
  'split',
  'scroll',
  'gallery',
  'lightbox',
] as const;
export type InfographicShow = (typeof INFOGRAPHIC_SHOWS)[number];

/** A connected section's link to its source: the source app's item and how it shows. What it draws is read from the
 *  source (connected-content.md "Reading a source"), never stored here. */
export type SectionSource =
  | {
      kind: 'articles';
      app: 'livedocuments';
      itemId: string;
      name: string;
      /** A folder of articles, connected whole. */
      folder?: true;
      show: ArticlesShow;
      /** How many to list; 0 lists every one. */
      count: number;
      /** The collection page (`/journal/[slug]`) each article fills: its posts. Absent: no posts. */
      postPageId?: string;
    }
  | {
      kind: 'docs';
      app: 'liveknowledge';
      itemId: string;
      name: string;
      startTab?: string;
      /** Its layout; absent is `sidebar`. */
      show?: DocsShow;
    }
  | {
      kind: 'form';
      app: 'liveplanner';
      itemId: string;
      name: string;
      tabId: string;
      /** The form's public code (liveplanner's form link). */
      code: string;
      /** The button's words; absent is the form's own ("Send"). */
      submit?: string;
      /** Its layout; absent is `stacked`. */
      show?: FormShow;
    }
  | {
      kind: 'design';
      app: 'livedesign';
      itemId: string;
      name: string;
      tabId: string;
      /** The pages shown, in order; empty shows every one. */
      pages: string[];
      show: DesignShow;
    }
  | {
      kind: 'diagram';
      app: 'livediagram';
      itemId: string;
      name: string;
      /** The tabs shown, in the order chosen: 1 to 12. A Show of one tab draws the first. */
      tabs: string[];
      show: DiagramShow;
    }
  | {
      kind: 'cards';
      app: 'liveplanner';
      itemId: string;
      name: string;
      /** One board's cards (its element id); absent: every board's. */
      board?: string;
      /** One column's cards (its status); absent: every column's. */
      column?: string;
      /** One card type's cards; absent: every type's. */
      type?: string;
      /** Leaves out cards in a done column. */
      hideDone?: true;
      sort: CardsSort;
      /** One of the plan's sheets: its rows are the cards, and the five settings after it are used in place of the
       *  five above. */
      sheet?: string;
      /** The column whose values group the rows (Menu and Board). */
      groupBy?: string;
      /** Only the rows whose `where` column reads `is`. */
      where?: string;
      is?: string;
      /** The column the rows are sorted by; absent: the sheet's own order. */
      sortBy?: string;
      reverse?: true;
      /** How many to draw; 0 draws every one read (up to 100). */
      count: number;
      /** Each slot's field or column id, '' for None; a slot left out takes the suggestion. */
      slots?: Partial<Record<CardSlot, string>>;
      show: CardsShow;
    }
  | {
      kind: 'deck';
      app: 'livedocuments';
      itemId: string;
      name: string;
      /** The slide Featured shows, by its page id; absent: the first. */
      slide?: string;
      show: DeckShow;
    }
  | {
      kind: 'infographic';
      app: 'livedocuments';
      itemId: string;
      name: string;
      show: InfographicShow;
    };

/** The page id site-wide sections carry: the header on top of every page, the footer under it. */
export const SITE_HEADER = '@header';
export const SITE_FOOTER = '@footer';
/** Whether a section's page id is the header's or the footer's, so it shows on every page. */
export const isChromeSlot = (pageId: string) => pageId === SITE_HEADER || pageId === SITE_FOOTER;

export type SiteSection = {
  id: string;
  /** The page it is on (`SitePage.id`), or SITE_HEADER / SITE_FOOTER for the site-wide header and footer. */
  pageId: string;
  kind: SectionKind;
  /** The Section Library variant it came from (`hero.split`), which Swap Layout moves on from. */
  variant?: string;
  /** Its tree, whose root is a `section` node. For a component's instance this is ignored: the component's is drawn. */
  root: SiteNode;
  /** A saved component this section shows (`SiteComponent.id`): editing it edits every page's. */
  componentId?: string;
  /** A connected section's link (a connected kind: `articles`, `docs`, `form`, `design`, `diagram`, `cards`, `deck`,
   *  `infographic`). */
  source?: SectionSource;
  /** Where a Contact section's form sends its answers on the published site (docs/specs/030-site/section-library.md
   *  "Contact", "Where the answers go"); absent is the site owner's account email. */
  sendTo?: ContactSendTo;
  /** A Concept Graphic section's rows, which its graphic draws after its tree (section-library.md "Concept
   *  graphics"); absent draws its graphic's sample. */
  concept?: SiteConcept;
};

/** A Contact form's destination: the owner's verified account email, or one card in a liveplanner plan. */
export type ContactSendTo =
  | { kind: 'email' }
  | {
      kind: 'plan';
      planId: string;
      planName?: string;
      cardTypeId: string;
      status: string;
      /** Who chose the plan (their account id): stamped by the api on every save, never read from a client
       *  (section-library.md "Who chose the plan"). Absent on a form saved before it, or on a copy: its owner. */
      chosenBy?: string;
    };

export type SiteSeo = {
  /** The meta description and social card text; absent uses the site's. */
  description?: string;
  /** The social card picture's address; absent uses the site's. */
  image?: string;
  /** Kept out of search engines and the sitemap. */
  noIndex?: true;
};

export type SitePage = {
  id: string;
  /** Its path: `/` (the home page), `/menu`, `/journal/[slug]` (one page per connected item). ./routes.ts checks it. */
  route: string;
  /** Its title: the Pages panel's label, the nav link and the browser tab. */
  title: string;
  seo?: SiteSeo;
  /** Left out of the header's navigation. Absent shows it there. */
  nav?: false;
};

/** A part saved to reuse on many pages (Save as Component), changed in one place. */
export type SiteComponent = {
  id: string;
  name: string;
  kind: SectionKind;
  root: SiteNode;
  /** The Section Library variant it was saved from, which a placed use takes (a Concept Graphic's graphic). */
  variant?: string;
  /** A Concept Graphic's rows (section-library.md "Concept graphics"): every use draws and edits these. */
  concept?: SiteConcept;
};

export type SiteSettings = {
  /** The site's name: the header's wordmark default and the browser tab's suffix. */
  name: string;
  /** The default meta description and social card. */
  description?: string;
  socialImage?: string;
  /** The tab icon's address; absent draws the name's first letter in the accent. */
  favicon?: string;
  /** The published site's language (BCP 47), `en-GB` by default. */
  language?: string;
  /** The livedesign design the site was made from (Started From). */
  startedFrom?: { designId: string; name: string };
  /** The template it was made from (a label for the Explorer and telemetry). */
  template?: string;
};

/** A whole site: on `Tab.site`. */
export type Site = {
  /** The format version; 1. */
  v: 1;
  settings: SiteSettings;
  theme: SiteTheme;
  /** Its pages, in the Pages panel's and the navigation's order; exactly one has the route `/`. */
  pages: SitePage[];
  /** Every section, site-wide ones included; a page's sections are those with its id, in this list's order. */
  sections: SiteSection[];
  components?: SiteComponent[];
};

// --- Limits --------------------------------------------------------------------------------------------------------

export const SITE_LIMITS = {
  pages: 60,
  sections: 600,
  /** Nodes in one section's tree. */
  nodes: 400,
  /** Depth of a section's tree, the section included. */
  depth: 8,
  components: 60,
  routeLength: 80,
  titleLength: 80,
  textLength: 4000,
  descriptionLength: 300,
  nameLength: 80,
} as const;
