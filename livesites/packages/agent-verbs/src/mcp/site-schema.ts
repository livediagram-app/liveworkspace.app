// The site tools' input and output shapes (docs/specs/024-agents/site-for-agents.md, docs/specs/015-api/mcp-server.md
// §4.9h): change_site, list_site_layouts and publish_site. One flat change object keeps the tool list small; the api reads each change
// strictly and refuses one naming the change and what it takes, so the schema here only names the fields.
import { z } from 'zod';
import { SITE_CHANGE_OPS, SITE_CHANGES_MAX } from '@livesites/api-schema';
import {
  BASE_SIZE_MAX,
  BUILT_IN_IMAGES,
  BASE_SIZE_MIN,
  BODY_FONTS,
  DARK_MODES,
  HEADING_FONTS,
  POSTER,
  PAGE_TRANSITIONS,
  TRANSITION_SPEEDS,
  PALETTE_ROLES,
  SCALE_MAX,
  SCALE_MIN,
  THEME_MOTIONS,
  THEME_PRESETS,
  THEME_SHAPES,
} from '@livesites/design/site';
import { SITE_TEMPLATES } from '@livesites/templates/site';

/** A few site template ids, from five categories, to show what an id looks like. */
const SITE_TEMPLATE_EXAMPLES = ['bakery', 'plumber', 'yoga', 'wedding', 'charity']
  .filter((id) => SITE_TEMPLATES.some((t) => t.id === id))
  .join(', ');

const siteId = z.string().describe('The site (from find_sites).');
const tabId = z.string().optional().describe('The tab. Absent: the first tab.');
const page = z
  .union([z.string(), z.number().int().min(1)])
  .describe(
    'A page: its id, route (/menu), place (1 first) or title; "@new" the one this call added last.',
  );
const section = z
  .string()
  .describe(
    'A section: its id (the site view prints them), "header", "footer", or "@new" (added last).',
  );
const content = z
  .record(z.string(), z.unknown())
  .describe(
    `Words and pictures by role: eyebrow, heading, body, note, brand, image {src, alt, art: a built-in picture (${BUILT_IN_IMAGES.map((b) => b.id).join(', ')}) shown while there is no src; show, keep (top-left, left, center...): this picture's own choice}, buttons [{text, page|url|email}], ` +
      "items [{title, subtitle, text, meta, image, icon, points, button, link}] (subtitle: a features item's line under its title, such as a company; meta there: its dates or price; link {page|url|email}: a Work project's, whose image may be the linked page's share picture: image {src, share: true}; a Logos item's image may name a built-in logo mark: image {mark}; a point is words, or {text, page | url | email} for a footer column's line that links), fields [{title, meta}], details (features, where each meta sits: above|beside|column, the last in features.list), pictures {show: whole (never cut: logos, words, screenshots) | own (its own shape) | fill (cut to its frame: photos), shape: auto|1/1|4/3|4/5|16/9|21/9, size: small|medium|large|full (work.showcase)} for work, gallery, features and hero, " +
      "concept {rows: [{label, note?}], label?} (a concept.* graphic's rows in order, within its fewest and most, a note where it draws one; label is a cycle's or hub's centre, alone it changes only that). fill_section keeps what is left out (items matched by place, or by an id); add_section fills it with sample words; null leaves a part out on both. Keep a hero heading under 60 letters, the rest in its body; Display, the biggest size, goes once on a page, in its hero.",
  );

// Each op's fields, in one line an agent reads beside the op: cheaper in the tool list than a field each.
const OPS_GUIDE =
  // Too many templates to list in every tools/list: a few to show the shape, the rest from list_templates.
  `start {template (an id from list_templates: ${SITE_TEMPLATE_EXAMPLES}, ...) | blank: true | describe: words; name?, replace?}; ` +
  'add_page {title, route?, at?, nav?, sections?: [{variant, content?}]}; ' +
  'set_page {page, title?, route?, home?: true, nav?, description?, socialImage?, noIndex?}; move_page {page, to}; ' +
  'duplicate_page {page}; remove_page {page}; add_section {variant, page? (needed on a site of several pages; not for header or footer), content?, at?}; ' +
  'move_section {section, to, page?}; duplicate_section {section}; remove_section {section}; ' +
  'swap_section {section, variant?} (another layout of its kind; none: the next); fill_section {section, content}; ' +
  'set_header {sticky: true (it stays in view as visitors scroll) | false}; ' +
  'add_item {section, item? (after it), content?, group? (items|fields|paragraphs|buttons)}; duplicate_item, remove_item ' +
  '{section, item}; move_item {section, item, to} (item: an Item node’s id or its place); ' +
  'set_node {section, node, props, at?: desktop|tablet|phone}; reset_node {section, node, at: tablet|phone, keys}; ' +
  'set_media {section, node? | item?, url (YouTube, Vimeo, MP4 or WebM; a website; or one of our files, with make_public: true once the person agrees), title?, start?, load?: press|near, height?, remove?: true}; ' +
  `theme {preset? (${THEME_PRESETS.map((p) => p.id).join(', ')}), heading? (${HEADING_FONTS.map((f) => f.id).join(', ')}), body? (${BODY_FONTS.map((f) => f.id).join(', ')}), headingWeight?, capitals?, ` +
  `scale? (heading sizes, ${SCALE_MIN}-${SCALE_MAX}: about 1.25 for a calm site, 1.33 for a bold one), posterHeadings? (true only for a band, festival, club or launch: a hero heading of ${POSTER.letters} letters or fewer drawn larger), baseSize? (${BASE_SIZE_MIN}-${BASE_SIZE_MAX}), palette? {${PALETTE_ROLES.join(', ')}: hex}, locks?, ` +
  `shape? (${THEME_SHAPES.join('|')}), motion? (${THEME_MOTIONS.join('|')}), darkMode? (${DARK_MODES.join('|')}), ` +
  `transition? (${PAGE_TRANSITIONS.join('|')}), transitionSpeed? (${TRANSITION_SPEEDS.join('|')}), fixContrast?: true}; ` +
  'settings {name?, description?, language?, favicon?, socialImage?} (picture addresses, as a src; null clears); connect {section, source, postsUnder?}; disconnect {section}.';

