// A Work project's link (docs/specs/030-site/section-library.md "A project's link"): the one place that says which
// items link, where the link sits in one, what it is called and how it looks. render-html.ts writes it.
//
// The title holds an `<a>` whose `::after` covers the whole project, so the picture and the words are one target with
// one name. Where the title can't hold it (none, hidden at some width, or moved by an animation or a hover, which would
// shrink that cover to the title), the project's own `<a class="ls-pc">` beside its parts covers it instead.
import { risesByWord } from './animation';
import { resolveProps } from './breakpoints';
import { atMost } from './render-css';
import type { SectionKind, SiteNode } from './types';

const ITEM = 'Item';
const TITLE = 'Item Title';

/** Whether a kind's layouts draw a link on their items: only Work's do. */
export const drawsItemLinks = (kind: SectionKind | undefined): boolean => kind === 'work';

/** Whether a node of a section of `kind` is an item whose own link is drawn. */
export const isLinkableItem = (kind: SectionKind | undefined, node: SiteNode): boolean =>
  drawsItemLinks(kind) && node.type === 'stack' && node.name === ITEM;

/** The class a linked item wears, led by a space, and what a page that draws one holds in its HTML. */
export const LINKED_ITEM_CLASS = ' ls-pj';
export const LINKED_ITEM_MARK = 'ls-pj n-';

const hiddenSomewhere = (n: SiteNode) =>
  (['desktop', 'tablet', 'phone'] as const).some((bp) => resolveProps(n, bp).hidden);
const moves = (n: SiteNode) => !!n.props.anim || !!n.props.hover || n.props.reveal === 'theme';

export type ItemLinkPlan = {
  /** The title's node, underlined on hover; none when a Rise animation draws its words one by one. */
  titleId?: string;
  /** Whether the title holds the link; otherwise the item's own cover does. */
  inTitle: boolean;
  /** The link's name when the title doesn't hold it. */
  name: string;
  /** Whether the cover carries touch's arrow: no title has one at every width, and no picture for its badge. */
  coverArrow: boolean;
};

/** Where an item's link sits and what it is called. */
export function planItemLink(item: SiteNode): ItemLinkPlan {
  let title: { node: SiteNode; clear: boolean; seen: boolean } | undefined;
  let pictured = false;
  const words = new Map<string, string>();
  const walk = (n: SiteNode, clear: boolean, shown: boolean) => {
    const seen = shown && !hiddenSomewhere(n);
    const still = clear && !moves(n) && !n.props.bgMedia;
    const said = (n.type === 'image' ? n.props.alt : n.props.text)?.trim();
    if (n.type === 'image' && seen) pictured = true;
    if (n.name && said && n.props.hidden !== true && !words.has(n.name)) words.set(n.name, said);
    if (!title && n.type === 'text' && n.name === TITLE && said && n.props.hidden !== true)
      title = { node: n, clear: still && seen, seen };
    for (const c of n.children ?? []) walk(c, still, seen);
  };
  // The item's own background or hover moves the whole project, its cover with it; its animation may move each part.
  for (const c of item.children ?? []) walk(c, !item.props.anim, true);
  const name =
    [TITLE, 'Item Image', 'Item Meta', 'Item Text'].map((s) => words.get(s)).find(Boolean) ??
    'View Project';
  if (!title) return { inTitle: false, name, coverArrow: !pictured };
  const byWord = risesByWord(title.node);
  return {
    ...(byWord ? {} : { titleId: title.node.id }),
    inTitle: title.clear && !byWord,
    name,
    coverArrow: !pictured && (byWord || !title.seen),
  };
}

/** A title's words inside its item's link (`href`), or marked for its hover alone. */
export const titleLinkHtml = (words: string, href: string | null): string =>
  href
    ? `<a class="ls-pl" href="${href}">${words}<span class="ls-pa" aria-hidden="true"></span></a>`
    : `<span class="ls-pl">${words}<span class="ls-pa" aria-hidden="true"></span></span>`;

/** The item's own link, over all of it. `href` and `name` are escaped. `arrow`: it carries touch's arrow itself. */
export const coverLinkHtml = (href: string, name: string, arrow = false): string =>
  `<a class="ls-pc${arrow ? ' ls-pk' : ''}" href="${href}" aria-label="${name}"></a>`;

/** The rules of a page with a linked item (`R` the root's selector): nothing at rest under a hovering pointer. */
export function itemLinkRules(R: string, motion: boolean): string[] {
  const P = `${R} .ls-pj`;
  const ring = ':is(.ls-pl,.ls-pc):focus-visible';
  const badge = '.ls-img::after';
  const on = (state: string) =>
    `${P}${state} .ls-pl{text-decoration:underline;text-decoration-thickness:max(1px,.06em);text-underline-offset:.16em}${P}${state} ${badge}{opacity:1;transform:none}`;
  // An arrow, silent to a screen reader where the browser takes an empty alternative.
  const arrow = (before = '') => `content:"${before}\\2192";content:"${before}\\2192"/""`;
  const disc = `${arrow()};position:absolute;top:12px;place-items:center;width:40px;height:40px;border-radius:50%;background:var(--ls-background);color:var(--ls-text);font:600 18px/1 var(--ls-body-font)`;
  return [
    `${P}{position:relative}`,
    `${R} .ls-pl{text-decoration:none}`,
    `${R} a.ls-pl::after,${R} .ls-pc{content:"";position:absolute;inset:0;z-index:1}`,
    // A link or button of its own inside the project stays above the project's.
    `${P} a:is(.ls-btn,.ls-link){position:relative;z-index:2}`,
    `${R} .ls-pa{display:none}`,
    `${R} .ls-pa::before{${arrow('\\a0')}}`,
    `${P} ${badge}{${disc};display:grid;right:12px;opacity:0;transform:scale(.8);transition:opacity var(--ls-hover),transform var(--ls-hover) var(--ls-ease)}`,
    on(`:has(${ring})`),
    `${P}:has(${ring}){outline:2px solid currentColor;outline-offset:6px}${P}:has(${ring}) :is(.ls-pl,.ls-pc){outline:0}`,
    // A phone's swipe row clips what is drawn outside it.
    `${atMost('phone')}{${P}:has(${ring}){outline-offset:-2px}}`,
    `@media (hover:hover){${on(':hover')}}`,
    `${R} .ls-pk::after{${disc};display:none;right:0}`,
    // Touch shows it at rest: the arrow after the title, or the picture's badge where the title can't hold the link,
    // or the same badge at the project's own corner where it has no picture (Index Rows below Desktop).
    `@media (hover:none){${R} .ls-pa{display:inline}${P}:has(>.ls-pc) ${badge}{opacity:1;transform:none}${P}:not(:has(.ls-img)) .ls-pk::after{display:grid}}`,
    `${atMost('tablet')}{@media (hover:none){${R} .ls-pk::after{display:grid}}}`,
    ...(motion
      ? [
          `@media (hover:hover) and (prefers-reduced-motion:no-preference){${P} .ls-img>:is(img,svg){transition:transform 500ms var(--ls-ease)}${P}:hover .ls-img>:is(img,svg){transform:scale(1.03)}}`,
        ]
      : []),
    `@media (prefers-reduced-motion:reduce){${P} ${badge}{transition:none;transform:none}}`,
  ];
}
