// An agent's site changes, `POST /api/sites/:id/tabs/:tabId/site` (docs/specs/024-agents/site-for-agents.md
// "change_site"): the wire shapes of the request, the answer and the refusals. The route reads every change strictly
// (@livesites/edit-operations parseSiteRequest) and applies them in order over the editor's own edits.

/** The most changes one call carries. */
export const SITE_CHANGES_MAX = 50;

export const SITE_CHANGE_OPS = [
  'start',
  'add_page',
  'set_page',
  'move_page',
  'duplicate_page',
  'remove_page',
  'add_section',
  'move_section',
  'duplicate_section',
  'remove_section',
  'swap_section',
  'set_header',
  'fill_section',
  'add_item',
  'duplicate_item',
  'remove_item',
  'move_item',
  'set_node',
  'reset_node',
  'set_media',
  'theme',
  'settings',
  'connect',
  'disconnect',
] as const;

/** A page: its id, route (`/menu`), place (1 first) or title; `@new` the page this call added last. */
export type SitePageRef = string | number;
/** A section: its id, `header` or `footer`; `@new` the section this call added last. */
export type SiteSectionRef = string;
/** An item in a section's list (a plan, a question; section-library.md "Items"): its node id, the id of a node inside
 *  it, its place among its group's (1 first), or `@new` the item this call added last. */
export type SiteItemRef = string | number;
/** Which of a section's lists: its items (the default), a contact form's fields, or its own paragraphs or buttons. */
export type SiteItemGroupInput = 'items' | 'fields' | 'paragraphs' | 'buttons';
/** How a picture sits in its frame: all of it on a soft ground, a frame of its own shape, or cut to fill the frame. */
export type SitePictureShow = 'whole' | 'own' | 'fill';
export type SitePictureInput = {
  src?: string;
  alt?: string;
  /** `src` is the share picture (Open Graph image) of the website its item links to. */
  share?: boolean;
  /** This picture's own choice, in a section with one for all of them. */
  show?: SitePictureShow;
  /** The part kept in view when it is cut: `left`, `top-right`... */
  keep?: string;
  shape?: string;
};
export type SiteButtonInput = { text: string } & Partial<{
  page: SitePageRef;
  url: string;
  email: string;
}>;
/** Where a project in a Work section goes: a page by its ref, an address or an email. */
export type SiteLinkInput = Partial<{ page: SitePageRef; url: string; email: string }>;
export type SiteItemInput = {
  title?: string;
  /** A Features item's line under its title. */
  subtitle?: string;
  text?: string;
  /** A small line: a role, a price, a Features item's dates. */
  meta?: string;
  image?: SitePictureInput;
  icon?: string;
  points?: string[];
  button?: SiteButtonInput;
  link?: SiteLinkInput;
};
/** A section's words and pictures by role (the Section Library's content). */
export type SiteContentInput = {
  eyebrow?: string;
  heading?: string;
  body?: string;
  note?: string;
  brand?: string;
  image?: SitePictureInput;
  buttons?: SiteButtonInput[];
  items?: SiteItemInput[];
  fields?: { title?: string; meta?: string }[];
  /** Where a Features section's items show their meta. */
  details?: 'above' | 'beside' | 'column';
  /** How a Work, Gallery, Features or Hero section's pictures sit in their frames; `size` is Showcase's. */
  pictures?: {
    show?: SitePictureShow;
    shape?: string;
    size?: 'small' | 'medium' | 'large' | 'full' | 480 | 720 | 960;
  };
};

export type SiteSectionInput = { variant: string; content?: SiteContentInput };

export type SiteBreakpointInput = 'desktop' | 'tablet' | 'phone';