const siteChange = z
  .object({
    op: z.enum(SITE_CHANGE_OPS).describe(`What to do, and its fields: ${OPS_GUIDE}`),
    page: page.optional(),
    section: section.optional(),
    variant: z
      .string()
      .optional()
      .describe(
        'A Section Library layout, "<kind>.<name>": list_site_layouts says what each holds.',
      ),
    content: content.optional(),
    props: z
      .record(z.string(), z.unknown())
      .optional()
      .describe(
        'set_node: Design props (text, textStyle, color, background, padding, gap, align, columns, src, alt, art, link, hidden, opacity (per cent)...); null clears one. src is a picture address (https://, or /api/images/<id>?d=<site> for a gallery picture); art names a built-in picture by id.',
      ),
    source: z
      .record(z.string(), z.unknown())
      .optional()
      .describe(
        'connect: the item (find_items finds it), {itemId, name} and articles {show, count}, form {tabId, code}, design {tabId, pages, show}, docs {startTab?}.',
      ),
  })
  .passthrough()
  .describe('One site change: its op and that op’s fields.');

export const changeSiteShape = {
  siteId,
  tabId,
  changes: z
    .array(siteChange)
    .min(1)
    .max(SITE_CHANGES_MAX)
    .describe(`Up to ${SITE_CHANGES_MAX} changes, applied in order as one edit.`),
};

export const changeSiteOutput = {
  siteId: z.string().describe('The site.'),
  tabId: z.string().describe('The tab.'),
  rev: z.number().describe('Its revision after.'),
  lines: z.array(z.string()).describe('What each change did.'),
  pages: z
    .array(z.object({}).passthrough())
    .describe('Every page: place, id, route, title, sections.'),
  checks: z
    .array(z.string())
    .describe('Route and contrast problems, and sample text left in what it changed.'),
  url: z.string().describe('Opens it in the editor.'),
};

export const listSiteLayoutsShape = {
  layout: z
    .string()
    .min(1)
    .max(60)
    .describe('A section kind (features), or one layout (features.list).'),
};

const fact = z.string().optional();
export const listSiteLayoutsOutput = {
  kind: z.string().describe('The section kind.'),
  about: z.string().describe('What it is for.'),
  layouts: z
    .array(
      z.object({
        layout: z.string().describe('Its id: add_section’s variant.'),
        goodFor: z.string().describe('When to choose it.'),
        look: z.string().describe('Its look.'),
        draws: z.string().describe('The parts of its own it draws.'),
        items: fact.describe('How many items it holds and what it draws of each.'),
        itemsLeaveOut: fact.describe('Item parts it does not draw.'),
        largest: z.string().describe('Its largest text.'),
        picture: fact.describe('Its pictures’ shape.'),
        background: fact.describe('Its background, when not the page’s.'),
        comesWith: fact.describe(
          'Sample parts it adds where you leave one out: null leaves it out.',
        ),
      }),
    )
    .describe('Its layouts.'),
};

export const publishSiteShape = {
  siteId,
  name: z
    .string()
    .optional()
    .describe('First publish: the free address name, livesites.app/live/<name>.'),
  unpublish: z.literal(true).optional().describe('Take the site down instead.'),
};

export const publishSiteOutput = {
  siteId: z.string().describe('The site.'),
  state: z.string().describe('never, live, unpublished, suspended or taken-down.'),
  url: z.string().nullable().describe('Its address.'),
  changes: z.number().nullable().describe('Changes not yet live.'),
  warnings: z.array(z.string()).describe('What to look at: sample text, buttons with no link.'),
};
