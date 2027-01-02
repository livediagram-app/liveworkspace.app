// A section's words and pictures, and a node's props, as an agent gives them (docs/specs/024-agents/site-for-agents.md
// "Content", "Props"): read into the Section Library's `SectionContent` and the model's `NodeProps`, every value
// checked by the model's own reader. A link names a page by its ref; words past the model's limits are refused, never
// cut silently.
import { isRecord } from '@livesites/design';
import {
  BUILT_IN_IMAGES,
  LOGO_MARKS,
  SITE_DESIGNS,
  SITE_LIMITS,
  isSharePicture,
  parseProps,
  safeHref,
  safeSrc,
  type NodeProps,
  type Site,
  type SiteLink,
} from '@livesites/design/site';
import type {
  ButtonContent,
  GivenContent,
  GivenItem,
  ImageContent,
  ItemContent,
  SectionContent,
} from '@livesites/templates/site';
import type { SiteButtonInput } from '@livesites/api-schema';
import { pageOf, sectionOf, type Added } from './refs';
import { frameGiven, lookOf } from './look';
import { SiteRefused } from './refused';

const ITEMS_MAX = 24;
const POINTS_MAX = 12;
const BUTTONS_MAX = 4;
/** A link's address: http(s), a path on the site, or a place on the page. */
const URL_START = /^(https?:\/\/|\/|#)/i;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}$/;

function words(
  v: unknown,
  field: string,
  max: number = SITE_LIMITS.textLength,
): string | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== 'string')
    throw new SiteRefused('invalid_change', `${field} is words (a string).`);
  if (v.length > max)
    throw new SiteRefused('too_long', `${field} is ${v.length} characters; it holds ${max}.`);
  return v;
}

function picture(v: unknown, field: string): ImageContent | undefined {
  if (v === undefined || v === null) return undefined;
  if (!isRecord(v))
    throw new SiteRefused(
      'invalid_change',
      `${field} is { src, alt, art, mark, share, show, keep, shape }.`,
    );
  const src = words(v.src, `${field}.src`, 2000);
  if (src !== undefined && src !== '' && !safeSrc(src))
    throw new SiteRefused('invalid_change', `${field}.src is an https address of a picture.`);
  if (v.share !== undefined && v.share !== null && typeof v.share !== 'boolean')
    throw new SiteRefused('invalid_change', `${field}.share is true or false.`);
  const alt = words(v.alt, `${field}.alt`, 300);
  // A built-in picture by its id (site-model.md "Sections and nodes"), shown while there is no src.
  const art =
    v.art === undefined || v.art === null
      ? undefined
      : BUILT_IN_IMAGES.find((b) => b.id === v.art)?.id;
  if (v.art !== undefined && v.art !== null && !art)
    throw new SiteRefused(
      'invalid_change',
      `${field}.art is a built-in picture: ${BUILT_IN_IMAGES.map((b) => b.id).join(', ')}.`,
    );
  // A logo's built-in mark (section-library.md "A logo may be a picture"), shown while there is no src.
  const mark =
    v.mark === undefined || v.mark === null
      ? undefined
      : LOGO_MARKS.find((m) => m.id === v.mark)?.id;
  if (v.mark !== undefined && v.mark !== null && !mark)
    throw new SiteRefused(
      'invalid_change',
      `${field}.mark is a built-in logo mark: ${LOGO_MARKS.map((m) => m.id).join(', ')}.`,
    );
  return {
    ...(src ? { src } : {}),
    ...(src && v.share === true ? { shareSrc: src } : {}),
    ...(alt ? { alt } : {}),
    ...(art ? { art } : {}),
    ...(mark ? { mark } : {}),
    ...frameGiven(v, field),
  };
}

