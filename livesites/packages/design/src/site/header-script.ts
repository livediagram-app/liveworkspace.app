// What a sticky header's page runs (docs/specs/030-site/section-library.md "A header that stays in view"): the phone
// menu closes on Escape, on a press outside it and on a link within the page; and the header is measured, so one whose
// words wrap still leaves its links in view and jump links clear. HEADER_JS is the published page's own script, as the
// file the build writes; startHeader does the same from outside a document (Preview's, whose sandbox runs no script).
// header-script.test.ts holds the two to the same behaviour.
import { STICKY_CLASS } from './sticky-header';

/** The room kept over the links once the row over them has scrolled off, px (sticky-header.ts). */
const OVER = 18;

export const HEADER_JS = `(()=>{const d=document,h=d.querySelector('.${STICKY_CLASS}');if(!h)return;const open=()=>h.querySelector('details.ls-menu[open]'),shut=f=>{const m=open();if(!m)return;m.open=false;if(f)m.querySelector('summary').focus()};d.addEventListener('keydown',e=>{if(e.key==='Escape')shut(1)});d.addEventListener('pointerdown',e=>{const m=open();if(m&&!m.contains(e.target))shut()});h.addEventListener('click',e=>{const a=e.target.closest('.ls-menu-links a');if(a&&a.hash&&a.pathname===location.pathname)shut()});const fit=()=>{const n=h.querySelector('.ls-nav'),s=getComputedStyle(h),b=h.getBoundingClientRect(),o=h.classList.contains('ls-stick-2')&&n?n.getBoundingClientRect().top-b.top-${OVER}:0,t=o>${OVER * 2}?o:0,v=Math.round(b.height+parseFloat(s.marginBottom)-parseFloat(s.getPropertyValue('--ls-sm'))-t);if(h.classList.contains('ls-stick-2')){h.style.setProperty('--ls-st',-t+'px');h.style.setProperty('--ls-se',t+'px')}d.documentElement.style.setProperty('--ls-hd',v+'px')};fit();if(window.ResizeObserver)new ResizeObserver(fit).observe(h.firstElementChild)})();
`;

// The few DOM shapes it uses, written out: Workers that import this package typecheck without the DOM lib.
type Style = {
  marginBottom: string;
  getPropertyValue(name: string): string;
};
type HeaderEl = {
  classList: { contains(c: string): boolean };
  style: { setProperty(name: string, value: string): void };
  querySelector(selector: string): HeaderEl | null;
  getBoundingClientRect(): { top: number; height: number };
  contains(other: unknown): boolean;
  removeAttribute(name: string): void;
  focus(): void;
};
type HeaderEvent = { key?: string; target: unknown };
type HeaderDoc = {
  querySelector(selector: string): HeaderEl | null;
  documentElement: { style: HeaderEl['style'] };
  addEventListener(type: string, fn: (e: HeaderEvent) => void): void;
  defaultView: {
    getComputedStyle(el: never): Style;
    addEventListener(type: string, fn: () => void): void;
  } | null;
};

/** HEADER_JS for a document seen from outside it. Its listeners go with the document. */
export function startHeader(doc: HeaderDoc): void {
  const header = doc.querySelector(`.${STICKY_CLASS}`);
  const win = doc.defaultView;
  if (!header || !win) return;
  const open = () => header.querySelector('details.ls-menu[open]');
  const shut = (focus: boolean) => {
    const menu = open();
    if (!menu) return;
    menu.removeAttribute('open');
    if (focus) menu.querySelector('summary')?.focus();
  };
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') shut(true);
  });
  doc.addEventListener('pointerdown', (e) => {
    if (!open()?.contains(e.target)) shut(false);
  });
  const twoRows = header.classList.contains('ls-stick-2');
  const fit = () => {
    const style = win.getComputedStyle(header as never);
    const box = header.getBoundingClientRect();
    const nav = twoRows ? header.querySelector('.ls-nav') : null;
    const over = nav ? nav.getBoundingClientRect().top - box.top - OVER : 0;
    // On a phone the links share the brand's row, so nothing scrolls off.
    const off = over > OVER * 2 ? over : 0;
    const slim = parseFloat(style.getPropertyValue('--ls-sm')) || 0;
    const height = Math.round(box.height + (parseFloat(style.marginBottom) || 0) - slim - off);
    if (twoRows) {
      header.style.setProperty('--ls-st', `${-off}px`);
      header.style.setProperty('--ls-se', `${off}px`);
    }
    doc.documentElement.style.setProperty('--ls-hd', `${height}px`);
  };
  fit();
  win.addEventListener('resize', fit);
}
