// The site view (docs/specs/024-agents/site-for-agents.md "The site view"): a site's model as compact text for an
// agent, its pages and routes, their sections with kind, variant and key text, the header and footer, the theme with
// its contrast check, connected sources and the publish state, fitted to a token budget. `ref` names one page or
// section, printed with its node trees (the ids set_node takes). Pure.
import {
  HOME_ROUTE,
  PALETTE_ROLES,
  ROUTE_PROBLEM_TEXT,
  SITE_FONTS,
  SITE_FOOTER,
  SITE_HEADER,
  THEME_PRESETS,
  checkPalette,
  checkRoutes,
  conceptGraphicCentre,
  conceptGraphicNotes,
  conceptGraphicOf,
  conceptOf,
  sectionRoot,
  sectionsOf,
  walkNodes,
  type NodeProps,
  type Site,
  type SiteNode,
  type SitePage,
  type SiteSection,
  bodyFontId,
} from '@livesites/design/site';
import {
  LIBRARY_KINDS,
  CONCEPT_LIBRARY_KIND,
  CONNECTED_LIBRARY_KINDS,
  extractContent,
  variantsOf,
} from '@livesites/templates/site';
import { plural } from '@liveworkspace/document-views/text';
import { estimateTokens } from './budget';

/** The publish state as the view prints it: the panel's status, or why there is none. */
export type SiteViewPublish =
  | {
      state: string;
      url: string | null;
      changes: number | null;
      canPublish: boolean;
      canManage: boolean;
    }
  | { off: 'publishing_off' | 'not_shown' };

export type SiteViewOptions = { budget: number; ref?: string; publish?: SiteViewPublish };

export type SiteViewAnswer = { text: string } | { unknownRef: string };

const KEY_TEXT_MAX = 60;
const CONCEPT_TEXT_MAX = 40;
const NODE_TEXT_MAX = 120;

const cut = (s: string, max: number) => {
  const one = s.replace(/\s+/g, ' ').trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
};
const q = (s: string, max: number) => JSON.stringify(cut(s, max));

const fontLabel = (id: string) => SITE_FONTS.find((f) => f.id === id)?.label ?? id;
const ratio = (r: number) => `${(Math.floor(r * 10) / 10).toFixed(1)}:1`;

function themeLines(site: Site): string[] {
  const t = site.theme;
  const preset = t.preset ? THEME_PRESETS.find((p) => p.id === t.preset) : undefined;
  const palette = PALETTE_ROLES.map((r) => `${r} ${t.palette[r]}`).join(' ');
  const fails = checkPalette(t.palette).filter((r) => !r.pass);
  return [
    `theme: ${preset ? `${preset.label} (preset ${preset.id})` : 'custom'}; headings ${fontLabel(t.type.heading)} ${t.type.headingWeight}${t.type.headingUpper ? ' capitals' : ''}, body ${fontLabel(bodyFontId(t.type.body))} ${t.type.baseSize}px, scale ${t.type.scale}; ${t.shape} corners; motion ${t.motion}; dark mode for visitors ${t.darkMode ?? 'off'}; page transition ${t.transition ?? 'none'}${t.transitionSpeed ? ` ${t.transitionSpeed}` : ''}${t.locks?.length ? `; locked ${t.locks.join(', ')}` : ''}`,
    `palette: ${palette}`,
    fails.length
      ? `contrast: ${fails.map((f) => `${f.label} ${ratio(f.ratio)} (needs ${f.min}:1)`).join('; ')}`
      : 'contrast: every pair passes',
  ];
}

function publishLine(p: SiteViewPublish | undefined): string | null {
  if (!p) return null;
  if ('off' in p)
    return p.off === 'publishing_off'
      ? 'publishing: not set up here'
      : 'publishing: shown to the site’s Editors and Participants';
  const where = p.url ? ` at ${p.url}` : '';
  const behind =
    p.changes === null ? '' : `, ${p.changes} change${p.changes === 1 ? '' : 's'} not yet live`;
  const may = p.canManage
    ? 'may publish and unpublish'
    : p.canPublish
      ? 'may publish'
      : 'may not publish';
  return `publishing: ${p.state}${where}${behind}; you ${may}`;
}

const hasOverrides = (root: SiteNode) => [...walkNodes(root)].some((n) => n.overrides);

/** A section's key text: its heading, else its wordmark, else its first words. */
function keyText(root: SiteNode): string {
  const c = extractContent(root);
  const text =
    c.heading || c.brand || [...walkNodes(root)].find((n) => n.props.text)?.props.text || '';
  return text ? ` ${q(text, KEY_TEXT_MAX)}` : '';
}

