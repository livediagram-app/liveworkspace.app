// The rules connected sections draw with (docs/specs/050-connected-content/blueprints/model-and-render.md "Drawing"):
// one static block per kind, the theme's variables only, Tablet and Phone as container queries on the page root, in
// the shared cascade layer so a section's own rules (its spacing, width and colours) still win. A page carries only
// the blocks of the kinds it draws.
import { BASE_LAYER, CONTAINER_NAME, ROOT_CLASS } from './render-css';
import { BREAKPOINT_MAX_WIDTH } from './types';
import type { ConnectedSectionKind } from './connected';

const R = `.${ROOT_CLASS}`;
const TABLET = `@container ${CONTAINER_NAME} (max-width: ${BREAKPOINT_MAX_WIDTH.tablet}px)`;
const PHONE = `@container ${CONTAINER_NAME} (max-width: ${BREAKPOINT_MAX_WIDTH.phone}px)`;
const WIDE = `@container ${CONTAINER_NAME} (min-width: ${BREAKPOINT_MAX_WIDTH.phone + 1}px)`;

const SHARED = [
  `${R} .ls-cx-meta{display:flex;flex-wrap:wrap;gap:8px;color:var(--ls-muted);font-size:14px;margin:0}`,
  `${R} .ls-cx-note{padding:24px;border:1px dashed var(--ls-border);border-radius:var(--ls-r);color:var(--ls-muted);text-align:center}`,
  `${R} .ls-cx-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`,
  `${R} .ls-cx-skel{display:grid;width:100%;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}`,
  `${R} .ls-cx-skel-docs{grid-template-columns:240px 1fr}${R} .ls-cx-skel-form{grid-template-columns:1fr;max-width:640px}`,
  `${R} .ls-cx-sk-card{display:flex;flex-direction:column;gap:12px}`,
  `${R} .ls-cx-sk{display:block;border-radius:var(--ls-r-sm);background:color-mix(in srgb,var(--ls-text) 9%,transparent);height:14px}`,
  `${R} .ls-cx-sk-pic{aspect-ratio:16/10;height:auto;border-radius:var(--ls-r)}${R} .ls-cx-sk-title{height:32px;width:60%}${R} .ls-cx-sk-short{width:55%}${R} .ls-cx-sk-field{height:48px}`,
  `@media (prefers-reduced-motion: no-preference){${R} .ls-cx-sk{animation:ls-cx-pulse 1.4s ease-in-out infinite}}@keyframes ls-cx-pulse{50%{opacity:.45}}`,
  `${PHONE}{${R} .ls-cx-skel{grid-template-columns:1fr}${R} .ls-cx-skel>:nth-child(n+2){display:none}}`,
];

