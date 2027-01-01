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
  checkRoutes,
  conceptGraphicCentre,
  conceptGraphicNotes,
  conceptGraphicOf,
  conceptOf,
  contrastLines,
  sectionRoot,
  siteContrast,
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
  kindLabel,
  sampleParts,
  samplePartsText,
  variantsOf,
  type SamplePart,
} from '@livesites/templates/site';
import { plural } from '@liveworkspace/document-views/text';
import { address, keepLines, plain, print, shorten, tokensOf, words, type Line } from './view-text';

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
const NAME_MAX = 80;
const SOURCE_NAME_MAX = 40;
const EVERY_WORD = Number.POSITIVE_INFINITY;

/** Pieces joined with `by` between them. */
const joined = (parts: readonly Line[], by: string): Line =>
  parts.flatMap((p, i) => (i ? [by, ...p] : p));

const fontLabel = (id: string) => SITE_FONTS.find((f) => f.id === id)?.label ?? id;

function themeLines(site: Site): string[] {
  const t = site.theme;
  const preset = t.preset ? THEME_PRESETS.find((p) => p.id === t.preset) : undefined;
  const palette = PALETTE_ROLES.map((r) => `${r} ${t.palette[r]}`).join(' ');
  const fails = siteContrast(site);
  return [
    `theme: ${preset ? `${preset.label} (preset ${preset.id})` : 'custom'}; headings ${fontLabel(t.type.heading)} ${t.type.headingWeight}${t.type.headingUpper ? ' capitals' : ''}${t.type.posterHeadings ? ', poster headings' : ''}, body ${fontLabel(bodyFontId(t.type.body))} ${t.type.baseSize}px, scale ${t.type.scale}; ${t.shape} corners; motion ${t.motion}; dark mode for visitors ${t.darkMode ?? 'off'}; page transition ${t.transition ?? 'none'}${t.transitionSpeed ? ` ${t.transitionSpeed}` : ''}${t.locks?.length ? `; locked ${t.locks.join(', ')}` : ''}`,
    `palette: ${palette}`,
    fails.length
      ? `contrast: ${contrastLines(site, fails, kindLabel).join('; ')}; change_site's theme fixContrast fixes what it can`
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
function keyText(root: SiteNode): Line {
  const c = extractContent(root);
  const text =
    c.heading || c.brand || [...walkNodes(root)].find((n) => n.props.text)?.props.text || '';
  return text ? [' ', words(text, KEY_TEXT_MAX)] : [];
}

/** The parts of a section still holding sample words or pictures (sample-parts.ts). */
function samplesIn(site: Site, s: SiteSection, root: SiteNode): SamplePart[] {
  const concept = conceptOf(site, s);
  return sampleParts({ kind: s.kind, variant: s.variant, ...(concept ? { concept } : {}) }, root);
}

/** A section's line: with its key text in the whole view (`short`), every word of its own in its own view. */
function sectionLine(
  site: Site,
  s: SiteSection,
  place: string,
  how: { text: boolean; short: boolean; samples: readonly SamplePart[] },
): Line {
  const root = sectionRoot(site, s);
  const items = extractContent(root).items?.length ?? 0;
  const max = (n: number) => (how.short ? n : EVERY_WORD);
  const parts: Line[] = [
    [`${place}${s.id} ${s.variant ?? s.kind}`, ...(how.text ? keyText(root) : [])],
  ];
  if (items) parts.push([`${items} items`]);
  if (how.samples.length) parts.push([`SAMPLE ${samplePartsText(how.samples, { quote: false })}`]);
  if (s.componentId) parts.push([`component ${s.componentId}`]);
  if (s.source)
    parts.push([
      `connected ${s.source.app} `,
      words(s.source.name, max(SOURCE_NAME_MAX)),
      ` (${s.source.itemId})`,
    ]);
  if (root.props.sticky) parts.push(['stays in view']);
  parts.push(...lookWords(root.props));
  if (hasOverrides(root)) parts.push(['overrides']);
  if (s.kind === 'concept') parts.push(...conceptWords(site, s, max(CONCEPT_TEXT_MAX)));
  return joined(parts, ', ');
}

/** A section's own look: how its pictures sit in their frames, and where its items' details do. */
function lookWords({ pictures, details }: NodeProps): Line[] {
  const { show, shape, size } = pictures ?? {};
  const said = [show, shape && `shape ${shape}`, size && `size ${size}`].filter(Boolean);
  return [
    ...(said.length ? [[`pictures ${said.join(' ')}`]] : []),
    ...(details ? [[`details ${details}`]] : []),
  ];
}

/** A Concept Graphic's rows in order (each note where its graphic draws one) and its centre where it draws one. */
function conceptWords(site: Site, s: SiteSection, max: number): Line[] {
  const g = conceptGraphicOf(s.variant);
  const concept = conceptOf(site, s) ?? g.sample;
  const notes = conceptGraphicNotes(g);
  const rows = concept.rows.map((r): Line => [
    words(r.label, max),
    ...(notes && r.note ? [' (', plain(r.note, max), ')'] : []),
  ]);
  return [
    ['rows ', ...(rows.length ? joined(rows, ', ') : ['none'])],
    ...(conceptGraphicCentre(g) && concept.label
      ? [['centre ', words(concept.label, max)] as Line]
      : []),
  ];
}

function pageHead(p: SitePage, place: number, problem: string | undefined, max: number): Line {
  const flags: Line[] = [
    ...(p.route === HOME_ROUTE ? [['home']] : []),
    ...(p.nav === false ? [['nav off']] : []),
    ...(p.seo?.noIndex ? [['noindex']] : []),
    ...(p.seo?.image ? [['own social picture ', address(p.seo.image)]] : []),
    ...(problem ? [[`route problem: ${problem}`]] : []),
  ];
  return [
    `page ${place} ${p.id} ${p.route} `,
    words(p.title, max),
    ...(flags.length ? [' (', ...joined(flags, ', '), ')'] : []),
  ];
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
  'mark',
  'icon',
  'fieldKind',
  'placeholder',
  'show',
  'shape',
  'focus',
  'hidden',
  'background',
  'color',
  'bgSrc',
  'bgArt',
  'bgVideo',
];
const ADDRESSES: ReadonlySet<keyof NodeProps> = new Set(['src', 'bgSrc', 'bgVideo']);

const named = (title?: string): Line => (title ? [' ', words(title)] : []);

/** What an embed shows: never a file's link, which is the site's own. */
function embedWords(e: NodeProps['embed']): Line {
  if (!e) return ['embed, none yet'];
  if (e.kind !== 'file')
    return [`${e.kind === 'card' ? 'link card' : 'embed'} ${e.url}`, ...named(e.title)];
  return [
    `embed ${e.app} ${e.itemId}`,
    ...named(e.title ?? e.name),
    ...(e.tab ? [' tab ', words(e.tab.name)] : []),
    e.code ? '' : ' (choose it again)',
  ];
}

function propsWords(props: NodeProps): Line {
  const out: Line[] = [];
  for (const k of SHOWN) {
    const v = props[k];
    if (v === undefined) continue;
    out.push([
      `${k} `,
      typeof v !== 'string' ? JSON.stringify(v) : ADDRESSES.has(k) ? address(v) : plain(v),
    ]);
  }
  if (props.media === 'video')
    out.push(
      props.video ? [`video ${props.video.url}`, ...named(props.video.title)] : ['video, none yet'],
    );
  if (props.media === 'embed') out.push(embedWords(props.embed));
  if (props.link) {
    const l = props.link;
    out.push([
      `link ${l.kind === 'page' ? `page ${l.pageId}` : l.kind === 'url' ? l.url : l.kind === 'email' ? l.email : `section ${l.sectionId}`}`,
    ]);
  }
  return out.length ? [' [', ...joined(out, '; '), ']'] : [];
}

function nodeLines(node: SiteNode, depth: number, samples: ReadonlySet<string>, out: Line[]): void {
  const name = node.name ? ` ${JSON.stringify(node.name)}` : '';
  const o = node.overrides;
  const over = [
    o?.tablet ? ` tablet ${JSON.stringify(o.tablet)}` : '',
    o?.phone ? ` phone ${JSON.stringify(o.phone)}` : '',
  ].join('');
  out.push([
    `${'  '.repeat(depth)}${node.id} ${node.type}${name}`,
    ...(node.props.text ? [' ', words(node.props.text)] : []),
    samples.has(node.id) ? ' SAMPLE' : '',
    ...propsWords(node.props),
    over,
  ]);
  for (const c of node.children ?? []) nodeLines(c, depth + 1, samples, out);
}

function sectionDetail(site: Site, s: SiteSection, out: Line[]): void {
  const root = sectionRoot(site, s);
  const samples = samplesIn(site, s, root);
  out.push(sectionLine(site, s, '', { text: false, short: false, samples }));
  nodeLines(root, 1, new Set(samples.map((p) => p.nodeId)), out);
}

const variantsLine = () =>
  `section variants (add_section's variant; list_site_layouts says what each kind's hold): ${[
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

function wholeSite(site: Site, options: SiteViewOptions, text: boolean): Line[] {
  const problems = checkRoutes(site.pages);
  const sections = site.sections.length;
  const samples = new Map(
    site.sections.map((s) => [s.id, samplesIn(site, s, sectionRoot(site, s))]),
  );
  const line = (s: SiteSection, place: string) =>
    sectionLine(site, s, place, { text, short: true, samples: samples.get(s.id)! });
  const head: Line[] = [
    [
      'site ',
      words(site.settings.name || 'Untitled Site', NAME_MAX),
      `: ${site.pages.length} page${site.pages.length === 1 ? '' : 's'}, ${sections} section${sections === 1 ? '' : 's'}${site.settings.language ? `, language ${site.settings.language}` : ''}`,
    ],
    ...themeLines(site).map((l): Line => [l]),
  ];
  const { favicon, socialImage } = site.settings;
  if (favicon || socialImage)
    head.push([
      'site pictures: favicon ',
      favicon ? address(favicon) : 'automatic',
      ', social picture ',
      socialImage ? address(socialImage) : 'none',
    ]);
  const publish = publishLine(options.publish);
  if (publish) head.push([publish]);
  const left = [...samples.values()].filter((p) => p.length).length;
  if (left)
    head.push([
      `sample text: ${plural(left, 'section', 'sections')} still ${left === 1 ? 'holds' : 'hold'} words or pictures nobody wrote for this site, marked SAMPLE: change or remove them before publishing`,
    ]);
  const header = site.sections.find((s) => s.pageId === SITE_HEADER);
  const footer = site.sections.find((s) => s.pageId === SITE_FOOTER);
  head.push(header ? line(header, 'header ') : ['header: none']);
  head.push(footer ? line(footer, 'footer ') : ['footer: none']);
  const body: Line[] = [];
  site.pages.forEach((p, i) => {
    const problem = problems.get(p.id);
    body.push(pageHead(p, i + 1, problem ? ROUTE_PROBLEM_TEXT[problem] : undefined, NAME_MAX));
    sectionsOf(site, p.id).forEach((s, j) => body.push(line(s, `  ${j + 1} `)));
  });
  return [...head, ...body, [variantsLine()]];
}

/** A page or section in detail: every word when it fits the budget, else its longest texts shortened, else its nodes
 *  cut too, saying each and how to read the rest. `section` is the one asked for, whose addresses stay whole. */
function detail(lines: Line[], budget: number, section: SiteSection | undefined): string {
  const full = print(lines).lines;
  const all = tokensOf(full);
  if (all <= budget) return full.join('\n');
  const closing = (n: number) =>
    n
      ? [
          `… ${plural(n, 'text', 'texts')} shortened: ${section ? `for every word read ref ${section.id} with budget ${all + 1}` : `read one section with ref <section id> for every word, or this page with budget ${all + 1}`}.`,
        ]
      : [];
  const room = budget - tokensOf(closing(lines.length)) - 1;
  const cut = shorten(lines, room, !!section);
  const kept = keepLines(cut.lines, room, (left) =>
    section
      ? `… ${left} more nodes: read ref ${section.id} with budget ${all + 1}.`
      : `… ${left} more nodes: read one section with ref <section id>.`,
  );
  return [...kept, ...closing(cut.shortened)].join('\n');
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
    const out: Line[] = [];
    if (section) sectionDetail(site, section, out);
    else {
      const place = site.pages.indexOf(page!) + 1;
      out.push(pageHead(page!, place, undefined, EVERY_WORD));
      for (const s of sectionsOf(site, page!.id)) sectionDetail(site, s, out);
    }
    return { text: detail(out, options.budget, section) };
  }
  const whole = (text: boolean) => {
    const { lines, shortened } = print(wholeSite(site, options, text));
    // Key texts are short here on purpose; what was shortened is said, and where the rest is.
    const closing = shortened
      ? [
          `… ${plural(shortened, 'text', 'texts')} shortened: read a page or section with ref for every word.`,
        ]
      : [];
    return { lines, closing };
  };
  const full = whole(true);
  if (tokensOf([...full.lines, ...full.closing]) <= options.budget)
    return { text: [...full.lines, ...full.closing].join('\n') };
  // Past the budget the key texts go first, then whole lines from the end.
  const short = `… each section's key words left out to fit budget ${options.budget}: read a page or section with ref for every word.`;
  const kept = keepLines(whole(false).lines, options.budget - tokensOf([short]) - 1, more);
  return { text: [...kept, short].join('\n') };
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