/** A link as an agent names it: `{ page }`, `{ url }`, `{ email }` or `{ section }`, or the model's own shape. */
export function linkOf(site: Site, v: unknown, field: string, added: Added): SiteLink {
  if (!isRecord(v))
    throw new SiteRefused(
      'invalid_change',
      `${field} is { page }, { url }, { email } or { section }.`,
    );
  if (v.page !== undefined || (v.kind === 'page' && typeof v.pageId === 'string')) {
    const ref = (v.page ?? v.pageId) as string | number;
    return { kind: 'page', pageId: pageOf(site, ref, added).id };
  }
  const url = v.url;
  if (typeof url === 'string') {
    if (url.length > 2000 || !URL_START.test(url.trim()) || !safeHref(url))
      throw new SiteRefused(
        'invalid_change',
        `${field}.url is an http(s) address or a path such as /menu.`,
      );
    return { kind: 'url', url: url.trim() };
  }
  if (typeof v.email === 'string') {
    if (!EMAIL.test(v.email.trim()))
      throw new SiteRefused('invalid_change', `${field}.email is an email address.`);
    return { kind: 'email', email: v.email.trim() };
  }
  const section = v.section ?? v.sectionId;
  if (typeof section === 'string')
    return { kind: 'section', sectionId: sectionOf(site, section, added).id };
  throw new SiteRefused(
    'invalid_change',
    `${field} is { page }, { url }, { email } or { section }.`,
  );
}

function buttonOf(site: Site, v: unknown, field: string, added: Added): ButtonContent {
  if (!isRecord(v))
    throw new SiteRefused('invalid_change', `${field} is { text, page | url | email }.`);
  const b = v as SiteButtonInput;
  const text = words(b.text, `${field}.text`, 80) ?? '';
  const hasLink = b.page !== undefined || b.url !== undefined || b.email !== undefined;
  return { text, ...(hasLink ? { link: linkOf(site, v, field, added) } : {}) };
}

function list<T>(
  v: unknown,
  field: string,
  max: number,
  each: (x: unknown, at: string) => T,
): T[] | undefined {
  if (v === undefined || v === null) return undefined;
  if (!Array.isArray(v)) throw new SiteRefused('invalid_change', `${field} is a list.`);
  if (v.length > max) throw new SiteRefused('limit', `${field} holds at most ${max}.`);
  return v.map((x, i) => each(x, `${field}[${i}]`));
}

/** An agent's item (add_item's content) as the Section Library's. */
export function itemOf(site: Site, v: unknown, field: string, added: Added): ItemContent {
  if (!isRecord(v))
    throw new SiteRefused(
      'invalid_change',
      `${field} is { title, subtitle, text, meta, image, icon, points, button, link }.`,
    );
  const out: ItemContent = {};
  const title = words(v.title, `${field}.title`, 300);
  const subtitle = words(v.subtitle, `${field}.subtitle`, 300);
  const text = words(v.text, `${field}.text`);
  const meta = words(v.meta, `${field}.meta`, 300);
  const image = picture(v.image, `${field}.image`);
  const icon = words(v.icon, `${field}.icon`, 40);
  // A point is its words, or a line that links (a footer column's: `{ text, page | url | email }`).
  const read = list(v.points, `${field}.points`, POINTS_MAX, (x, at): ButtonContent =>
    isRecord(x) ? buttonOf(site, x, at, added) : { text: words(x, at, 300) ?? '' },
  );
  const points = read?.map((p) => p.text);
  const pointLinks = read?.some((p) => p.link) ? read.map((p) => p.link ?? null) : undefined;
  if (title !== undefined) out.title = title;
  if (subtitle !== undefined) out.subtitle = subtitle;
  if (text !== undefined) out.text = text;
  if (meta !== undefined) out.meta = meta;
  if (image) out.image = image as ItemContent['image'];
  if (icon) out.icon = icon;
  if (points) out.points = points;
  if (pointLinks) out.pointLinks = pointLinks;
  if (v.button !== undefined && v.button !== null)
    out.button = buttonOf(site, v.button, `${field}.button`, added);
  if (v.link !== undefined && v.link !== null)
    out.link = linkOf(site, v.link, `${field}.link`, added);
  // Kept, so it is still known for one once its link changes.
  if (out.image && isSharePicture(out.image, out.link))
    out.image = { ...out.image, shareSrc: out.image.src };
  return out;
}

/** A new field's words: its label and kind. */
export function fieldContent(v: unknown): { title?: string; meta?: string } {
  if (!isRecord(v))
    throw new SiteRefused('invalid_change', 'A field’s content is { title, meta }.');
  const out: { title?: string; meta?: string } = {};
  if (v.title !== undefined) {
    if (typeof v.title !== 'string' || !v.title.trim() || v.title.length > 120)
      throw new SiteRefused(
        'invalid_change',
        'content.title is the field’s label, 1 to 120 characters.',
      );
    out.title = v.title.trim();
  }
  if (v.meta !== undefined) {
    if (v.meta !== 'text' && v.meta !== 'email' && v.meta !== 'textarea' && v.meta !== 'select')
      throw new SiteRefused(
        'invalid_change',
        'content.meta is the field’s kind: text, email, textarea or select.',
      );
    out.meta = v.meta;
  }
  return out;
}