/** An article's writing, and a docs page's, in the theme's typography. */
const PROSE = [
  `${R} .ls-prose{max-width:68ch;font-size:var(--ls-body-size,17px);line-height:1.7}`,
  `${R} .ls-prose>*+*{margin-top:1.1em}`,
  `${R} .ls-prose h2{font-family:var(--ls-t-h2-ff);font-size:var(--ls-t-h3-fs);line-height:var(--ls-t-h3-lh);font-weight:var(--ls-t-h2-fw);letter-spacing:var(--ls-t-h3-ls);margin-top:1.8em}`,
  `${R} .ls-prose h3,${R} .ls-prose h4{font-family:var(--ls-t-h3-ff);font-size:1.2em;font-weight:var(--ls-t-h3-fw);margin-top:1.6em}`,
  `${R} .ls-prose a{color:var(--ls-accent);text-underline-offset:3px}`,
  `${R} .ls-prose :where(ul,ol){padding-inline-start:1.4em}${R} .ls-prose li+li{margin-top:.35em}`,
  `${R} .ls-prose blockquote{margin-inline:0;padding-inline-start:20px;border-inline-start:3px solid var(--ls-accent);font-size:1.15em;color:var(--ls-text)}`,
  `${R} .ls-prose :where(code){font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.9em;background:var(--ls-surface);padding:.1em .35em;border-radius:4px}`,
  `${R} .ls-prose pre{overflow-x:auto;padding:16px;background:var(--ls-surface);border-radius:var(--ls-r-sm)}${R} .ls-prose pre code{padding:0;background:none}`,
  `${R} .ls-prose table{border-collapse:collapse;width:100%;display:block;overflow-x:auto}${R} .ls-prose :where(th,td){border:1px solid var(--ls-border);padding:8px 12px;text-align:start}`,
  `${R} .ls-prose hr{border:0;border-top:1px solid var(--ls-border)}`,
  `${R} .ls-prose .lead,${R} .ls-prose .standfirst{font-size:1.2em;color:var(--ls-muted)}`,
  `${R} .ls-prose .toc{padding:16px 20px;background:var(--ls-surface);border-radius:var(--ls-r-sm)}`,
  `${R} .ls-prose .footnotes{font-size:.9em;color:var(--ls-muted);border-top:1px solid var(--ls-border);padding-top:1em}`,
  `${R} .ls-prose img{max-width:100%;height:auto}`,
  // Pictures in the writing (figures.ts): full width, inset at their own width, or beside the writing.
  `${R} .ls-prose .zone{margin-inline:0;display:flex;flex-direction:column;gap:10px;max-width:min(100%,var(--fig-w,100%))}`,
  `${R} .ls-prose .zone-full{width:100%}${R} .ls-prose .zone:not(.zone-full){width:var(--fig-w,auto)}`,
  `${R} .ls-prose .zone.align-center{margin-inline:auto}${R} .ls-prose .zone.align-right{margin-inline-start:auto}`,
  `${R} .ls-prose .zone .pic{display:block;overflow:hidden;border-radius:var(--ls-r-sm);background:var(--ls-surface)}`,
  `${R} .ls-prose .zone .pic img{display:block;width:100%;height:100%;object-fit:contain}${R} .ls-prose .zone .pic img.fit-cover{object-fit:cover}`,
  `${R} .ls-prose .zone .pics{display:flex;gap:12px}${R} .ls-prose .zone .pics .pic{flex:1 1 0;min-width:0}`,
  `${R} .ls-prose .zone figcaption{font-size:.875em;line-height:1.5;color:var(--ls-muted)}${R} .ls-prose .zone figcaption strong{color:var(--ls-text);font-weight:600}${R} .ls-prose .zone .credit a{color:inherit}`,
  `${R} .ls-prose .wrap-left{float:left;margin:.35em 1.5em 1em 0}${R} .ls-prose .wrap-right{float:right;margin:.35em 0 1em 1.5em}`,
  `${R} .ls-prose :where(h2,h3,h4,hr,.zone-full){clear:both}`,
  `${PHONE}{${R} .ls-prose .zone:is(.wrap-left,.wrap-right){float:none;width:100%;max-width:100%;margin:1.1em 0 0}${R} .ls-prose .zone .pics{flex-direction:column}${R} .ls-prose .zone:not(.zone-full){width:100%}}`,
];

