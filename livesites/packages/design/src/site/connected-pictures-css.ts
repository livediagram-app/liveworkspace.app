// The rules Diagrams, Slides and Infographics draw with (connected-pictures.ts): the pictures in their own colours,
// every frame around them (cards, the Split's columns, the Zoomable frame, the Slideshow's controls, the Tabs
// switcher, the Lightbox) in the theme's variables, light and dark. Tablet and Phone as container queries.
import { CONTAINER_NAME, ROOT_CLASS } from './render-css';
import { BREAKPOINT_MAX_WIDTH } from './types';

const R = `.${ROOT_CLASS}`;
const TABLET = `@container ${CONTAINER_NAME} (max-width: ${BREAKPOINT_MAX_WIDTH.tablet}px)`;
const PHONE = `@container ${CONTAINER_NAME} (max-width: ${BREAKPOINT_MAX_WIDTH.phone}px)`;

const SHADOW = '0 1px 2px rgb(0 0 0/.05),0 12px 32px rgb(0 0 0/.08)';
const TABS = Array.from(
  { length: 12 },
  (_, i) =>
    `${R} .ls-cx-tabs:has(.ls-cx-tab-in:nth-of-type(${i + 1}):checked) .ls-cx-tab-panel:nth-child(${i + 1})`,
).join(',');

/** Shared by the three kinds: figures, cards, captions, Split and the grids. */
const PICTURES = [
  `${R} .ls-cx-px{width:100%;min-width:0}`,
  `${R} .ls-cx-px-fig{margin:0;display:flex;flex-direction:column;gap:12px;min-width:0}`,
  `${R} .ls-cx-px img{display:block;width:100%;height:auto}`,
  `${R} .ls-cx-px-card{display:block;overflow:hidden;padding:clamp(12px,2.5cqi,28px);background:var(--ls-surface);border:1px solid var(--ls-border);border-radius:var(--ls-r);box-shadow:${SHADOW}}`,
  `${R} .ls-cx-px-card img{border-radius:var(--ls-r-sm)}`,
  `${R} .ls-cx-px-fig figcaption{display:flex;align-items:baseline;gap:12px;font-size:15px;color:var(--ls-muted)}`,
  `${R} .ls-cx-px-framed .ls-cx-px-fig figcaption{justify-content:center}`,
  `${R} .ls-cx-num{color:var(--ls-accent);font-variant-numeric:tabular-nums;font-weight:600;font-size:.9em}`,
  // Split: the section's own heading and words on the left, the picture on the right.
  `${R} .ls-cx:has(>.ls-in>.ls-cx-px-split:not(:only-child))>.ls-in{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:clamp(32px,6cqi,72px);align-items:center}`,
  `${R} .ls-cx:has(>.ls-in>.ls-cx-px-split)>.ls-in>.ls-cx-px-split{grid-column:2;grid-row:1}`,
  // Gallery and Grid: two or three across.
  `${R} .ls-cx-px-gallery{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:32px 28px}`,
  `${R} .ls-cx-px-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px 24px}`,
  `${R} :is(.ls-cx-px-gallery,.ls-cx-px-grid)>.ls-cx-px-fig:only-child{grid-column:1/-1;max-width:880px;width:100%;justify-self:center}`,
  `${R} :is(.ls-cx-px-gallery,.ls-cx-px-grid) figcaption{color:var(--ls-text);font-weight:600}`,
  // Filmstrip: large pictures in a row that scrolls sideways and snaps.
  `${R} .ls-cx-px-strip{display:flex;gap:28px;overflow-x:auto;scroll-snap-type:x mandatory;padding:4px 2px 18px;scrollbar-width:thin;scrollbar-color:var(--ls-border) transparent}`,
  `${R} .ls-cx-px-strip>.ls-cx-px-fig{flex:0 0 72%;scroll-snap-align:start}${R} .ls-cx-px-strip>.ls-cx-px-fig:only-child{flex-basis:100%}`,
  `${R} :is(.ls-cx-px-strip,.ls-cx-scroll,.ls-cx-twrap,.ls-cx-show,.ls-cx-zoom):focus-visible{outline:2px solid var(--ls-accent);outline-offset:4px}`,
  // Stack: each at full width, one under another, numbered.
  `${R} .ls-cx-px-stack{display:flex;flex-direction:column;gap:clamp(40px,7cqi,80px);max-width:1040px;margin-inline:auto}`,
  `${R} .ls-cx-px-stack figcaption{order:-1;font-size:1.1em;font-weight:600;color:var(--ls-text)}`,
  `${PHONE}{${R} .ls-cx:has(>.ls-in>.ls-cx-px-split:not(:only-child))>.ls-in{grid-template-columns:1fr;gap:28px}${R} .ls-cx:has(>.ls-in>.ls-cx-px-split)>.ls-in>.ls-cx-px-split{grid-column:1;grid-row:auto}${R} .ls-cx-px-gallery,${R} .ls-cx-px-grid{grid-template-columns:1fr;gap:28px}${R} .ls-cx-px-strip{gap:16px}${R} .ls-cx-px-strip>.ls-cx-px-fig{flex-basis:86%}}`,
  `${TABLET}{${R} .ls-cx-px-grid{grid-template-columns:repeat(2,minmax(0,1fr))}${R} .ls-cx-px-strip>.ls-cx-px-fig{flex-basis:82%}}`,
];

