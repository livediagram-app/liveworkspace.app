// Reading a stored or incoming site defensively (docs/specs/030-site/site-model.md "Limits"): what is valid is kept,
// what is not is dropped to its default, and nothing throws. A site from an older build, an agent or a peer passes
// through here before anything draws it.
import { parseSource } from './connected';
import { parseBackground } from './fills';
import { parseStoredSendTo } from './contact';
import { parseConcept } from './concept-graphic';
import { parseAnim, parseHover } from './animation';
import { MEDIA_LIMITS, MEDIA_LOOKS, MEDIA_MODES, parseEmbed, parseVideo } from './media';
import { FEATURE_DETAILS } from './feature-details';
import { footerLines } from './footer-lines';
import { isRecord } from './is-record';
import { isWorkPictureSize, PICTURE_SHOWS, type PicturesLook } from './pictures';
import { normaliseHex } from './colour';
import { bodyFontId, isSiteFont, DEFAULT_SITE_FONT } from './fonts';
import { SCALE_STORED_MAX, SCALE_MIN, BASE_SIZE_MAX, BASE_SIZE_MIN, darkPalette } from './theme';
import {
  ART_KINDS,
  LOGO_MARK_IDS,
  BG_FOCI,
  BG_MEDIA,
  CONTENT_WIDTHS,
  DARK_MODES,
  PAGE_TRANSITIONS,
  TRANSITION_SPEEDS,
  NODE_TYPES,
  PALETTE_ROLES,
  PHONE_LAYOUTS,
  SECTION_KINDS,
  SECTION_SPACINGS,
  SITE_LIMITS,
  SPACE_TOKENS,
  TEXT_STYLES,
  THEME_MOTIONS,
  THEME_SHAPES,
  type ColourRef,
  type NodeProps,
  type NodeOverrides,
  type PaletteRole,
  type Site,
  type SiteComponent,
  type SiteLink,
  type SiteNode,
  type SitePage,
  type SiteSection,
  type SiteTheme,
  type ThemePalette,
  isChromeSlot,
} from './types';

const oneOf = <T extends string>(list: readonly T[], v: unknown): T | undefined =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : undefined;
const str = (v: unknown, max: number): string | undefined =>
  typeof v === 'string' ? v.slice(0, max) : undefined;
