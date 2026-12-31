// The rules connected sections draw with (docs/specs/050-connected-content/blueprints/model-and-render.md "Drawing"):
// one static block per kind, the theme's variables only, Tablet and Phone as container queries on the page root, in
// the shared cascade layer so a section's own rules (its spacing, width and colours) still win. A page carries only
// the blocks of the kinds it draws.
import { atMost, BASE_LAYER, CONTAINER_NAME, ROOT_CLASS } from './render-css';
import { BREAKPOINT_MAX_WIDTH } from './types';
import { CONNECTED_KINDS, type ConnectedSectionKind } from './connected';
import { CARDS_CSS } from './connected-cards-css';
import { DECK_CSS, DIAGRAM_CSS, INFOGRAPHIC_CSS } from './connected-pictures-css';

const R = `.${ROOT_CLASS}`;
const TABLET = atMost('tablet');
const PHONE = atMost('phone');
const WIDE = `@container ${CONTAINER_NAME} (min-width: ${BREAKPOINT_MAX_WIDTH.phone + 1}px)`;

const SHARED = [
  `${R} .ls-cx-meta{display:flex;flex-wrap:wrap;gap:8px;color:var(--ls-muted);font-size:14px;margin:0}`,
  `${R} .ls-cx-note{padding:24px;border:1px dashed var(--ls-border);border-radius:var(--ls-r);color:var(--ls-muted);text-align:center}`,
  `${R} .ls-cx-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`,
  `${R} .ls-cx-skel{display:grid;width:100%;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}`,
  `${R} .ls-cx-skel:is(.ls-cx-skel-diagram,.ls-cx-skel-deck,.ls-cx-skel-infographic){grid-template-columns:1fr}${R} .ls-cx-sk-wide{aspect-ratio:16/8}`,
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
    // Magazine: the newest across the width, its cover beside its words, the rest three across under it.
    `${R} .ls-cx-magazine{display:flex;flex-direction:column;gap:48px;width:100%}`,
    `${R} .ls-cx-magazine>.ls-cx-lead{padding-bottom:48px;border-bottom:1px solid var(--ls-border)}`,
    `${R} .ls-cx-magazine>.ls-cx-lead:has(.ls-cx-cover){display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:48px;align-items:center}`,
    `${R} .ls-cx-magazine>.ls-cx-lead .ls-cx-body{gap:14px}${R} .ls-cx-magazine>.ls-cx-lead .ls-cx-excerpt{font-size:1.1em;-webkit-line-clamp:5}`,
    // Index: a compact list, the date in its own column.
    `${R} .ls-cx-index{display:flex;flex-direction:column;width:100%;border-top:1px solid var(--ls-text)}`,
    `${R} .ls-cx-ix-row{display:grid;grid-template-columns:200px minmax(0,1fr) auto;gap:32px;align-items:baseline;padding:22px 0;border-bottom:1px solid var(--ls-border)}`,
    `${R} .ls-cx-ix-row h3{margin:0}${R} .ls-cx-ix-row h3 a{text-decoration:none}${R} .ls-cx-ix-row h3 a:hover{text-decoration:underline;text-underline-offset:4px}`,
    `${R} .ls-cx-ix-date,${R} .ls-cx-ix-by{font-size:14px;color:var(--ls-muted);font-variant-numeric:tabular-nums;white-space:nowrap}`,
    // Carousel: cards in a row that scrolls sideways and snaps, the next one peeking.
    `${R} .ls-cx-carousel{display:flex;gap:28px;width:100%;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:16px;scrollbar-width:thin;scrollbar-color:var(--ls-border) transparent;mask-image:linear-gradient(90deg,#000 calc(100% - 56px),transparent)}`,
    `${R} .ls-cx-carousel>.ls-cx-card{flex:0 0 calc((100% - 56px)/2.6);scroll-snap-align:start}`,
    `${R} .ls-cx-carousel:focus-visible{outline:2px solid var(--ls-accent);outline-offset:4px}`,
    // One post in a Grid, Latest or Carousel is a lead, its cover beside its words, not one small card and two empty
    // columns. At Phone it is a card again (below).
    `${R} :is(.ls-cx-grid,.ls-cx-latest,.ls-cx-carousel)>.ls-cx-card:only-child{grid-column:1/-1;flex:1 1 100%}`,
    `${R} .ls-cx-carousel:has(>.ls-cx-card:only-child){mask-image:none;padding-bottom:0}`,
    `${R} :is(.ls-cx-grid,.ls-cx-latest,.ls-cx-carousel)>.ls-cx-card:only-child:has(.ls-cx-cover){display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:40px;align-items:center}`,
    `${TABLET}{${R} .ls-cx-posts{grid-template-columns:repeat(2,minmax(0,1fr))}${R} .ls-cx-featured,${R} .ls-cx-list{grid-template-columns:1fr}${R} .ls-cx-magazine>.ls-cx-lead:has(.ls-cx-cover){grid-template-columns:1fr;gap:24px}${R} .ls-cx-magazine>.ls-cx-posts{grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}${R} .ls-cx-magazine>.ls-cx-posts h3{font-size:min(var(--ls-t-h3-fs),3cqi)}${R} .ls-cx-ix-row{grid-template-columns:150px minmax(0,1fr) auto;gap:20px}${R} .ls-cx-carousel>.ls-cx-card{flex-basis:calc((100% - 28px)/1.7)}}`,
    `${PHONE}{${R} .ls-cx-posts{grid-template-columns:1fr;gap:28px}${R} .ls-cx-magazine{gap:32px}${R} .ls-cx-magazine>.ls-cx-posts{grid-template-columns:1fr;gap:28px}${R} .ls-cx-magazine>.ls-cx-posts h3{font-size:var(--ls-t-h3-fs)}${R} .ls-cx-magazine>.ls-cx-lead{padding-bottom:32px}${R} .ls-cx-ix-row{grid-template-columns:1fr;gap:6px;padding:18px 0}${R} .ls-cx-ix-by{display:none}${R} .ls-cx-carousel{gap:16px}${R} .ls-cx-carousel>.ls-cx-card{flex-basis:80%}${R} :is(.ls-cx-grid,.ls-cx-latest,.ls-cx-carousel)>.ls-cx-card:only-child:has(.ls-cx-cover){display:flex;gap:14px}}`,
    ...PROSE,
  ],
  docs: [
    `${R} .ls-cx-docs{display:grid;width:100%;grid-template-columns:260px minmax(0,1fr);gap:56px;align-items:start}`,
    `${R} .ls-cx-side{position:sticky;top:24px;display:flex;flex-direction:column;gap:16px;font-size:15px}`,
    `${R} .ls-cx-tree>summary{cursor:pointer;font-weight:600;padding:12px 16px;border:1px solid var(--ls-border);border-radius:var(--ls-r-sm);list-style-position:inside}`,
    `${R} .ls-cx-tree ul{list-style:none;margin:0;padding:0}${R} .ls-cx-tree ul ul{padding-inline-start:14px;border-inline-start:1px solid var(--ls-border);margin-inline-start:10px}`,
    `${R} .ls-cx-tree a{display:block;padding:6px 10px;border-radius:var(--ls-r-sm);text-decoration:none;color:var(--ls-muted)}`,
    `${R} .ls-cx-tree a:hover{color:var(--ls-text)}${R} .ls-cx-tree a[aria-current="page"]{color:var(--ls-text);font-weight:600;background:var(--ls-surface)}`,
    `${WIDE}{${R} .ls-cx-tree:not(.ls-cx-fold)>summary{display:none}${R} .ls-cx-tree:not(.ls-cx-fold)::details-content{content-visibility:visible;block-size:auto}}`,
    `${R} .ls-cx-search input{font:400 15px/1.4 var(--ls-body-font);width:100%;padding:10px 14px;border:1px solid var(--ls-border);border-radius:var(--ls-r-sm);background:var(--ls-background);color:var(--ls-text)}`,
    `${R} .ls-cx-found{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:2px}${R} .ls-cx-found:empty{display:none}`,
    `${R} .ls-cx-found a{display:block;padding:8px 10px;border-radius:var(--ls-r-sm);text-decoration:none;background:var(--ls-surface)}${R} .ls-cx-found small{display:block;color:var(--ls-muted)}`,
    `${R} .ls-cx-page{display:flex;flex-direction:column;gap:24px;min-width:0}${R} .ls-cx-page>h1,${R} .ls-cx-page>h2{margin:0}`,
    `${R} .ls-cx-pn{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:24px;padding-top:24px;border-top:1px solid var(--ls-border)}`,
    `${R} .ls-cx-pn a{display:flex;flex-direction:column;gap:4px;padding:14px 16px;border:1px solid var(--ls-border);border-radius:var(--ls-r-sm);text-decoration:none;font-weight:600}`,
    `${R} .ls-cx-pn span{font-size:14px;font-weight:400;color:var(--ls-muted)}${R} .ls-cx-next{text-align:end;grid-column:2}`,
    // Right Rail: the page first, the tree in a ruled rail on its right.
    `${R} .ls-cx-docs.ls-cx-docs-rail{grid-template-columns:minmax(0,1fr) 240px}`,
    `${R} .ls-cx-docs-rail>.ls-cx-side{border-inline-start:1px solid var(--ls-border);padding-inline-start:24px}`,
    // Focus: one centred reading column, the tree folded into Pages above it.
    `${R} .ls-cx-docs.ls-cx-docs-focus{grid-template-columns:minmax(0,720px);justify-content:center;gap:32px}`,
    `${R} .ls-cx-docs-focus>.ls-cx-side{position:static}${R} .ls-cx-fold>summary{display:flex;align-items:center;justify-content:space-between;list-style:none}${R} .ls-cx-fold>summary::-webkit-details-marker{display:none}`,
    `${R} .ls-cx-fold>summary::after{content:"";width:8px;height:8px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg) translateY(-2px);transition:transform .15s}${R} .ls-cx-fold[open]>summary::after{transform:rotate(225deg)}`,
    `${R} .ls-cx-fold[open]>nav{padding:12px 4px 0}`,
    // Cards, Help Centre and Contents: the front page leads with an index.
    `${R} .ls-cx-docs-index{display:flex;flex-direction:column;gap:48px;width:100%}`,
    `${R} .ls-cx-docs-head{display:flex;flex-direction:column;gap:16px;max-width:720px}${R} .ls-cx-docs-head>:is(h1,h2){margin:0}`,
    // A page's title never breaks a word: it gives way to the room it has (a wide face's capitals on a phone).
    `${R} :is(.ls-cx-docs-head,.ls-cx-page)>:is(h1,h2){font-size:min(var(--ls-t-h1-fs),13cqi)}`,
    `${R} .ls-cx-dcards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}`,
    `${R} .ls-cx-dcard{display:flex;flex-direction:column;gap:10px;padding:28px;border:1px solid var(--ls-border);border-radius:var(--ls-r);background:var(--ls-background);color:var(--ls-text);text-decoration:none;transition:border-color .15s,box-shadow .15s}`,
    `${R} .ls-cx-dcard:hover{border-color:var(--ls-accent);box-shadow:0 8px 24px rgb(0 0 0/.08)}${R} .ls-cx-dcard:focus-visible{outline:2px solid var(--ls-accent);outline-offset:2px}`,
    `${R} .ls-cx-dcard-x{color:var(--ls-muted)}${R} .ls-cx-dcard-n{margin-top:auto;padding-top:8px;font-size:14px;font-weight:600;color:var(--ls-accent)}`,
    `${R} .ls-cx-help-band{display:flex;flex-direction:column;align-items:center;text-align:center;gap:18px;padding:64px 32px;background:var(--ls-surface);border-radius:var(--ls-r)}`,
    `${R} .ls-cx-help-band>:is(h1,h2){margin:0;font-size:min(var(--ls-t-h1-fs),13cqi)}${R} .ls-cx-help-lead{margin:0;max-width:56ch;color:var(--ls-muted);font-size:1.15em}`,
    `${R} .ls-cx-search-big{width:min(100%,560px);margin-top:8px;text-align:start}${R} .ls-cx-search-big input{font-size:17px;padding:16px 20px;border-radius:var(--ls-r);opacity:1}`,
    `${R} .ls-cx-hgroups{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px 32px}`,
    `${R} .ls-cx-hgroup{display:flex;flex-direction:column;gap:12px;padding-top:20px;border-top:2px solid var(--ls-text)}`,
    `${R} .ls-cx-hgroup h3{margin:0}${R} .ls-cx-hgroup h3 a{text-decoration:none}${R} .ls-cx-hgroup p{margin:0;color:var(--ls-muted)}`,
    `${R} .ls-cx-hgroup ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}${R} .ls-cx-hgroup li a{color:var(--ls-muted);text-decoration:none}${R} .ls-cx-hgroup a:hover{color:var(--ls-text);text-decoration:underline;text-underline-offset:3px}`,
    `${R} .ls-cx-toc>ol{columns:2;column-gap:64px}${R} .ls-cx-toc-label{margin:0 0 4px;font-size:14px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--ls-muted)}`,
    `${R} .ls-cx-toc ol{list-style:none;margin:0;padding:0;counter-reset:ls-toc}${R} .ls-cx-toc li{counter-increment:ls-toc}`,
    `${R} .ls-cx-toc>ol>li{break-inside:avoid;padding:16px 0;border-top:1px solid var(--ls-border)}${R} .ls-cx-toc>ol>li>a{font-weight:600;font-size:1.1em}`,
    `${R} .ls-cx-toc a{text-decoration:none;color:var(--ls-text)}${R} .ls-cx-toc a:hover{text-decoration:underline;text-underline-offset:3px}`,
    `${R} .ls-cx-toc a::before{content:counters(ls-toc,".");display:inline-block;min-width:2.4em;color:var(--ls-accent);font-variant-numeric:tabular-nums}`,
    `${R} .ls-cx-toc ol ol{margin-top:8px;display:flex;flex-direction:column;gap:6px}${R} .ls-cx-toc ol ol a{color:var(--ls-muted)}${R} .ls-cx-toc ol ol ol{padding-inline-start:2.4em}`,
    `${TABLET}{${R} .ls-cx-docs{grid-template-columns:200px minmax(0,1fr);gap:32px}${R} .ls-cx-docs.ls-cx-docs-rail{grid-template-columns:minmax(0,1fr) 200px}${R} .ls-cx-dcards,${R} .ls-cx-hgroups{grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}${R} :is(.ls-cx-dcard-t,.ls-cx-hgroup h3){font-size:min(var(--ls-t-h3-fs),3cqi)}${R} .ls-cx-toc>ol{column-gap:40px}}`,
    `${PHONE}{${R} .ls-cx-docs,${R} .ls-cx-docs.ls-cx-docs-rail,${R} .ls-cx-docs.ls-cx-docs-focus{grid-template-columns:1fr;gap:20px}${R} .ls-cx-side{position:static}${R} .ls-cx-docs-rail>.ls-cx-side{order:-1;border:0;padding:0}${R} .ls-cx-pn{grid-template-columns:1fr}${R} .ls-cx-next{grid-column:1}${R} .ls-cx-docs-index{gap:32px}${R} .ls-cx-dcards,${R} .ls-cx-hgroups{grid-template-columns:1fr}${R} .ls-cx-help-band{padding:40px 20px}${R} :is(.ls-cx-dcard-t,.ls-cx-hgroup h3){font-size:min(var(--ls-t-h3-fs),7cqi)}${R} .ls-cx-toc>ol{columns:1}}`,
    ...PROSE,
  ],
  form: [
    `${R} .ls-cx-form-wrap{display:flex;flex-direction:column;gap:20px;max-width:640px;width:100%}`,
    `${R} .ls-cx-form-head{display:flex;flex-direction:column;gap:12px}${R} .ls-cx-form-head>:is(h1,h2){margin:0}${R} .ls-cx-form-main{display:flex;flex-direction:column;gap:20px}`,
    `${R} .ls-cx-intro{color:var(--ls-muted);margin:0}`,
    `${R} .ls-cx-form{display:flex;flex-direction:column;gap:22px;align-items:stretch}${R} .ls-cx-form>.ls-btn{align-self:flex-start}`,
    `${R} .ls-cx-q{display:flex;flex-direction:column;gap:8px;border:0;margin:0;padding:0;min-width:0}`,
    `${R} .ls-cx-q legend{padding:0;margin-bottom:8px}`,
    `${R} .ls-cx-label{font-size:15px;font-weight:600}${R} .ls-cx-req{font-size:14px;font-weight:500;color:var(--ls-muted);margin-inline-start:6px}`,
    `${R} .ls-cx-help{font-size:14px;color:var(--ls-muted)}`,
    `${R} .ls-cx-q :where(input:not([type=radio],[type=checkbox]),textarea,select){font:400 16px/1.4 var(--ls-body-font);padding:12px 14px;min-height:48px;border:1px solid var(--ls-border);border-radius:var(--ls-r-sm);background:var(--ls-background);color:var(--ls-text);width:100%}`,
    `${R} .ls-cx-q :where(input,textarea,select):focus-visible{outline:2px solid var(--ls-accent);outline-offset:2px}`,
    `${R} .ls-cx-q :where(input,textarea,select)[aria-invalid=true]{border-color:#b42318}`,
    `${R} .ls-cx-opts{display:flex;flex-direction:column;gap:6px}${R} .ls-cx-rating .ls-cx-opts{flex-direction:row;flex-wrap:wrap}`,
    `${R} .ls-cx-opt{display:flex;align-items:center;gap:10px;min-height:44px;font-size:16px;cursor:pointer}${R} .ls-cx-opt input{width:20px;height:20px;accent-color:var(--ls-accent);margin:0}`,
    `${R} .ls-cx-rating .ls-cx-opt{min-width:44px;justify-content:center;border:1px solid var(--ls-border);border-radius:var(--ls-r-sm);padding:0 12px}`,
    `${R} .ls-cx-ends{display:flex;justify-content:space-between;font-size:14px;color:var(--ls-muted)}`,
    `${R} .ls-cx-words{margin:0;color:var(--ls-muted)}`,
    `${R} .ls-cx-err{margin:0;font-size:14px;color:#b42318;font-weight:500}`,
    `${R} .ls-cx-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}`,
    `${R} .ls-cx-sent,${R} .ls-cx-failed{display:none;padding:18px 20px;border-radius:var(--ls-r-sm)}`,
    `${R} .ls-cx-sent{background:color-mix(in srgb,var(--ls-accent) 12%,var(--ls-background));border:1px solid color-mix(in srgb,var(--ls-accent) 40%,transparent)}`,
    `${R} .ls-cx-failed{background:color-mix(in srgb,#b42318 8%,var(--ls-background));border:1px solid color-mix(in srgb,#b42318 35%,transparent)}${R} .ls-cx-failed p,${R} .ls-cx-sent p{margin:0}`,
    `${R} .ls-cx-sent:target,${R} .ls-cx-sent.ls-cx-on,${R} .ls-cx-failed:target,${R} .ls-cx-failed.ls-cx-on{display:block}`,
    `${R} .ls-cx-form-wrap:has(.ls-cx-sent:target) .ls-cx-form,${R} .ls-cx-form-wrap:has(.ls-cx-sent.ls-cx-on) .ls-cx-form{display:none}`,
    `${R} .ls-cx-closed{margin:0;padding:18px 20px;border:1px solid var(--ls-border);border-radius:var(--ls-r-sm);color:var(--ls-muted)}`,
    // Two Columns: short answers two across, long answers, choices and the button across the width.
    `${R} .ls-cx-form-columns{max-width:800px}${R} .ls-cx-form-columns .ls-cx-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 20px}`,
    `${R} .ls-cx-form-columns .ls-cx-form>:is(.ls-cx-wide,.ls-cx-failed,.ls-btn){grid-column:1/-1}${R} .ls-cx-form-columns .ls-cx-form>.ls-btn{justify-self:start}`,
    // Card: the form on a raised card.
    `${R} .ls-cx-form-card{padding:40px;gap:28px;background:var(--ls-surface);border:1px solid var(--ls-border);border-radius:var(--ls-r);box-shadow:0 1px 2px rgb(0 0 0/.04),0 16px 40px rgb(0 0 0/.08);margin-inline:auto}`,
    `${R} .ls-cx-form-card .ls-cx-form>.ls-btn{align-self:stretch;justify-content:center}`,
    // Split: the heading and words on the left, the questions on the right.
    `${R} .ls-cx-form-split{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:72px;max-width:none;align-items:start}`,
    `${R} .ls-cx-form-split>.ls-cx-form-head{position:sticky;top:24px;gap:16px}${R} .ls-cx-form-split .ls-cx-intro{font-size:1.1em}`,
    // Inline: the questions side by side in one wrapping row, the button at its end.
    `${R} .ls-cx-form-inline{max-width:none;padding:36px 40px;background:var(--ls-surface);border-radius:var(--ls-r)}${R} .ls-cx-form-inline .ls-cx-form{flex-direction:row;flex-wrap:wrap;align-items:flex-end;gap:16px}`,
    `${R} .ls-cx-form-inline .ls-cx-q{flex:1 1 200px}${R} .ls-cx-form-inline .ls-cx-q:has(textarea){flex:2 1 280px}${R} .ls-cx-form-inline textarea{height:48px;min-height:48px;resize:vertical}`,
    `${R} .ls-cx-form-inline .ls-cx-form>:is(.ls-cx-group,.ls-cx-words,.ls-cx-failed){flex-basis:100%}${R} .ls-cx-form-inline .ls-cx-form>.ls-btn{align-self:flex-end;flex:0 0 auto;min-height:48px}`,
    // Underlined: editorial; small capital labels over open fields ruled underneath.
    `${R} .ls-cx-form-underlined .ls-cx-form{gap:34px}${R} .ls-cx-form-underlined .ls-cx-label{font-size:13px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--ls-muted)}`,
    `${R} .ls-cx-form-underlined .ls-cx-q :where(input:not([type=radio],[type=checkbox]),textarea,select){border:0;border-bottom:1.5px solid color-mix(in srgb,var(--ls-text) 35%,transparent);border-radius:0;background:transparent;padding:8px 0 12px;font-size:20px}`,
    `${R} .ls-cx-form-underlined .ls-cx-q :where(input,textarea,select):focus-visible{outline:none;border-bottom-color:var(--ls-accent);box-shadow:0 1.5px 0 0 var(--ls-accent)}`,
    `${R} .ls-cx-form-underlined .ls-cx-q textarea{min-height:72px;resize:vertical}${R} .ls-cx-form-underlined .ls-cx-req{text-transform:none;letter-spacing:0;font-weight:400}`,
    `${TABLET}{${R} .ls-cx-form-split{gap:40px}}`,
    `${PHONE}{${R} .ls-cx-form-columns .ls-cx-form{grid-template-columns:1fr}${R} .ls-cx-form-card{padding:24px 20px}${R} .ls-cx-form-split{grid-template-columns:1fr;gap:24px}${R} .ls-cx-form-split>.ls-cx-form-head{position:static}${R} .ls-cx-form-inline{padding:24px 20px}${R} .ls-cx-form-inline .ls-cx-q,${R} .ls-cx-form-inline .ls-cx-q:has(textarea){flex-basis:100%}${R} .ls-cx-form-inline .ls-cx-form>.ls-btn{flex-basis:100%;justify-content:center}}`,
  ],
  design: [
    `${R} .ls-cx-design{display:grid;width:100%;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}`,
    `${R} .ls-cx-shot{margin:0;display:flex;flex-direction:column;gap:10px;min-width:0}`,
    `${R} .ls-cx-shot img{display:block;width:100%;height:auto;border-radius:var(--ls-r);background:var(--ls-surface);box-shadow:0 1px 2px rgb(0 0 0/.06),0 8px 24px rgb(0 0 0/.08)}`,
    `${R} .ls-cx-shot figcaption{font-size:14px;color:var(--ls-muted)}`,
    `${R} .ls-cx-showcase{grid-template-columns:repeat(4,minmax(0,1fr))}${R} .ls-cx-showcase>:first-child{grid-column:1/-1}`,
    // Filmstrip: large pages in a row that scrolls sideways and snaps.
    `${R} .ls-cx-design.ls-cx-filmstrip{display:flex;gap:28px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:16px;scrollbar-width:thin;scrollbar-color:var(--ls-border) transparent;mask-image:linear-gradient(90deg,#000 calc(100% - 56px),transparent)}`,
    `${R} .ls-cx-filmstrip>.ls-cx-shot{flex:0 0 68%;scroll-snap-align:start}${R} .ls-cx-filmstrip:focus-visible{outline:2px solid var(--ls-accent);outline-offset:4px}`,
    // Browser Frames: each page in a browser window, two across.
    `${R} .ls-cx-design.ls-cx-browser{grid-template-columns:repeat(2,minmax(0,1fr));gap:40px 32px}`,
    `${R} .ls-cx-window{overflow:hidden;border:1px solid var(--ls-border);border-radius:var(--ls-r);background:var(--ls-surface);box-shadow:0 1px 2px rgb(0 0 0/.06),0 16px 40px rgb(0 0 0/.1)}`,
    `${R} .ls-cx-window-bar{display:flex;gap:7px;padding:12px 14px;border-bottom:1px solid var(--ls-border)}${R} .ls-cx-window-bar i{width:10px;height:10px;border-radius:50%;background:color-mix(in srgb,var(--ls-text) 22%,transparent)}`,
    `${R} .ls-cx-window img{border-radius:0;box-shadow:none}${R} .ls-cx-browser figcaption{font-weight:600;color:var(--ls-text)}`,
    // Stack: each page at full width, one under another, numbered.
    `${R} .ls-cx-design.ls-cx-stack{grid-template-columns:minmax(0,1fr);gap:80px;max-width:1040px}`,
    `${R} .ls-cx-stack figcaption{order:-1;display:flex;align-items:baseline;gap:16px;font-size:1.15em;font-weight:600;color:var(--ls-text);padding-bottom:6px}`,
    `${R} .ls-cx-num{color:var(--ls-accent);font-variant-numeric:tabular-nums;font-size:.85em}`,
    // Mosaic: the first page large over two rows, the rest filling in around it, names on the pictures.
    `${R} .ls-cx-design.ls-cx-mosaic{grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-flow:dense;gap:16px}`,
    `${R} .ls-cx-mosaic>.ls-cx-shot{position:relative;gap:0}${R} .ls-cx-mosaic>:first-child{grid-column:span 2;grid-row:span 2}`,
    // A design page is shown whole, never cropped (its words would be cut): set in its tile on the surface, with a band
    // at the tile's foot for its name.
    `${R} .ls-cx-mosaic img{box-sizing:border-box;aspect-ratio:16/10;height:100%;object-fit:contain;padding:16px 16px 56px;box-shadow:none}${R} .ls-cx-mosaic>:first-child img{position:absolute;inset:0;aspect-ratio:auto}`,
    // One or two pages: no tile spans rows it cannot fill.
    `${R} .ls-cx-mosaic>:only-child{grid-column:1/-1;grid-row:auto}${R} .ls-cx-mosaic>:only-child img{position:static;aspect-ratio:16/9}`,
    // One page in a Gallery, Browser Frames or Showcase takes the row, as wide as reads well.
    `${R} .ls-cx-design:is(.ls-cx-gallery,.ls-cx-browser,.ls-cx-showcase)>.ls-cx-shot:only-child{grid-column:1/-1;width:100%;max-width:880px}`,
    `${R} .ls-cx-mosaic figcaption{position:absolute;left:12px;bottom:12px;padding:4px 12px;border-radius:999px;background:var(--ls-background);color:var(--ls-text);font-size:14px;font-weight:600;box-shadow:0 1px 3px rgb(0 0 0/.12)}`,
    `${TABLET}{${R} .ls-cx-design{grid-template-columns:repeat(2,minmax(0,1fr))}${R} .ls-cx-showcase{grid-template-columns:repeat(3,minmax(0,1fr))}${R} .ls-cx-filmstrip>.ls-cx-shot{flex-basis:80%}${R} .ls-cx-design.ls-cx-stack{gap:56px}${R} .ls-cx-design.ls-cx-mosaic{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}}`,
    `${PHONE}{${R} .ls-cx-design,${R} .ls-cx-design.ls-cx-browser{grid-template-columns:1fr}${R} .ls-cx-showcase{grid-template-columns:repeat(2,minmax(0,1fr))}${R} .ls-cx-filmstrip>.ls-cx-shot{flex-basis:86%}${R} .ls-cx-design.ls-cx-filmstrip{gap:16px}${R} .ls-cx-design.ls-cx-stack{gap:40px}${R} .ls-cx-design.ls-cx-mosaic{grid-template-columns:1fr}${R} .ls-cx-mosaic>:first-child{grid-column:auto}${R} .ls-cx-mosaic>:first-child img{position:static;aspect-ratio:16/10}}`,
  ],
  diagram: DIAGRAM_CSS,
  cards: CARDS_CSS,
  deck: DECK_CSS,
  infographic: INFOGRAPHIC_CSS,
};