const BLOCKS: Readonly<Record<ConnectedSectionKind, readonly string[]>> = {
  articles: [
    `${R} .ls-cx-posts{display:grid;width:100%;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px}`,
    `${R} .ls-cx-list{grid-template-columns:1fr;gap:0}`,
    `${R} .ls-cx-card{display:flex;flex-direction:column;gap:14px;min-width:0}`,
    `${R} .ls-cx-card h3{margin:0}${R} .ls-cx-card h3 a{text-decoration:none}${R} .ls-cx-card h3 a:hover{text-decoration:underline;text-underline-offset:4px}`,
    `${R} .ls-cx-body{display:flex;flex-direction:column;gap:8px}`,
    `${R} .ls-cx-excerpt{color:var(--ls-muted);margin:0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}`,
    `${R} .ls-cx-cover{margin:0;overflow:hidden;border-radius:var(--ls-r);background:var(--ls-surface);aspect-ratio:16/10}`,
    `${R} .ls-cx-cover img{display:block;width:100%;height:100%;object-fit:cover}`,
    `${R} .ls-cx-row{padding-block:20px;border-bottom:1px solid var(--ls-border)}${R} .ls-cx-row:first-child{padding-top:0}`,
    `${R} .ls-cx-featured{grid-template-columns:minmax(0,3fr) minmax(0,2fr);align-items:start}`,
    `${R} .ls-cx-lead .ls-cx-excerpt{-webkit-line-clamp:4}`,
    `${R} .ls-cx-feed{margin:0;font-size:14px}${R} .ls-cx-feed a{color:var(--ls-muted)}`,
    `${R} .ls-cx-post .ls-in{max-width:760px;gap:28px}`,
    `${R} .ls-cx-post-head{display:flex;flex-direction:column;gap:14px}${R} .ls-cx-post-head h1{margin:0}`,
    `${R} .ls-cx-back{margin:0;font-size:14px}${R} .ls-cx-back a{color:var(--ls-muted)}`,
    `${R} .ls-cx-cover-lg{aspect-ratio:16/9}`,
    `${TABLET}{${R} .ls-cx-posts{grid-template-columns:repeat(2,minmax(0,1fr))}${R} .ls-cx-featured,${R} .ls-cx-list{grid-template-columns:1fr}}`,
    `${PHONE}{${R} .ls-cx-posts{grid-template-columns:1fr;gap:28px}}`,
    ...PROSE,
  ],
  docs: [
    `${R} .ls-cx-docs{display:grid;width:100%;grid-template-columns:260px minmax(0,1fr);gap:56px;align-items:start}`,
    `${R} .ls-cx-side{position:sticky;top:24px;display:flex;flex-direction:column;gap:16px;font-size:15px}`,
    `${R} .ls-cx-tree>summary{cursor:pointer;font-weight:600;padding:12px 16px;border:1px solid var(--ls-border);border-radius:var(--ls-r-sm);list-style-position:inside}`,
    `${R} .ls-cx-tree ul{list-style:none;margin:0;padding:0}${R} .ls-cx-tree ul ul{padding-inline-start:14px;border-inline-start:1px solid var(--ls-border);margin-inline-start:10px}`,
    `${R} .ls-cx-tree a{display:block;padding:6px 10px;border-radius:var(--ls-r-sm);text-decoration:none;color:var(--ls-muted)}`,
    `${R} .ls-cx-tree a:hover{color:var(--ls-text)}${R} .ls-cx-tree a[aria-current="page"]{color:var(--ls-text);font-weight:600;background:var(--ls-surface)}`,
    `${WIDE}{${R} .ls-cx-tree>summary{display:none}${R} .ls-cx-tree::details-content{content-visibility:visible;block-size:auto}}`,
    `${R} .ls-cx-search input{font:400 15px/1.4 var(--ls-body-font);width:100%;padding:10px 14px;border:1px solid var(--ls-border);border-radius:var(--ls-r-sm);background:var(--ls-background);color:var(--ls-text)}`,
    `${R} .ls-cx-found{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:2px}${R} .ls-cx-found:empty{display:none}`,
    `${R} .ls-cx-found a{display:block;padding:8px 10px;border-radius:var(--ls-r-sm);text-decoration:none;background:var(--ls-surface)}${R} .ls-cx-found small{display:block;color:var(--ls-muted)}`,
    `${R} .ls-cx-page{display:flex;flex-direction:column;gap:24px;min-width:0}${R} .ls-cx-page>h1,${R} .ls-cx-page>h2{margin:0}`,
    `${R} .ls-cx-pn{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:24px;padding-top:24px;border-top:1px solid var(--ls-border)}`,
    `${R} .ls-cx-pn a{display:flex;flex-direction:column;gap:4px;padding:14px 16px;border:1px solid var(--ls-border);border-radius:var(--ls-r-sm);text-decoration:none;font-weight:600}`,
    `${R} .ls-cx-pn span{font-size:13px;font-weight:400;color:var(--ls-muted)}${R} .ls-cx-next{text-align:end;grid-column:2}`,
    `${TABLET}{${R} .ls-cx-docs{grid-template-columns:200px minmax(0,1fr);gap:32px}}`,
    `${PHONE}{${R} .ls-cx-docs{grid-template-columns:1fr;gap:20px}${R} .ls-cx-side{position:static}${R} .ls-cx-pn{grid-template-columns:1fr}${R} .ls-cx-next{grid-column:1}}`,
    ...PROSE,
  ],
  form: [
    `${R} .ls-cx-form-wrap{display:flex;flex-direction:column;gap:20px;max-width:640px;width:100%}${R} .ls-cx-form-wrap>h1,${R} .ls-cx-form-wrap>h2{margin:0}`,
    `${R} .ls-cx-intro{color:var(--ls-muted);margin:0}`,
    `${R} .ls-cx-form{display:flex;flex-direction:column;gap:22px;align-items:stretch}${R} .ls-cx-form>.ls-btn{align-self:flex-start}`,
    `${R} .ls-cx-q{display:flex;flex-direction:column;gap:8px;border:0;margin:0;padding:0;min-width:0}`,
    `${R} .ls-cx-q legend{padding:0;margin-bottom:8px}`,
    `${R} .ls-cx-label{font-size:15px;font-weight:600}${R} .ls-cx-req{font-size:13px;font-weight:500;color:var(--ls-muted);margin-inline-start:6px}`,
    `${R} .ls-cx-help{font-size:14px;color:var(--ls-muted)}`,
    `${R} .ls-cx-q :where(input:not([type=radio],[type=checkbox]),textarea,select){font:400 16px/1.4 var(--ls-body-font);padding:12px 14px;min-height:48px;border:1px solid var(--ls-border);border-radius:var(--ls-r-sm);background:var(--ls-background);color:var(--ls-text);width:100%}`,
    `${R} .ls-cx-q :where(input,textarea,select):focus-visible{outline:2px solid var(--ls-accent);outline-offset:2px}`,
    `${R} .ls-cx-q :where(input,textarea,select)[aria-invalid=true]{border-color:#b42318}`,
    `${R} .ls-cx-opts{display:flex;flex-direction:column;gap:6px}${R} .ls-cx-rating .ls-cx-opts{flex-direction:row;flex-wrap:wrap}`,
    `${R} .ls-cx-opt{display:flex;align-items:center;gap:10px;min-height:44px;font-size:16px;cursor:pointer}${R} .ls-cx-opt input{width:20px;height:20px;accent-color:var(--ls-accent);margin:0}`,
    `${R} .ls-cx-rating .ls-cx-opt{min-width:44px;justify-content:center;border:1px solid var(--ls-border);border-radius:var(--ls-r-sm);padding:0 12px}`,
    `${R} .ls-cx-ends{display:flex;justify-content:space-between;font-size:13px;color:var(--ls-muted)}`,
    `${R} .ls-cx-words{margin:0;color:var(--ls-muted)}`,
    `${R} .ls-cx-err{margin:0;font-size:14px;color:#b42318;font-weight:500}`,
    `${R} .ls-cx-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}`,
    `${R} .ls-cx-sent,${R} .ls-cx-failed{display:none;padding:18px 20px;border-radius:var(--ls-r-sm)}`,
    `${R} .ls-cx-sent{background:color-mix(in srgb,var(--ls-accent) 12%,var(--ls-background));border:1px solid color-mix(in srgb,var(--ls-accent) 40%,transparent)}`,
    `${R} .ls-cx-failed{background:color-mix(in srgb,#b42318 8%,var(--ls-background));border:1px solid color-mix(in srgb,#b42318 35%,transparent)}${R} .ls-cx-failed p,${R} .ls-cx-sent p{margin:0}`,
    `${R} .ls-cx-sent:target,${R} .ls-cx-sent.ls-cx-on,${R} .ls-cx-failed:target,${R} .ls-cx-failed.ls-cx-on{display:block}`,
    `${R} .ls-cx-form-wrap:has(.ls-cx-sent:target) .ls-cx-form,${R} .ls-cx-form-wrap:has(.ls-cx-sent.ls-cx-on) .ls-cx-form{display:none}`,
    `${R} .ls-cx-closed{margin:0;padding:18px 20px;border:1px solid var(--ls-border);border-radius:var(--ls-r-sm);color:var(--ls-muted)}`,
  ],
  design: [
    `${R} .ls-cx-design{display:grid;width:100%;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}`,
    `${R} .ls-cx-shot{margin:0;display:flex;flex-direction:column;gap:10px;min-width:0}`,
    `${R} .ls-cx-shot img{display:block;width:100%;height:auto;border-radius:var(--ls-r);background:var(--ls-surface);box-shadow:0 1px 2px rgb(0 0 0/.06),0 8px 24px rgb(0 0 0/.08)}`,
    `${R} .ls-cx-shot figcaption{font-size:14px;color:var(--ls-muted)}`,
    `${R} .ls-cx-showcase{grid-template-columns:repeat(4,minmax(0,1fr))}${R} .ls-cx-showcase>:first-child{grid-column:1/-1}`,
    `${TABLET}{${R} .ls-cx-design{grid-template-columns:repeat(2,minmax(0,1fr))}${R} .ls-cx-showcase{grid-template-columns:repeat(3,minmax(0,1fr))}}`,
    `${PHONE}{${R} .ls-cx-design{grid-template-columns:1fr}${R} .ls-cx-showcase{grid-template-columns:repeat(2,minmax(0,1fr))}}`,
  ],
};

/** The rules for the connected kinds a page draws; empty when it draws none. */
export function connectedCss(kinds: Iterable<ConnectedSectionKind>): string {
  const wanted = new Set(kinds);
  if (!wanted.size) return '';
  const rules = new Set<string>(SHARED);
  for (const k of ['articles', 'docs', 'form', 'design'] as const)
    if (wanted.has(k)) for (const r of BLOCKS[k]) rules.add(r);
  return `@layer ${BASE_LAYER}{${[...rules].join('\n')}}`;
}