const CONTENT_KEYS = new Set([
  'eyebrow',
  'heading',
  'body',
  'note',
  'brand',
  'image',
  'buttons',
  'items',
  'fields',
  // A Concept Graphic's rows, read apart (./concept.ts): they are not the section's words.
  'concept',
  // A section's own look (./look.ts).
  'details',
  'pictures',
]);

// The parts null (or empty words) takes away, of a section and of an item: as a null prop is cleared by set_node.
const SECTION_WORDS = ['eyebrow', 'heading', 'body', 'note', 'brand'] as const;
const SECTION_PARTS = [...SECTION_WORDS, 'image', 'buttons', 'items', 'fields'] as const;
const ITEM_WORDS = ['title', 'subtitle', 'text', 'meta', 'icon'] as const;
const ITEM_PARTS = [...ITEM_WORDS, 'image', 'points', 'button', 'link'] as const;

/** Which of `parts` are given as null, or as empty words. */
function takenAway<K extends string>(
  v: Record<string, unknown>,
  parts: readonly K[],
  words: readonly K[],
): K[] {
  return parts.filter(
    (k) => v[k] === null || (words.includes(k) && typeof v[k] === 'string' && !v[k].trim()),
  );
}

const without = <T extends object>(content: T, parts: readonly (keyof T)[]): T => {
  const out = { ...content };
  for (const k of parts) delete out[k];
  return out;
};

/** An item of a section's list as it is given: its content, the item its `id` names and what it takes away. */
function givenItemOf(site: Site, v: unknown, field: string, added: Added): GivenItem {
  const content = itemOf(site, v, field, added);
  const raw = v as Record<string, unknown>;
  const gone = takenAway(raw, ITEM_PARTS, ITEM_WORDS);
  if (raw.id !== undefined && raw.id !== null && typeof raw.id !== 'string')
    throw new SiteRefused(
      'invalid_change',
      `${field}.id is an item's node id, as the site view's ref prints it.`,
    );
  return {
    content: without(content, gone),
    without: gone,
    ...(raw.id ? { id: raw.id.trim() } : {}),
  };
}

/** An agent's content as the Section Library's, with the parts it takes away and the items it names. */
export function givenOf(site: Site, v: unknown, added: Added): GivenContent {
  if (!isRecord(v))
    throw new SiteRefused(
      'invalid_change',
      'content is { eyebrow, heading, body, note, brand, image, buttons, items, fields, concept, details, pictures }.',
    );
  const unknown = Object.keys(v).filter((k) => !CONTENT_KEYS.has(k));
  if (unknown.length)
    throw new SiteRefused(
      'invalid_change',
      `content takes eyebrow, heading, body, note, brand, image, buttons, items, fields, concept, details and pictures, not ${unknown.join(', ')}.`,
    );
  const out: SectionContent = {};
  for (const k of SECTION_WORDS) {
    const w = words(
      v[k],
      `content.${k}`,
      k === 'body' || k === 'note' ? SITE_LIMITS.textLength : 300,
    );
    if (w !== undefined) out[k] = w;
  }
  const image = picture(v.image, 'content.image');
  if (image) out.image = image;
  const buttons = list(v.buttons, 'content.buttons', BUTTONS_MAX, (x, at) =>
    buttonOf(site, x, at, added),
  );
  if (buttons) out.buttons = buttons;
  const items =
    list(v.items, 'content.items', ITEMS_MAX, (x, at) => givenItemOf(site, x, at, added)) ?? [];
  if (v.items !== undefined && v.items !== null) out.items = items.map((i) => i.content);
  const fields = list(v.fields, 'content.fields', ITEMS_MAX, (x, at) => {
    if (!isRecord(x)) throw new SiteRefused('invalid_change', `${at} is { title, meta }.`);
    const title = words(x.title, `${at}.title`, 120);
    const meta = words(x.meta, `${at}.meta`, 40);
    return { ...(title ? { title } : {}), ...(meta ? { meta } : {}) };
  });
  if (fields) out.fields = fields;
  const look = lookOf(v);
  if (look) out.look = look;
  const gone = takenAway(v, SECTION_PARTS, SECTION_WORDS);
  return { content: without(out, gone), without: gone, items };
}