function sectionLine(site: Site, s: SiteSection, place: string, withText: boolean): string {
  const root = sectionRoot(site, s);
  const items = extractContent(root).items?.length ?? 0;
  const parts = [`${place}${s.id} ${s.variant ?? s.kind}${withText ? keyText(root) : ''}`];
  if (items) parts.push(`${items} items`);
  if (s.componentId) parts.push(`component ${s.componentId}`);
  if (s.source)
    parts.push(`connected ${s.source.app} ${q(s.source.name, 40)} (${s.source.itemId})`);
  if (hasOverrides(root)) parts.push('overrides');
  if (s.kind === 'concept') parts.push(...conceptWords(site, s));
  return parts.join(', ');
}

/** A Concept Graphic's rows in order (each note where its graphic draws one) and its centre where it draws one. */
function conceptWords(site: Site, s: SiteSection): string[] {
  const g = conceptGraphicOf(s.variant);
  const concept = conceptOf(site, s) ?? g.sample;
  const notes = conceptGraphicNotes(g);
  const rows = concept.rows
    .map(
      (r) =>
        `${q(r.label, CONCEPT_TEXT_MAX)}${notes && r.note ? ` (${cut(r.note, CONCEPT_TEXT_MAX)})` : ''}`,
    )
    .join(', ');
  const centre =
    conceptGraphicCentre(g) && concept.label
      ? [`centre ${q(concept.label, CONCEPT_TEXT_MAX)}`]
      : [];
  return [`rows ${rows || 'none'}`, ...centre];
}

function pageHead(p: SitePage, place: number, problem: string | undefined): string {
  const flags = [
    p.route === HOME_ROUTE ? 'home' : null,
    p.nav === false ? 'nav off' : null,
    p.seo?.noIndex ? 'noindex' : null,
    p.seo?.image ? `own social picture ${cut(p.seo.image, 120)}` : null,
    problem ? `route problem: ${problem}` : null,
  ].filter(Boolean);
  return `page ${place} ${p.id} ${p.route} ${q(p.title, 80)}${flags.length ? ` (${flags.join(', ')})` : ''}`;
}

// The props a node line names, beside its type and words.
const SHOWN: readonly (keyof NodeProps)[] = [
  'textStyle',
  'variant',
  'direction',
  'columns',
  'src',
  'alt',
  'art',
  'icon',
  'fieldKind',
  'hidden',
  'background',
  'color',
];

const named = (title?: string) => (title ? ` ${q(title, 60)}` : '');

/** What an embed shows: never a file's link, which is the site's own. */
function embedWords(e: NodeProps['embed']): string {
  if (!e) return 'embed, none yet';
  if (e.kind !== 'file')
    return `${e.kind === 'card' ? 'link card' : 'embed'} ${e.url}${named(e.title)}`;
  return `embed ${e.app} ${e.itemId}${named(e.title ?? e.name)}${e.tab ? ` tab ${q(e.tab.name, 40)}` : ''}${e.code ? '' : ' (choose it again)'}`;
}

function propsWords(props: NodeProps): string {
  const out: string[] = [];
  for (const k of SHOWN) {
    const v = props[k];
    if (v === undefined) continue;
    out.push(`${k} ${typeof v === 'string' ? cut(v, 60) : JSON.stringify(v)}`);
  }
  if (props.media === 'video')
    out.push(
      props.video ? `video ${props.video.url}${named(props.video.title)}` : 'video, none yet',
    );
  if (props.media === 'embed') out.push(embedWords(props.embed));
  if (props.link) {
    const l = props.link;
    out.push(
      `link ${l.kind === 'page' ? `page ${l.pageId}` : l.kind === 'url' ? l.url : l.kind === 'email' ? l.email : `section ${l.sectionId}`}`,
    );
  }
  return out.length ? ` [${out.join('; ')}]` : '';
}

function nodeLines(node: SiteNode, depth: number, out: string[]): void {
  const text = node.props.text ? ` ${q(node.props.text, NODE_TEXT_MAX)}` : '';
  const named = node.name ? ` ${JSON.stringify(node.name)}` : '';
  const o = node.overrides;
  const over = [
    o?.tablet ? ` tablet ${JSON.stringify(o.tablet)}` : '',
    o?.phone ? ` phone ${JSON.stringify(o.phone)}` : '',
  ].join('');
  out.push(
    `${'  '.repeat(depth)}${node.id} ${node.type}${named}${text}${propsWords(node.props)}${over}`,
  );
  for (const c of node.children ?? []) nodeLines(c, depth + 1, out);
}

function sectionDetail(site: Site, s: SiteSection, out: string[]): void {
  out.push(sectionLine(site, s, '', false));
  nodeLines(sectionRoot(site, s), 1, out);
}