/** A round tool button: Zoomable's and the Slideshow's. Hidden until its script is ready. */
const TOOL = [
  `${R} .ls-cx-tool{display:inline-grid;place-items:center;width:40px;height:40px;padding:0;border:1px solid var(--ls-border);border-radius:999px;background:var(--ls-background);color:var(--ls-text);cursor:pointer;box-shadow:0 1px 3px rgb(0 0 0/.12);transition:border-color .15s,color .15s}`,
  `${R} .ls-cx-tool:hover{border-color:var(--ls-accent);color:var(--ls-accent)}${R} .ls-cx-tool:focus-visible{outline:2px solid var(--ls-accent);outline-offset:2px}`,
];

export const DIAGRAM_CSS: readonly string[] = [
  ...PICTURES,
  ...TOOL,
  `${R} .ls-cx-px-framed{max-width:960px;margin-inline:auto}`,
  // Zoomable: without its script the frame scrolls the diagram at its own size, the buttons hidden.
  `${R} .ls-cx-zoom{position:relative;width:100%;border:1px solid var(--ls-border);border-radius:var(--ls-r);background:var(--ls-surface);overflow:hidden}`,
  `${R} .ls-cx-zoom-view{overflow:auto;max-height:70vh;padding:16px}${R} .ls-cx-zoom-view img{width:auto;max-width:none}`,
  `${R} .ls-cx-zoom-tools{position:absolute;right:12px;bottom:12px;display:none;flex-direction:column;gap:8px}`,
  `${R} .ls-cx-zoom[data-ready] .ls-cx-zoom-tools{display:flex}`,
  `${R} .ls-cx-zoom[data-ready] .ls-cx-zoom-view{position:relative;overflow:hidden;padding:0;aspect-ratio:var(--ar,16/10);max-height:70vh;cursor:grab;touch-action:none;user-select:none}`,
  `${R} .ls-cx-zoom[data-ready] .ls-cx-zoom-view:active{cursor:grabbing}`,
  `${R} .ls-cx-zoom[data-ready]:not(.ls-cx-still) .ls-cx-zoom-view img{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}`,
  // The editor's still frame: the diagram fitted, the buttons drawn.
  `${R} .ls-cx-zoom.ls-cx-still .ls-cx-zoom-view{display:grid;place-items:center;padding:24px;cursor:default}${R} .ls-cx-zoom.ls-cx-still .ls-cx-zoom-view img{max-width:100%;max-height:100%;width:auto;height:auto}`,
  // Tabs: radio buttons drawn as a switcher; the checked one's diagram shown.
  `${R} .ls-cx-tabs{display:flex;flex-direction:column;gap:20px}`,
  `${R} .ls-cx-tab-bar{display:flex;flex-wrap:wrap;gap:4px;align-self:flex-start;padding:4px;background:var(--ls-surface);border:1px solid var(--ls-border);border-radius:999px;max-width:100%}`,
  `${R} .ls-cx-tab-in{position:absolute;opacity:0;width:1px;height:1px;margin:0;pointer-events:none}`,
  `${R} .ls-cx-tab{padding:8px 16px;border-radius:999px;font-size:14px;font-weight:600;color:var(--ls-muted);cursor:pointer;white-space:nowrap;transition:background .15s,color .15s}`,
  `${R} .ls-cx-tab:hover{color:var(--ls-text)}`,
  `${R} .ls-cx-tab-in:checked+.ls-cx-tab{background:var(--ls-background);color:var(--ls-text);box-shadow:0 1px 3px rgb(0 0 0/.12)}`,
  `${R} .ls-cx-tab-in:focus-visible+.ls-cx-tab{outline:2px solid var(--ls-accent);outline-offset:2px}`,
  `${R} .ls-cx-tab-panel{display:none}${TABS}{display:block}`,
  `${PHONE}{${R} .ls-cx-tab-bar{flex-wrap:nowrap;overflow-x:auto;border-radius:var(--ls-r-sm);align-self:stretch}${R} .ls-cx-zoom-tools{right:8px;bottom:8px}}`,
];