/** An agent's content as the Section Library's. */
export const contentOf = (site: Site, v: unknown, added: Added): SectionContent =>
  givenOf(site, v, added).content;

// What each prop takes, for a refusal (the model's NodeProps, docs/specs/030-site/site-model.md "Sections and nodes").
const PROP_TAKES: Readonly<Record<keyof NodeProps, string>> = {
  direction: 'row, column or grid',
  columns: 'a whole number 1 to 6',
  gap: 'a space token: none, 2xs, xs, sm, md, lg, xl, 2xl, 3xl, 4xl',
  padding: 'a space token: none, 2xs, xs, sm, md, lg, xl, 2xl, 3xl, 4xl',
  align: 'start, center, end or stretch',
  justify: 'start, center, end or between',
  wrap: 'true or false',
  phoneLayout: 'stack, swipe or two-up',
  grow: 'a number 0 to 6',
  reverse: 'true or false',
  equalHeight: 'true or false',
  over: 'true or false: a group whose children lie over each other, centred (words over a film)',
  media: 'use the set_media change: a video or an embed takes the picture’s place',
  video: 'use the set_media change',
  embed: 'use the set_media change',
  mediaHeight: 'px, 160 to 1600: how tall an embed is (its shape sets it by default)',
  mediaLook: 'window, cover, wash, row, card or column: how a layout dresses a video or an embed',
  ruled: 'true or false: a grid with hairlines between and round its children, no gap',
  marquee: 'true or false: a row that scrolls sideways without end, pausing under the pointer',
  bleed:
    "true or false: a group straight in a section that runs past its width to the window's edges",
  spacing: 'none, tight, compact, normal or roomy',
  width: 'narrow, normal, wide, wider or full',
  tall: 'true or false',
  pictures: 'use fill_section with content.pictures { show, shape, size }',
  details: 'use fill_section with content.details: a Features section lays its items out for it',
  sticky: 'true or false: a header that stays in view (set_header does this)',
  background: `a colour { "token": <palette role> } or { "hex": "#rrggbb" }; or { "kind": "gradient", "from": <colour>, "to": <colour>, "angle"?: degrees, "moving"?: true }, { "kind": "design", "design": ${SITE_DESIGNS.map((d) => `"${d}"`).join(' | ')}, "variant"?: <one of the design's styles>, "intensity"?: 0.1 to 1, "moving"?: true (a design that moves) }, { "kind": "pattern", "pattern": "dots" | "grid" | "lines", "ground"?: <colour>, "ink"?: <colour> }`,
  color: '{ "token": <palette role> } or { "hex": "#rrggbb" }',
  border: '{ "token": <palette role> } or { "hex": "#rrggbb" }',
  radius: 'none, theme or pill',
  opacity:
    "a whole per cent, 0 to 100: how much of the node shows (a section's: the whole of it; 100 by default)",
  hidden: 'true or false',
  text: `words, at most ${SITE_LIMITS.textLength} characters`,
  textStyle: 'display, h1, h2, h3, lead, body, small or eyebrow',
  textAlign: 'start, center or end',
  measure: 'a number of characters 10 to 120',
  nowrap: 'true or false',
  variant: 'primary, secondary or ghost',
  link: '{ "page": <page ref> }, { "url" }, { "email" } or { "section": <id> }',
  src: 'an https address of a picture, or a gallery picture /api/images/<id>?d=<site>',
  shareSrc: 'the address in src, when it is the share picture of the website its item links to',
  originalSrc:
    'the picture src was cut out of by Remove Background (a picture address as src); set null to forget it',
  alt: 'words describing the picture',
  art: `a built-in picture: ${BUILT_IN_IMAGES.map((b) => b.id).join(', ')}`,
  aspect: '"16/9", "4/3", "1/1", "3/4", "21/9" (any w/h) or "auto"',
  fit: 'cover or contain',
  show: "whole, own or fill: this picture's own choice in a section with one for all of them (null follows the section's)",
  shape:
    '"16/9", "4/3", "1/1", "4/5" (any w/h): this frame whatever its layout (null follows the section)',
  focus:
    'the part kept when the picture is cut to its frame: top-left, top, top-right, left, center, right, bottom-left, bottom or bottom-right',
  imageWidth: 'px, 24 to 1280',
  logo: "true: the picture is drawn as a logo (a Logos section's), as tall as its section's logoHeight",
  mark: `a built-in logo mark a logo draws while it has no picture: ${LOGO_MARKS.map((m) => m.id).join(', ')}`,
  logoTone:
    "original or mono: a Logos section's logo colours (mono, the default, greys them until pointed at)",
  logoHeight: 'px, 20 to 96: how tall a Logos section draws its logos (36 by default)',
  icon: 'an icon id',
  fieldKind: 'text, email, textarea or select',
  placeholder: 'words',
  reveal: 'theme or none',
  anim: '{ "effect": fade, fade-up, fade-down, fade-left, fade-right, zoom-in, zoom-out, blur-in, slide-up, flip or rise, "duration"?: ms 100 to 3000, "delay"?: ms 0 to 3000, "easing"?: smooth, bouncy, snappy or linear, "repeat"?: true, "stagger"?: ms 20 to 1000 between a group\'s children }: its entrance as it scrolls into view, the same at every size',
  hover: 'lift, grow, glow or tilt (a button, a group or a picture)',
  bgMedia: 'picture or video, behind a section or group (null for none)',
  bgSrc:
    "the background picture or a video's poster: an https address, or a gallery picture /api/images/<id>?d=<site>",
  bgOriginalSrc:
    'the background picture bgSrc was cut out of by Remove Background (as originalSrc); set null to forget it',
  bgArt: `a built-in background picture: ${BUILT_IN_IMAGES.map((b) => b.id).join(', ')}`,
  bgVideo: 'an https address of an MP4 or WebM file (muted, looping; never on a phone)',
  bgFit: 'cover or contain',
  bgFocus: 'top-left, top, top-right, left, center, right, bottom-left, bottom or bottom-right',
  bgOverlay: '{ "token": <palette role> } or { "hex": "#rrggbb" }: a tint the words follow',
  bgOverlayOpacity: 'per cent, 0 to 90',
  bgOpacity:
    'per cent, 0 to 100: how much of the background picture or video shows, apart from the content (100 by default)',
};