/** The rules for the connected kinds a page draws; empty when it draws none. */
export function connectedCss(kinds: Iterable<ConnectedSectionKind>): string {
  const wanted = new Set(kinds);
  if (!wanted.size) return '';
  const rules = new Set<string>(SHARED);
  for (const k of Object.keys(CONNECTED_KINDS) as ConnectedSectionKind[])
    if (wanted.has(k)) for (const r of BLOCKS[k]) rules.add(r);
  return `@layer ${BASE_LAYER}{${[...rules].join('\n')}}`;
}

/** A published Contact form's rules (contact.ts): its honeypot hidden, and its sent and failed messages, shown by
 *  their anchors with no script and by the form script in place, as a Form section's are. The form gives way to its
 *  thanks outside the base layer: the form is a drawn node whose own `display` is unlayered, and would win. */
export function contactFormCss(): string {
  const sentHidesForm = `${R} .ls-ct:has(.ls-cx-sent:target)>form,${R} .ls-ct:has(.ls-cx-sent.ls-cx-on)>form{display:none}`;
  // The thanks sits in a box with the form's own look, so it keeps the form's padding, width and ground in every layout.
  const sentBoxWaits = `${R} .ls-ct:not(:has(.ls-cx-sent:target,.ls-cx-sent.ls-cx-on))>.ls-ct-sent{display:none}`;
  // A form laid out as a row gives the failed message a line of its own, under its fields and button.
  const failedWraps = `${R} .ls-ct>form:has(>.ls-cx-failed:target),${R} .ls-ct>form:has(>.ls-cx-failed.ls-cx-on){flex-wrap:wrap}`;
  return `@layer ${BASE_LAYER}{${[
    `${R} .ls-ct,${R} .ls-cf{display:contents}`,
    `${R} .ls-cx-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}`,
    `${R} .ls-ct .ls-cx-sent,${R} .ls-ct .ls-cx-failed{display:none;padding:18px 20px;border-radius:var(--ls-r-sm)}`,
    // The thanks takes the form's place in its row, beside the details that stay (section-library.md "Where the answers go").
    `${R} .ls-ct .ls-cx-sent{box-sizing:border-box;flex:1 1 0;min-width:0;width:100%;max-height:max-content;align-self:start}`,
    `${R} .ls-ct .ls-cx-sent{background:color-mix(in srgb,var(--ls-accent) 12%,var(--ls-background));border:1px solid color-mix(in srgb,var(--ls-accent) 40%,transparent)}`,
    `${R} .ls-ct form>.ls-cx-failed{box-sizing:border-box;width:100%;grid-column:1/-1}`,
    `${R} .ls-ct .ls-cx-failed{background:color-mix(in srgb,#b42318 8%,var(--ls-background));border:1px solid color-mix(in srgb,#b42318 35%,transparent)}${R} .ls-ct .ls-cx-failed p,${R} .ls-ct .ls-cx-sent p{margin:0}`,
    `${R} .ls-ct .ls-cx-sent:target,${R} .ls-ct .ls-cx-sent.ls-cx-on,${R} .ls-ct .ls-cx-failed:target,${R} .ls-ct .ls-cx-failed.ls-cx-on{display:block}`,
  ].join('\n')}}\n${sentHidesForm}\n${sentBoxWaits}\n${failedWraps}`;
}
