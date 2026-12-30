// Logos, ruled walls and marquees (docs/specs/030-site/section-library.md "A logo may be a picture"; site-model.md
// "Sections and nodes"): a logo's markup, the declarations a Logos section's Colours and Logo Height set, and the
// shared rules that draw them. All in classes and the site's stylesheet: the published page's Content Security Policy
// allows no style attribute.
import { logoMark, logoMarkSvg } from './logo-marks';
import type { NodeProps, SiteNode } from './types';

/** A logo's height when its section names none, in px. */
export const DEFAULT_LOGO_HEIGHT = 36;
/** A logo's height on a phone, as a share of its section's. */
const PHONE_SHARE = 0.8;

type Esc = (s: string) => string;
type Src = (s: string) => string | null;

/** Whether a tree draws a logo picture, a ruled wall or a marquee: a page carries their shared rules only where one
 *  does (a run of names alone needs none). */
export function treeHasLogos(n: SiteNode): boolean {
  const p = n.props;
  return (
    (n.type === 'image' && p.logo === true && (!!p.src || !!p.mark)) ||
    !!p.ruled ||
    !!p.marquee ||
    (n.children ?? []).some(treeHasLogos)
  );
}

/** Whether a node is a picture drawn as a logo. */
export const isLogo = (n: SiteNode) => n.type === 'image' && n.props.logo === true;

/** Whether a logo draws a picture: its own (a safe address) or a built-in mark. Else its item's words show. */
export function logoShows(n: SiteNode, safeSrc: Src): boolean {
  const p = n.props;
  return (!!p.src && !!safeSrc(p.src)) || !!logoMark(p.mark);
}

/** A logo's markup: the person's picture, its name the alt text; or a mark's symbol with the name beside it, the name
 *  its accessible name. Nothing when it has neither. */
export function logoHtml(
  n: SiteNode,
  attrs: (cls: string) => string,
  name: string,
  esc: Esc,
  safeSrc: Src,
): string {
  const p = n.props;
  const src = p.src ? safeSrc(p.src) : null;
  if (src)
    return `<figure ${attrs('ls-lgo')}><img src="${esc(src)}" alt="${esc(name)}" loading="lazy" decoding="async"></figure>`;
  const mark = logoMark(p.mark);
  if (!mark) return '';
  const label = name ? ` role="img" aria-label="${esc(name)}"` : ' aria-hidden="true"';
  const words = name ? `<span aria-hidden="true">${esc(name)}</span>` : '';
  return `<figure ${attrs(`ls-lgo ls-lw-${mark.lettering}`)}${label}>${logoMarkSvg(mark.id)}${words}</figure>`;
}

/** A section's or group's logo Colours and Logo Height, as the variables its logos read. */
export function logoLookDecls(p: NodeProps, out: Record<string, string>): void {
  if (p.logoTone === 'original') {
    out['--ls-logo-f'] = 'none';
    out['--ls-logo-o'] = '1';
  } else if (p.logoTone === 'mono') {
    out['--ls-logo-f'] = 'grayscale(1)';
    out['--ls-logo-o'] = '0.62';
  }
  if (p.logoHeight) out['--ls-logo-h'] = `${p.logoHeight}px`;
}

/** A marquee's gap and its pace: five seconds a child, twenty at least, so a long row runs no faster. */
export function marqueeDecls(node: SiteNode, gap: string, out: Record<string, string>): void {
  // Clipped at its edges, never a scroll bar (a node's own overflow would otherwise win over the shared rules).
  out['overflow-x'] = 'clip';
  out['--ls-mq-gap'] = gap;
  out['--ls-mq-dur'] = `${Math.max(20, (node.children?.length ?? 4) * 5)}s`;
}

/** A marquee's runs: its children, then the same again, hidden from reading and tabbing, so the row joins up as it
 *  scrolls. The editor's canvas draws both and runs it too, pausing it while hovered or selected (section-library.md
 *  "Logos"); at rest the repeat is not shown. */