/** The Slideshow: one slide at a time. Without its script a row that scrolls sideways and snaps. */
const SLIDESHOW = [
  `${R} .ls-cx-show{position:relative;display:flex;flex-direction:column;gap:16px;width:100%}`,
  `${R} .ls-cx-show-track{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;border-radius:var(--ls-r);background:var(--ls-surface);border:1px solid var(--ls-border);box-shadow:${SHADOW};scrollbar-width:none}`,
  `${R} .ls-cx-show-track::-webkit-scrollbar{display:none}`,
  `${R} .ls-cx-slide{flex:0 0 100%;margin:0;scroll-snap-align:center}${R} .ls-cx-slide img{display:block;width:100%;height:auto}`,
  `${R} .ls-cx-show-ctl{display:none}${R} .ls-cx-show[data-ready] .ls-cx-show-ctl{display:contents}`,
  `${R} .ls-cx-show-prev,${R} .ls-cx-show-next{position:absolute;top:calc(50% - 28px);transform:translateY(-50%)}`,
  `${R} .ls-cx-show-prev{left:12px}${R} .ls-cx-show-next{right:12px}`,
  `${R} .ls-cx-show-foot{display:flex;align-items:center;justify-content:center;gap:16px;min-height:24px}`,
  `${R} .ls-cx-dots{display:flex;flex-wrap:wrap;justify-content:center;gap:2px}`,
  `${R} .ls-cx-dot{width:24px;height:24px;padding:0;border:0;background:none;cursor:pointer;display:grid;place-items:center}`,
  `${R} .ls-cx-dot::before{content:"";width:8px;height:8px;border-radius:999px;background:color-mix(in srgb,var(--ls-text) 22%,transparent);transition:width .2s,background .2s}`,
  `${R} .ls-cx-dot[aria-current=true]::before{width:20px;background:var(--ls-accent)}`,
  `${R} .ls-cx-dot:focus-visible{outline:2px solid var(--ls-accent);outline-offset:1px;border-radius:999px}`,
  `${R} .ls-cx-show-count{font-size:14px;color:var(--ls-muted);font-variant-numeric:tabular-nums;white-space:nowrap}`,
  `${R} .ls-cx-show.ls-cx-still .ls-cx-show-track{overflow:hidden}`,
];