const num = (v: unknown, min: number, max: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : undefined;

const ID = /^[A-Za-z0-9_-]{1,64}$/;
export const isSiteId = (v: unknown): v is string => typeof v === 'string' && ID.test(v);

function parseColour(v: unknown): ColourRef | undefined {
  if (!isRecord(v)) return undefined;
  const token = oneOf(PALETTE_ROLES, v.token);
  if (token) return { token };
  const hex = normaliseHex(v.hex);
  return hex ? { hex } : undefined;
}

function parseLink(v: unknown): SiteLink | undefined {
  if (!isRecord(v)) return undefined;
  if (v.kind === 'page' && isSiteId(v.pageId)) return { kind: 'page', pageId: v.pageId };
  if (v.kind === 'url' && typeof v.url === 'string')
    return { kind: 'url', url: v.url.slice(0, 2000) };
  if (v.kind === 'email' && typeof v.email === 'string')
    return { kind: 'email', email: v.email.slice(0, 200) };
  if (v.kind === 'section' && isSiteId(v.sectionId))
    return { kind: 'section', sectionId: v.sectionId };
  return undefined;
}

/** A whole per cent, 0 to 100 (an opacity). */
const percent = (v: unknown): number | undefined => {
  const n = num(v, 0, 100);
  return n === undefined ? undefined : Math.round(n);
};

const ASPECT = /^\d{1,2}\/\d{1,2}$/;
const isAspect = (v: unknown): v is string => typeof v === 'string' && ASPECT.test(v);

/** A section's Pictures choice, each part valid or left out. */
function parsePictures(v: unknown): PicturesLook | undefined {
  if (!isRecord(v)) return undefined;
  const show = oneOf(PICTURE_SHOWS, v.show);
  const out: PicturesLook = {
    ...(show ? { show } : {}),
    ...(isAspect(v.shape) ? { shape: v.shape } : {}),
    ...(isWorkPictureSize(v.size) ? { size: v.size } : {}),
  };
  return Object.keys(out).length ? out : undefined;
}

/** The props that are valid, each checked against its own rule. */
export function parseProps(v: unknown): NodeProps {
  if (!isRecord(v)) return {};
  const out: NodeProps = {};
  const set = <K extends keyof NodeProps>(k: K, val: NodeProps[K] | undefined) => {
    if (val !== undefined) out[k] = val;
  };
  set('direction', oneOf(['row', 'column', 'grid'] as const, v.direction));
  set('columns', num(v.columns, 1, 6) && Math.round(num(v.columns, 1, 6)!));
  set('gap', oneOf(SPACE_TOKENS, v.gap));
  set('padding', oneOf(SPACE_TOKENS, v.padding));
  set('align', oneOf(['start', 'center', 'end', 'stretch', 'baseline'] as const, v.align));
  set('justify', oneOf(['start', 'center', 'end', 'between'] as const, v.justify));
  if (typeof v.wrap === 'boolean') out.wrap = v.wrap;
  set('phoneLayout', oneOf(PHONE_LAYOUTS, v.phoneLayout));
  set('grow', num(v.grow, 0, 6));
  if (typeof v.reverse === 'boolean') out.reverse = v.reverse;
  if (typeof v.equalHeight === 'boolean') out.equalHeight = v.equalHeight;
  if (typeof v.ruled === 'boolean') out.ruled = v.ruled;
  if (typeof v.marquee === 'boolean') out.marquee = v.marquee;
  if (typeof v.bleed === 'boolean') out.bleed = v.bleed;
  if (typeof v.over === 'boolean') out.over = v.over;
  set('spacing', oneOf(SECTION_SPACINGS, v.spacing));
  set('width', oneOf(CONTENT_WIDTHS, v.width));
  if (typeof v.tall === 'boolean') out.tall = v.tall;
  set('pictures', parsePictures(v.pictures));
  set('show', oneOf(PICTURE_SHOWS, v.show));
  if (isAspect(v.shape)) out.shape = v.shape;
  set('focus', oneOf(BG_FOCI, v.focus));
  set('details', oneOf(FEATURE_DETAILS, v.details));
  if (typeof v.sticky === 'boolean') out.sticky = v.sticky;
  set('background', parseBackground(v.background));
  set('color', parseColour(v.color));
  set('border', parseColour(v.border));
  set('radius', oneOf(['none', 'theme', 'pill'] as const, v.radius));
  set('opacity', percent(v.opacity));
  if (typeof v.hidden === 'boolean') out.hidden = v.hidden;
  set('text', str(v.text, SITE_LIMITS.textLength));
  set('textStyle', oneOf(TEXT_STYLES, v.textStyle));
  set('textAlign', oneOf(['start', 'center', 'end'] as const, v.textAlign));
  set('measure', num(v.measure, 10, 120));
  if (typeof v.nowrap === 'boolean') out.nowrap = v.nowrap;
  set('variant', oneOf(['primary', 'secondary', 'ghost'] as const, v.variant));
  set('link', parseLink(v.link));
  set('src', str(v.src, 200_000));
  set('originalSrc', str(v.originalSrc, 200_000));
  set('shareSrc', str(v.shareSrc, 2000));
  set('alt', str(v.alt, 300));
  set('art', oneOf(ART_KINDS, v.art));
  if (isAspect(v.aspect) || v.aspect === 'auto') out.aspect = v.aspect;
  set('fit', oneOf(['cover', 'contain'] as const, v.fit));
  set('imageWidth', num(v.imageWidth, 24, 1280) && Math.round(num(v.imageWidth, 24, 1280)!));
  set('media', oneOf(MEDIA_MODES, v.media));
  set('video', parseVideo(v.video));
  set('embed', parseEmbed(v.embed));
  const height = num(v.mediaHeight, MEDIA_LIMITS.heightMin, MEDIA_LIMITS.heightMax);
  set('mediaHeight', height && Math.round(height));
  set('mediaLook', oneOf(MEDIA_LOOKS, v.mediaLook));
  if (v.logo === true) out.logo = true;
  set('mark', oneOf(LOGO_MARK_IDS, v.mark));
  set('logoTone', oneOf(['original', 'mono'] as const, v.logoTone));
  set('logoHeight', num(v.logoHeight, 20, 96) && Math.round(num(v.logoHeight, 20, 96)!));
  set('icon', str(v.icon, 40));
  set('fieldKind', oneOf(['text', 'email', 'textarea', 'select'] as const, v.fieldKind));
  set('placeholder', str(v.placeholder, 200));
  set('reveal', oneOf(['theme', 'none'] as const, v.reveal));
  set('anim', parseAnim(v.anim));
  set('hover', parseHover(v.hover));
  set('bgMedia', oneOf(BG_MEDIA, v.bgMedia));
  set('bgSrc', str(v.bgSrc, 200_000));
  set('bgOriginalSrc', str(v.bgOriginalSrc, 200_000));
  set('bgArt', oneOf(ART_KINDS, v.bgArt));
  set(
    'bgVideo',
    typeof v.bgVideo === 'string' && /^https:\/\//i.test(v.bgVideo.trim())
      ? v.bgVideo.trim().slice(0, 2000)
      : undefined,
  );
  set('bgFit', oneOf(['cover', 'contain'] as const, v.bgFit));
  set('bgFocus', oneOf(BG_FOCI, v.bgFocus));
  set('bgOverlay', parseColour(v.bgOverlay));
  set(
    'bgOverlayOpacity',
    num(v.bgOverlayOpacity, 0, 90) && Math.round(num(v.bgOverlayOpacity, 0, 90)!),
  );
  set('bgOpacity', percent(v.bgOpacity));
  return out;
}

function parseOverrides(v: unknown): NodeOverrides | undefined {
  if (!isRecord(v)) return undefined;
  const out: NodeOverrides = {};
  for (const bp of ['tablet', 'phone'] as const) {
    const p = parseProps(v[bp]);
    // An animation is the same at every size: Desktop's alone (animation.md "The model").
    delete p.anim;
    delete p.hover;
    delete p.reveal;
    // So is what a video or an embed is; only its height may differ (video-and-embeds.md "The model").
    delete p.media;
    delete p.video;
    delete p.embed;
    delete p.mediaLook;
    // A header stays in view at every size or at none.
    delete p.sticky;
    delete p.details;
    // How a picture sits in its frame is the picture's at every size (pictures.ts).
    delete p.pictures;
    delete p.show;
    delete p.shape;
    delete p.focus;
    if (Object.keys(p).length) out[bp] = p;
  }
  return Object.keys(out).length ? out : undefined;
}

type Budget = { nodes: number; ids: Set<string> };

function parseNode(
  v: unknown,
  depth: number,
  budget: Budget,
  fresh: () => string,
): SiteNode | null {
  if (!isRecord(v) || budget.nodes <= 0 || depth > SITE_LIMITS.depth) return null;
  const type = oneOf(NODE_TYPES, v.type);
  if (!type) return null;
  budget.nodes--;
  // An id that is malformed or already used in this tree is replaced, so every node's rules stay its own.
  let id = isSiteId(v.id) && !budget.ids.has(v.id) ? v.id : fresh();
  while (budget.ids.has(id)) id = fresh();
  budget.ids.add(id);
  const node: SiteNode = { id, type, props: parseProps(v.props) };
  const name = str(v.name, 60);
  if (name) node.name = name;
  const overrides = parseOverrides(v.overrides);
  if (overrides) node.overrides = overrides;
  if ((type === 'section' || type === 'stack') && Array.isArray(v.children)) {
    node.children = v.children
      .map((c) => parseNode(c, depth + 1, budget, fresh))
      .filter((c): c is SiteNode => c !== null);
  }
  return node;
}

/** A section's tree; its root is made a `section` if it is not one. */
export function parseSectionRoot(v: unknown, fresh: () => string): SiteNode | null {
  const node = parseNode(v, 1, { nodes: SITE_LIMITS.nodes, ids: new Set() }, fresh);
  if (!node) return null;
  if (node.type === 'section') return node;
  return { id: fresh(), type: 'section', props: {}, children: [node] };
}

function parsePalette(v: unknown, fallback: ThemePalette): ThemePalette {
  const r = isRecord(v) ? v : {};
  const out = {} as ThemePalette;
  for (const role of PALETTE_ROLES) out[role] = normaliseHex(r[role]) ?? fallback[role];
  return out;
}

export function parseTheme(v: unknown, fallback: SiteTheme): SiteTheme {
  if (!isRecord(v)) return fallback;
  const t = isRecord(v.type) ? v.type : {};
  const theme: SiteTheme = {
    type: {
      heading: isSiteFont(t.heading) ? t.heading : (fallback.type.heading ?? DEFAULT_SITE_FONT),
      // A display, condensed or monospaced body becomes the text face of its character (theme-studio.md "Readable type").
      body: bodyFontId(isSiteFont(t.body) ? t.body : (fallback.type.body ?? DEFAULT_SITE_FONT)),
      headingWeight: num(t.headingWeight, 300, 900) ?? fallback.type.headingWeight,
      headingTracking: num(t.headingTracking, -0.08, 0.15) ?? fallback.type.headingTracking,
      scale: num(t.scale, SCALE_MIN, SCALE_STORED_MAX) ?? fallback.type.scale,
      baseSize: num(t.baseSize, BASE_SIZE_MIN, BASE_SIZE_MAX) ?? fallback.type.baseSize,
      ...(t.headingUpper === true ? { headingUpper: true as const } : {}),
      ...(t.posterHeadings === true ? { posterHeadings: true as const } : {}),
    },
    palette: parsePalette(v.palette, fallback.palette),
    shape: oneOf(THEME_SHAPES, v.shape) ?? fallback.shape,
    motion: oneOf(THEME_MOTIONS, v.motion) ?? fallback.motion,
  };
  const darkMode = oneOf(DARK_MODES, v.darkMode);
  if (darkMode && darkMode !== 'off') theme.darkMode = darkMode;
  const transition = oneOf(PAGE_TRANSITIONS, v.transition);
  if (transition && transition !== 'none') theme.transition = transition;
  const speed = oneOf(TRANSITION_SPEEDS, v.transitionSpeed);
  if (speed && speed !== 'standard') theme.transitionSpeed = speed;
  if (isRecord(v.dark))
    theme.dark = parsePalette(v.dark, darkPalette({ ...theme, dark: undefined }));
  const preset = str(v.preset, 40);
  if (preset) theme.preset = preset;
  if (Array.isArray(v.locks)) {
    const locks = [
      ...new Set(v.locks.map((l) => oneOf(PALETTE_ROLES, l)).filter(Boolean)),
    ] as PaletteRole[];
    if (locks.length) theme.locks = locks;
  }
  return theme;
}

function parsePage(v: unknown): SitePage | null {
  if (!isRecord(v) || !isSiteId(v.id) || typeof v.route !== 'string') return null;
  const page: SitePage = {
    id: v.id,
    route: v.route.slice(0, SITE_LIMITS.routeLength),
    title: str(v.title, SITE_LIMITS.titleLength) ?? 'Page',
  };
  if (isRecord(v.seo)) {
    const seo: SitePage['seo'] = {};
    const d = str(v.seo.description, SITE_LIMITS.descriptionLength);
    if (d) seo.description = d;
    const img = str(v.seo.image, 2000);
    if (img) seo.image = img;
    if (v.seo.noIndex === true) seo.noIndex = true;
    if (Object.keys(seo).length) page.seo = seo;
  }
  if (v.nav === false) page.nav = false;
  return page;
}

let counter = 0;
/** A fresh id for a node, section or page: short, unique enough within a site, safe as a class name. */
export function siteNodeId(prefix = 'n'): string {
  counter = (counter + 1) % 1_679_616;
  const rand = Math.floor(Math.random() * 2_176_782_336).toString(36);
  return `${prefix}${rand}${counter.toString(36)}`;
}

/** The site stored on a tab, read defensively; undefined when there is none or it is unreadable. */
export function parseSite(v: unknown, fallbackTheme: SiteTheme): Site | undefined {
  if (!isRecord(v) || !Array.isArray(v.pages)) return undefined;
  const fresh = () => siteNodeId();
  const pages: SitePage[] = [];
  const pageIds = new Set<string>();
  for (const raw of v.pages.slice(0, SITE_LIMITS.pages)) {
    const p = parsePage(raw);
    if (p && !pageIds.has(p.id)) {
      pages.push(p);
      pageIds.add(p.id);
    }
  }
  if (!pages.length) return undefined;
  const sections: SiteSection[] = [];
  const sectionIds = new Set<string>();
  const slots = new Set<string>();
  for (const raw of Array.isArray(v.sections) ? v.sections.slice(0, SITE_LIMITS.sections) : []) {
    if (!isRecord(raw) || !isSiteId(raw.id) || sectionIds.has(raw.id)) continue;
    const pageId = typeof raw.pageId === 'string' ? raw.pageId : '';
    const chrome = isChromeSlot(pageId);
    if (!chrome && !pageIds.has(pageId)) continue;
    // One header and one footer.
    if (chrome && slots.has(pageId)) continue;
    const parsed = parseSectionRoot(raw.root, fresh);
    if (!parsed) continue;
    const kind = oneOf(SECTION_KINDS, raw.kind) ?? 'custom';
    // An older footer's columns hold their lines as one Item Text: read as one link per line (footer-lines.ts).
    const root = kind === 'footer' ? footerLines(parsed) : parsed;
    const s: SiteSection = { id: raw.id, pageId, kind, root };
    const variant = str(raw.variant, 60);
    if (variant) s.variant = variant;
    if (isSiteId(raw.componentId)) s.componentId = raw.componentId;
    const source = parseSource(s.kind, raw.source);
    if (source) s.source = source;
    if (s.kind === 'contact') {
      const sendTo = parseStoredSendTo(raw.sendTo);
      if (sendTo) s.sendTo = sendTo;
    }
    if (s.kind === 'concept') {
      const concept = parseConcept(raw.concept);
      if (concept) s.concept = concept;
    }
    sections.push(s);
    sectionIds.add(s.id);
    if (chrome) slots.add(pageId);
  }
  const components: SiteComponent[] = [];
  if (Array.isArray(v.components)) {
    for (const raw of v.components.slice(0, SITE_LIMITS.components)) {
      if (!isRecord(raw) || !isSiteId(raw.id)) continue;
      const parsed = parseSectionRoot(raw.root, fresh);
      if (!parsed) continue;
      const kind = oneOf(SECTION_KINDS, raw.kind) ?? 'custom';
      const component: SiteComponent = {
        id: raw.id,
        name: str(raw.name, SITE_LIMITS.nameLength) || 'Component',
        kind,
        root: kind === 'footer' ? footerLines(parsed) : parsed,
      };
      const variant = str(raw.variant, 60);
      if (variant) component.variant = variant;
      // A Concept Graphic's rows, which its uses draw (section-library.md "Concept graphics").
      const concept = kind === 'concept' ? parseConcept(raw.concept) : undefined;
      if (concept) component.concept = concept;
      components.push(component);
    }
  }
  const s = isRecord(v.settings) ? v.settings : {};
  const settings: Site['settings'] = { name: str(s.name, SITE_LIMITS.nameLength) ?? '' };
  const desc = str(s.description, SITE_LIMITS.descriptionLength);
  if (desc) settings.description = desc;
  for (const k of ['socialImage', 'favicon', 'language', 'template'] as const) {
    const val = str(s[k], k === 'language' ? 20 : 2000);
    if (val) settings[k] = val;
  }
  if (isRecord(s.startedFrom) && typeof s.startedFrom.designId === 'string')
    settings.startedFrom = {
      designId: s.startedFrom.designId.slice(0, 100),
      name: str(s.startedFrom.name, SITE_LIMITS.nameLength) ?? '',
    };
  const site: Site = {
    v: 1,
    settings,
    theme: parseTheme(v.theme, fallbackTheme),
    pages,
    sections,
  };
  if (components.length) site.components = components;
  return site;
}
