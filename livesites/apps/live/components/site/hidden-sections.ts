// A section its Visibility switch hides at the breakpoint shown, as the canvas draws it (site-editor.md "Visibility"):
// in its place, faded and greyed, with a "Hidden on Phone" tag at its top left, so it can still be hovered, picked and
// shown again. The editor's canvas alone: Preview and the published page leave it out. The section's own rule hides
// it; these rules, in a sheet of their own after the site's, bring it back faded.
import type { Breakpoint } from '@livesites/design/site';
import type { RenderedSection } from './site-render-cache';
import { FRAME_LABEL } from './site-frame';

type Scheme = 'light' | 'dark';

/** How long the fade and the tag take to ease in and out. */
export const HIDDEN_FADE_MS = 200;

const TAG: Record<Scheme, { text: string; bg: string; ring: string; icon: string }> = {
  light: { text: '#334155', bg: '#ffffff', ring: 'rgb(15 23 42/.14)', icon: '#64748b' },
  dark: { text: '#cbd5e1', bg: '#0f172a', ring: 'rgb(148 163 184/.32)', icon: '#94a3b8' },
};

// Lucide's eye-off, the glyph the Pages sidebar and the items list mark a hidden thing with.
const eyeOff = (stroke: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>`,
  )}")`;

/** The sections hidden at `bp`, each with the display it has where shown. */
export function hiddenSections(
  sections: readonly RenderedSection[],
  bp: Breakpoint,
): { id: string; display: 'block' | 'flex' }[] {
  const out: { id: string; display: 'block' | 'flex' }[] = [];
  for (const s of sections) {
    const display = s.hiddenAt?.[bp];
    if (display) out.push({ id: s.id, display });
  }
  return out;
}

/** The words of the tag at `bp`. */
export const hiddenTagWords = (bp: Breakpoint) => `Hidden on ${FRAME_LABEL[bp]}`;

/** The rules that draw `hidden` faded rather than gone, and the tag, for the editor's appearance. */
export function hiddenSectionsCss(
  hidden: readonly { id: string; display: 'block' | 'flex' }[],
  scheme: Scheme,
): string {
  const c = TAG[scheme];
  const out = [
    // The tag: a pill like the Live badge, under it when the section has one.
    `[data-hidden-tag]{position:absolute;top:10px;left:10px;z-index:6;display:inline-flex;align-items:center;height:24px;box-sizing:border-box;padding:3px 10px 3px 28px;border-radius:999px;font:600 12px/18px ui-sans-serif,system-ui,sans-serif;letter-spacing:0;text-transform:none;white-space:nowrap;color:${c.text};background:${eyeOff(c.icon)} 9px 50%/14px 14px no-repeat,${c.bg};box-shadow:0 0 0 1px ${c.ring},0 1px 2px rgb(15 23 42/.12);pointer-events:none;opacity:1;filter:none}`,
    '[data-live]>[data-hidden-tag]{top:42px}',
    // The fade eases as the switch changes; the site's own rules on these parts win over it (:where).
    `@media (prefers-reduced-motion:no-preference){:where([data-section]>:not([data-hidden-tag])){transition:opacity ${HIDDEN_FADE_MS}ms ease-out,filter ${HIDDEN_FADE_MS}ms ease-out}}`,
  ];
  for (const h of hidden) {
    const sel = `[data-section="${CSS.escape(h.id)}"]`;
    out.push(
      `${sel}{display:${h.display}!important}`,
      `${sel}>:not([data-hidden-tag]){opacity:.35;filter:grayscale(1)}`,
    );
  }
  return out.join('\n');
}

const NO_DATES: ReadonlyMap<string, string> = new Map();

/** Puts the tag in each hidden section and takes it out of the rest. A tag that comes or goes on a section already
 *  drawn (its switch changed) fades; one on a section drawn afresh (another edit to it) is simply there. */
export function syncHiddenTags(
  drawn: Iterable<[string, Element]>,
  hidden: ReadonlySet<string>,
  bp: Breakpoint,
  fade: boolean,
  // A section a rule will show says when instead (components/shortcuts/section-tags.ts).
  dated: ReadonlyMap<string, string> = NO_DATES,
): void {
  for (const [id, el] of drawn) {
    const tag = el.querySelector(':scope>[data-hidden-tag]');
    const words = dated.get(id) ?? hiddenTagWords(bp);
    if (hidden.has(id)) {
      if (tag && !tag.hasAttribute('data-leaving')) {
        if (tag.textContent !== words) tag.textContent = words;
        continue;
      }
      tag?.remove();
      const next = el.ownerDocument.createElement('span');
      next.setAttribute('data-hidden-tag', '');
      next.setAttribute('aria-hidden', 'true');
      next.textContent = words;
      el.appendChild(next);
      if (fade && el.hasAttribute('data-hidden-seen') && typeof next.animate === 'function')
        next.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: HIDDEN_FADE_MS,
          easing: 'ease-out',
        });
    } else if (tag && !tag.hasAttribute('data-leaving')) {
      if (!fade || typeof tag.animate !== 'function') tag.remove();
      else {
        tag.setAttribute('data-leaving', '');
        const a = tag.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: HIDDEN_FADE_MS,
          easing: 'ease-out',
          fill: 'forwards',
        });
        a.onfinish = () => tag.remove();
      }
    }
    // Drawn at least once: a tag from here on comes with its switch, so it fades in.
    if (!el.hasAttribute('data-hidden-seen')) el.setAttribute('data-hidden-seen', '');
  }
}