/** The props an agent gives for `set_node`, as a patch for the model's setPropsAt: `null` clears a prop. */
export function propsOf(site: Site, v: unknown, added: Added): NodeProps {
  if (!isRecord(v) || !Object.keys(v).length)
    throw new SiteRefused(
      'invalid_change',
      'props is an object of node props, e.g. { "text": "Hello" }.',
    );
  const patch: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(v)) {
    if (key === 'media' || key === 'video' || key === 'embed')
      throw new SiteRefused(
        'prop_invalid',
        'A video or an embed is set with { "op": "set_media", "section", "url" }, which reads the link first.',
      );
    if (key === 'details' || key === 'pictures')
      throw new SiteRefused('prop_invalid', `${key}: ${PROP_TAKES[key]}.`);
    if (!Object.hasOwn(PROP_TAKES, key))
      throw new SiteRefused(
        'prop_invalid',
        `A node has no prop "${key}". Props: ${Object.keys(PROP_TAKES).join(', ')}.`,
      );
    const takes = PROP_TAKES[key as keyof NodeProps];
    if (value === null) {
      patch[key] = undefined;
      continue;
    }
    if (key === 'text' && typeof value === 'string' && value.length > SITE_LIMITS.textLength)
      throw new SiteRefused(
        'too_long',
        `text is ${value.length} characters; it holds ${SITE_LIMITS.textLength}.`,
      );
    if (
      (key === 'src' || key === 'bgSrc' || key === 'originalSrc' || key === 'bgOriginalSrc') &&
      (typeof value !== 'string' || (value !== '' && !safeSrc(value)))
    )
      throw new SiteRefused('prop_invalid', `${key} takes ${takes}.`);
    const raw = key === 'link' ? linkOf(site, value, 'link', added) : value;
    const read = parseProps({ [key]: raw }) as Record<string, unknown>;
    if (!(key in read) || (typeof raw !== 'object' && read[key] !== raw))
      throw new SiteRefused('prop_invalid', `${key} takes ${takes}.`);
    patch[key] = read[key];
  }
  return patch;
}