export function marqueeHtml(kids: string): string {
  const run = `<div class="ls-mq-run">${kids}</div>`;
  return `${run}<div class="ls-mq-run" aria-hidden="true" inert>${kids}</div>`;
}

/** The shared rules: logos (their lettering, Colours and height), ruled walls, and marquees, which move only where
 *  motion is wanted and allowed. */
export function logoBaseRules(
  R: string,
  container: string,
  phoneMax: number,
  motion: boolean,
): string[] {
  const h = `var(--ls-logo-h,${DEFAULT_LOGO_HEIGHT}px)`;
  const rules = [
    `${R} .ls-lgo{--ls-lh:${h};display:inline-flex;align-items:center;gap:calc(var(--ls-lh) * 0.3);height:var(--ls-lh);max-width:100%;min-width:0;margin:0;color:inherit;filter:var(--ls-logo-f,grayscale(1));opacity:calc(var(--ls-logo-o,0.62)*var(--ls-op,1))}`,
    `${R} .ls-lgo>img{display:block;height:100%;width:auto;max-width:100%;object-fit:contain}`,
    `${R} .ls-lgo>svg{display:block;flex:none;height:100%;width:auto;aspect-ratio:1}`,
    `${R} .ls-lgo>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--ls-heading-font);font-size:calc(var(--ls-lh) * 0.5);font-weight:700;line-height:1.1;letter-spacing:-0.02em}`,
    `${R} .ls-lw-2>span{font-size:calc(var(--ls-lh) * 0.38);text-transform:uppercase;letter-spacing:0.14em}`,
    `${R} .ls-lw-3>span{font-family:Georgia,"Times New Roman",serif;font-size:calc(var(--ls-lh) * 0.56);font-style:italic;font-weight:500;letter-spacing:0}`,
    `${R} .ls-lw-4>span{font-size:calc(var(--ls-lh) * 0.54);font-weight:800;text-transform:lowercase;letter-spacing:-0.045em}`,
    `${R} .ls-lgo:hover,${R} .ls-stack:hover>.ls-lgo{filter:none;opacity:var(--ls-op,1)}`,
    `@container ${container} (max-width: ${phoneMax}px){${R} .ls-lgo{--ls-lh:calc(${h} * ${PHONE_SHARE})}}`,
    // A ruled wall: hairlines between and round its children, whatever its columns.
    `${R} .ls-ruled{border-top:1px solid var(--ls-border);border-left:1px solid var(--ls-border)}`,
    `${R} .ls-ruled>*{border-right:1px solid var(--ls-border);border-bottom:1px solid var(--ls-border)}`,
    // A marquee at rest: one run, wrapped and centred (reduced motion, a still theme).
    `${R} .ls-mq{overflow-x:clip}`,
    `${R} .ls-mq-run{display:flex;flex:1 1 auto;flex-wrap:wrap;align-items:center;justify-content:center;gap:inherit;min-width:0}`,
    `${R} .ls-mq-run+.ls-mq-run{display:none}`,
  ];
  if (motion)
    rules.push(
      `@media (prefers-reduced-motion: no-preference){${R} .ls-lgo{transition:opacity var(--ls-hover,200ms) var(--ls-ease,ease-out),filter var(--ls-hover,200ms) var(--ls-ease,ease-out)}${R} .ls-mq:not(.ls-mq-still){-webkit-mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}${R} .ls-mq:not(.ls-mq-still)>.ls-mq-run{flex:none;flex-wrap:nowrap;min-width:100%;justify-content:space-around;animation:ls-mq var(--ls-mq-dur,30s) linear infinite}${R} .ls-mq:not(.ls-mq-still)>.ls-mq-run+.ls-mq-run{display:flex}${R} .ls-mq:hover>.ls-mq-run{animation-play-state:paused}}`,
      `@keyframes ls-mq{to{transform:translateX(calc(-100% - var(--ls-mq-gap,48px)))}}`,
    );
  return rules;
}