export const DECK_CSS: readonly string[] = [
  ...PICTURES,
  ...TOOL,
  ...SLIDESHOW,
  `${R} .ls-cx-px-slideshow{max-width:1040px;margin-inline:auto}`,
  `${R} .ls-cx-px-framed{max-width:960px;margin-inline:auto}`,
  // Featured: the slide large, its speaker notes beside it.
  `${R} .ls-cx-px-feat{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,4fr);gap:clamp(28px,5cqi,56px);align-items:start}`,
  `${R} .ls-cx-notes{display:flex;flex-direction:column;gap:12px;padding-top:4px;font-size:1.05em;line-height:1.65}`,
  `${R} .ls-cx-notes p{margin:0}${R} .ls-cx-notes-label{font-size:13px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--ls-muted)}`,
  `${PHONE}{${R} .ls-cx-px-feat{grid-template-columns:1fr;gap:24px}${R} .ls-cx-show-prev,${R} .ls-cx-show-next{display:none}${R} .ls-cx-show-foot{gap:10px}}`,
];

export const INFOGRAPHIC_CSS: readonly string[] = [
  ...PICTURES,
  `${R} .ls-cx-px-framed{max-width:880px;margin-inline:auto}`,
  // Scroll Panel: a tall infographic in a panel that scrolls inside the page.
  `${R} .ls-cx-px-scroll{max-width:880px;margin-inline:auto}`,
  `${R} .ls-cx-scroll{max-height:80vh;overflow-y:auto;overscroll-behavior:contain;border:1px solid var(--ls-border);border-radius:var(--ls-r);background:var(--ls-surface);scrollbar-width:thin;scrollbar-color:var(--ls-border) transparent}`,
  // Lightbox: thumbnails that open the page full size over the site, by :target.
  `${R} .ls-cx-lb-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px 24px}`,
  `${R} .ls-cx-lb-thumb{display:flex;flex-direction:column;gap:12px;color:var(--ls-text);text-decoration:none;min-width:0}`,
  `${R} .ls-cx-lb-thumb .ls-cx-px-card{transition:border-color .15s,transform .2s var(--ls-ease,ease)}${R} a.ls-cx-lb-thumb:hover .ls-cx-px-card{border-color:var(--ls-accent);transform:translateY(-2px)}`,
  `${R} .ls-cx-lb-thumb .ls-cx-px-card img{aspect-ratio:3/4;object-fit:cover;object-position:top}`,
  `${R} a.ls-cx-lb-thumb:focus-visible{outline:2px solid var(--ls-accent);outline-offset:4px;border-radius:var(--ls-r)}`,
  `${R} .ls-cx-lb-name{font-size:15px;font-weight:600}`,
  `${R} .ls-cx-lb-grid>:only-child{grid-column:1/-1;max-width:560px;width:100%;justify-self:center}`,
  `${R} .ls-cx-lb{position:fixed;inset:0;z-index:50;display:none;align-items:flex-start;justify-content:center;padding:64px 24px 24px;overflow-y:auto;background:color-mix(in srgb,var(--ls-text) 72%,transparent)}`,
  `${R} .ls-cx-lb:target{display:flex}${R} .ls-cx-lb img{display:block;max-width:min(100%,1100px);height:auto;border-radius:var(--ls-r-sm);box-shadow:0 24px 64px rgb(0 0 0/.4)}`,
  `${R} .ls-cx-lb-close{position:fixed;top:14px;right:18px;display:grid;place-items:center;width:44px;height:44px;border-radius:999px;background:var(--ls-background);color:var(--ls-text);font-size:28px;line-height:1;text-decoration:none;box-shadow:0 2px 8px rgb(0 0 0/.25)}`,
  `${R} .ls-cx-lb-close:focus-visible{outline:2px solid var(--ls-accent);outline-offset:2px}`,
  `${TABLET}{${R} .ls-cx-lb-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}`,
  `${PHONE}{${R} .ls-cx-lb-grid{grid-template-columns:1fr}${R} .ls-cx-lb{padding:64px 12px 12px}}`,
];