export type SiteChange =
  | {
      op: 'start';
      template?: string;
      blank?: boolean;
      /** Describe It's reply, read by the route with the editor's reader. */
      described?: string;
      name?: string;
      replace?: boolean;
    }
  | {
      op: 'add_page';
      title: string;
      route?: string;
      at?: number;
      nav?: boolean;
      sections?: SiteSectionInput[];
    }
  | {
      op: 'set_page';
      page: SitePageRef;
      title?: string;
      route?: string;
      home?: boolean;
      nav?: boolean;
      description?: string | null;
      /** The page's own social picture (a picture address); null goes back to the site's. */
      socialImage?: string | null;
      noIndex?: boolean;
    }
  | { op: 'move_page'; page: SitePageRef; to: number }
  | { op: 'duplicate_page'; page: SitePageRef }
  | { op: 'remove_page'; page: SitePageRef }
  | {
      op: 'add_section';
      /** May be left out on a site of one page, and for a header or footer. */
      page?: SitePageRef;
      variant: string;
      content?: SiteContentInput;
      at?: number;
    }
  | { op: 'move_section'; section: SiteSectionRef; to: number; page?: SitePageRef }
  | { op: 'duplicate_section'; section: SiteSectionRef }
  | { op: 'remove_section'; section: SiteSectionRef }
  | { op: 'swap_section'; section: SiteSectionRef; variant?: string }
  /** The header on every page: whether it stays in view as visitors scroll. */
  | { op: 'set_header'; sticky: boolean }
  | { op: 'fill_section'; section: SiteSectionRef; content: SiteContentInput }
  | {
      op: 'add_item';
      section: SiteSectionRef;
      /** The new one goes after this item; absent, at the end. */
      item?: SiteItemRef;
      content?: SiteItemInput | { title?: string; meta?: string };
      group?: SiteItemGroupInput;
    }
  | { op: 'duplicate_item'; section: SiteSectionRef; item: SiteItemRef; group?: SiteItemGroupInput }
  | { op: 'remove_item'; section: SiteSectionRef; item: SiteItemRef; group?: SiteItemGroupInput }
  | {
      op: 'move_item';
      section: SiteSectionRef;
      item: SiteItemRef;
      to: number;
      group?: SiteItemGroupInput;
    }
  | {
      op: 'set_node';
      section: SiteSectionRef;
      node: string;
      props: Record<string, unknown>;
      at?: SiteBreakpointInput;
    }
  | {
      op: 'reset_node';
      section: SiteSectionRef;
      node: string;
      at: Exclude<SiteBreakpointInput, 'desktop'>;
      keys: string[];
    }
  | {
      op: 'set_media';
      section: SiteSectionRef;
      /** The picture it takes the place of: a node, or an item's. Absent: the section's first. */
      node?: string;
      item?: SiteItemRef;
      /** A video's, a website's or one of our own files' link; absent changes what is there. */
      url?: string;
      title?: string;
      /** A video's: where it starts and its length, in seconds or "4:12"; a file's captions (WebVTT). */
      start?: string | number;
      length?: string | number;
      captions?: string;
      /** A website's button. */
      button?: string;
      load?: 'press' | 'near';
      large?: boolean;
      bar?: boolean;
      /** An embed's height in px; `at` for a smaller size. */
      height?: number;
      at?: SiteBreakpointInput;
      /** One tab of our own file, by its id; absent shows them all. */
      tab?: string;
      /** Our own file becomes public: anyone who visits the site can see it. */
      make_public?: boolean;
      /** Back to the picture. */
      remove?: true;
    }
  | {
      op: 'theme';
      preset?: string;
      heading?: string;
      body?: string;
      headingWeight?: number;
      capitals?: boolean;
      /** A hero heading of 24 letters or fewer may be drawn larger than Display. */
      posterHeadings?: boolean;
      scale?: number;
      baseSize?: number;
      palette?: Record<string, string>;
      locks?: string[];
      shape?: string;
      motion?: string;
      darkMode?: string;
      transition?: string;
      transitionSpeed?: string;
      fixContrast?: boolean;
    }
  | {
      op: 'settings';
      name?: string;
      description?: string | null;
      language?: string;
      /** A picture address (https, or a gallery picture's); null puts back the automatic one. */
      favicon?: string | null;
      /** The picture shared links show; null for none. */
      socialImage?: string | null;
    }
  | {
      op: 'connect';
      section: SiteSectionRef;
      source: Record<string, unknown>;
      postsUnder?: string | null;
    }
  | { op: 'disconnect'; section: SiteSectionRef };

export type SiteChangesRequest = { changes: SiteChange[] };

/** A page as an answer lists it. */
export type SitePageLine = {
  place: number;
  id: string;
  route: string;
  title: string;
  sections: number;
  home?: true;
};

export type SiteChangesAnswer = {
  tab: { id: string; rev: number };
  /** One line a change: `+` added, `~` changed, `-` removed. */
  lines: string[];
  pages: SitePageLine[];
  /** Route problems and failing contrast pairs, as the editor shows them; empty when all is well. */
  checks: string[];
};

export type SiteRefusalCode =
  | 'invalid_request'
  | 'invalid_change'
  | 'no_site'
  | 'has_site'
  | 'template_unknown'
  | 'described_unreadable'
  | 'page_unknown'
  | 'section_unknown'
  | 'node_unknown'
  | 'variant_unknown'
  | 'route_invalid'
  | 'prop_invalid'
  | 'theme_invalid'
  | 'source_invalid'
  | 'media_invalid'
  | 'media_needs_public'
  | 'media_not_shareable'
  | 'too_long'
  | 'limit'
  | 'not_allowed';

export type SiteRefusal = { code: SiteRefusalCode; message: string; change?: number };