const variantsLine = () =>
  `section variants (add_section's variant): ${[
    ...LIBRARY_KINDS,
    ...CONNECTED_LIBRARY_KINDS,
    CONCEPT_LIBRARY_KIND,
  ]
    .map(
      (k) =>
        `${k.kind} ${variantsOf(k.kind)
          .map((v) => v.id.slice(k.kind.length + 1))
          .join('|')}`,
    )
    .join('; ')}`;

/** Lines kept in order until the budget, then one line saying what was left out. */
function fit(lines: string[], budget: number, more: (left: number) => string): string {
  const out: string[] = [];
  let used = 0;
  for (let i = 0; i < lines.length; i++) {
    const cost = estimateTokens(lines[i]!) + 1;
    if (used + cost > budget && out.length) {
      out.push(more(lines.length - i));
      break;
    }
    out.push(lines[i]!);
    used += cost;
  }
  return out.join('\n');
}

function wholeSite(site: Site, options: SiteViewOptions, withText: boolean): string[] {
  const problems = checkRoutes(site.pages);
  const sections = site.sections.length;
  const head = [
    `site ${q(site.settings.name || 'Untitled Site', 80)}: ${site.pages.length} page${site.pages.length === 1 ? '' : 's'}, ${sections} section${sections === 1 ? '' : 's'}${site.settings.language ? `, language ${site.settings.language}` : ''}`,
    ...themeLines(site),
  ];
  const { favicon, socialImage } = site.settings;
  if (favicon || socialImage)
    head.push(
      `site pictures: favicon ${favicon ? cut(favicon, 120) : 'automatic'}, social picture ${socialImage ? cut(socialImage, 120) : 'none'}`,
    );
  const publish = publishLine(options.publish);
  if (publish) head.push(publish);
  const header = site.sections.find((s) => s.pageId === SITE_HEADER);
  const footer = site.sections.find((s) => s.pageId === SITE_FOOTER);
  head.push(header ? sectionLine(site, header, 'header ', true) : 'header: none');
  head.push(footer ? sectionLine(site, footer, 'footer ', true) : 'footer: none');
  const body: string[] = [];
  site.pages.forEach((p, i) => {
    const problem = problems.get(p.id);
    body.push(pageHead(p, i + 1, problem ? ROUTE_PROBLEM_TEXT[problem] : undefined));
    sectionsOf(site, p.id).forEach((s, j) =>
      body.push(sectionLine(site, s, `  ${j + 1} `, withText)),
    );
  });
  return [...head, ...body, variantsLine()];
}

/** The site view, or the ref that names nothing. */
export function siteView(site: Site, options: SiteViewOptions): SiteViewAnswer {
  const more = (left: number) =>
    `… ${left} more lines: read one page or section with ref (its id, route or "header").`;
  if (options.ref !== undefined) {
    const ref = options.ref.trim();
    const lower = ref.toLowerCase();
    const section =
      site.sections.find((s) => s.id === ref) ??
      (lower === 'header' ? site.sections.find((s) => s.pageId === SITE_HEADER) : undefined) ??
      (lower === 'footer' ? site.sections.find((s) => s.pageId === SITE_FOOTER) : undefined);
    const page = section
      ? undefined
      : (site.pages.find((p) => p.id === ref) ??
        site.pages.find((p) => p.route === ref) ??
        (/^\d+$/.test(ref) ? site.pages[Number(ref) - 1] : undefined) ??
        site.pages.find((p) => p.title.trim().toLowerCase() === lower));
    if (!section && !page) return { unknownRef: ref };
    const out: string[] = [];
    if (section) sectionDetail(site, section, out);
    else {
      const place = site.pages.indexOf(page!) + 1;
      out.push(pageHead(page!, place, undefined));
      for (const s of sectionsOf(site, page!.id)) sectionDetail(site, s, out);
    }
    return {
      text: fit(
        out,
        options.budget,
        (left) => `… ${left} more nodes: read one section with ref <section id>.`,
      ),
    };
  }
  const full = wholeSite(site, options, true);
  const text = full.join('\n');
  if (estimateTokens(text) <= options.budget) return { text };
  // Past the budget the key texts go first, then whole lines from the end.
  return { text: fit(wholeSite(site, options, false), options.budget, more) };
}

/** What a tab with no site says, with the ways to start one, and the drawn elements it still holds (`older`). */
export function noSiteView(templates: readonly { id: string; name: string }[], older = 0): string {
  return [
    'This tab has no site yet.',
    ...(older > 0
      ? [
          `It still stores ${plural(older, 'drawn element', 'drawn elements')} from before a site was made of pages and sections: kept as they were, never on the site you start, and read with read_site format "json" (livesites tab view --raw).`,
        ]
      : []),
    `Start one with change_site { "op": "start", "template": <id> } (or "blank": true, or "describe": <words>). Templates: ${templates.map((t) => `${t.id} (${t.name})`).join(', ')}.`,
  ].join('\n');
}
