'use client';
// Applying a theme and Shuffle (docs/specs/030-site/theme-studio.md): a whole new look as one commit, so one undo step,
// restyling every page through the theme's variables; the toast names it and offers Compare and Undo. Shuffle draws a
// set of looks onto Style's Presets within the locks and the Keep While Shuffling chips; picking one applies it, and
// with Layout unkept moves each section to another site of its kind, its words kept.
import { useCallback } from 'react';
import {
  isChromeSlot,
  shuffleTheme,
  setTheme,
  type Site,
  type SiteTheme,
  type ShuffleKeep,
} from '@livesites/design/site';
import { pickLayout, swapLayout } from '@livesites/templates/site';
import { seededRandom } from '@livesites/design/site';
import { track } from '@/lib/telemetry';
import { useToast } from '@/hooks/ui/useToast';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { setSiteEditor } from './site-editor-store';
import { useSite } from './useSite';

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** "Brutal theme on 7 pages and 31 sections", or "New look on ..." for a shuffle. */
export function themeToastText(site: Site, lead: string): string {
  const sections = site.sections.filter((s) => !isChromeSlot(s.pageId)).length;
  return `${lead} on ${plural(site.pages.length, 'page')} and ${plural(sections, 'section')}`;
}

/** A shuffled look's layouts: each section's id to the variant its tile moves it to. */
export type RolledLayouts = Readonly<Record<string, string>>;

/** The layouts a shuffled tile moves the site's sections to, rolled once from `seed` against the site as it was when
 *  Shuffle was pressed, so its preview and a press on it agree however the site has changed since (theme-studio.md
 *  "Shuffle"). A section from a component, or of a kind with one layout, is left out. */
export function rolledLayouts(site: Site, seed: number): RolledLayouts {
  const r = seededRandom(seed);
  const out: Record<string, string> = {};
  for (const sec of site.sections) {
    if (sec.componentId) continue;
    const id = pickLayout(sec, r);
    if (id) out[sec.id] = id;
  }
  return out;
}

/** The site in `theme`, each section the `layouts` name moved to its layout there (one already in it, or one added
 *  since the roll, left as it is). Pressing a tile twice gives the same site. */
export function applyLook(site: Site, theme: SiteTheme, layouts: RolledLayouts | null): Site {
  const out = setTheme(site, theme);
  if (!layouts) return out;
  return {
    ...out,
    sections: out.sections.map((sec) => {
      const to = layouts[sec.id];
      return to && to !== sec.variant ? (swapLayout(sec, to) ?? sec) : sec;
    }),
  };
}

export function useApplyTheme() {
  const { site, commit } = useSite();
  const toast = useToast();
  const undo = useOptionalEditorContext()?.undo;
  return useCallback(
    (next: SiteTheme, lead: string, opts: { layouts?: RolledLayouts | null } = {}) => {
      if (!site) return;
      const before = site;
      // One function for the toast's count and the commit, so both see the same sections.
      const restyle = (s: Site): Site => applyLook(s, next, opts.layouts ?? null);
      const after = restyle(site);
      commit((s) => (s === site ? after : restyle(s)));
      setSiteEditor({ compare: null });
      toast.action({
        key: 'site-theme-applied',
        message: themeToastText(after, lead),
        actions: [
          {
            label: 'Compare',
            ariaLabel: 'Compare with the look before',
            onSelect: () => setSiteEditor({ compare: before }),
          },
          ...(undo ? [{ label: 'Undo', onSelect: () => undo() }] : []),
        ],
      });
    },
    [site, commit, toast, undo],
  );
}

/** A fresh seed for each Shuffle: from the browser's crypto source, so no two presses follow a fixed sequence. Tests
 *  set `shuffleSeedSource.next` to their own. */
export const shuffleSeedSource = {
  next: (): number => {
    const c = globalThis.crypto;
    if (c?.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0]! >>> 1;
    return Math.floor(Math.random() * 2 ** 31);
  },
};

/** How many looks a shuffle of Style's Presets rolls. */
export const STYLE_PICKS = 12;

/** Shuffle (Style's button, Shift+S): rolls Style's Presets afresh, each tile a new look within what the Keep While
 *  Shuffling chips keep, as livedocuments' Quick Picks roll. It changes nothing on the site: a press on a tile does. */
export function useShuffle(): () => void {
  return useCallback(() => {
    setSiteEditor({ panel: 'style', styleView: null, stylePicks: shuffleSeedSource.next() });
    track('UI', 'Used', 'SiteStyleShuffle');
  }, []);
}

/** The font pairing a look's tile is named by: its heading face and its body face. */
const pairOf = (look: SiteTheme) => `${look.type.heading}|${look.type.body}`;

// How many tiles before a look its pairing is kept from, where it can be helped: a row of three and the tile above.
const PAIR_GAP = 3;

/** The looks a shuffle rolled from `seed`: none the same as the site's, none the same as another, and no two tiles
 *  side by side (nor one under the other in a row of three) named by the same font pairing, while the roll has
 *  enough pairings to keep them apart (theme-studio.md "Shuffle"). */
export function rolledLooks(theme: SiteTheme, keep: ShuffleKeep, seed: number): SiteTheme[] {
  const pool: SiteTheme[] = [];
  const seen = new Set([JSON.stringify(theme)]);
  for (let i = 0; pool.length < STYLE_PICKS * 3 && i < STYLE_PICKS * 6; i++) {
    const look = shuffleTheme(theme, keep, seed + i * 7919);
    const key = JSON.stringify(look);
    if (seen.has(key)) continue;
    seen.add(key);
    pool.push(look);
  }
  // In the order rolled, each tile takes the first look whose pairing none of the last PAIR_GAP tiles has; failing
  // that, one unlike the tile before; failing that (fonts kept, so every look shares one pairing), the next.
  const out: SiteTheme[] = [];
  while (out.length < STYLE_PICKS && pool.length > 0) {
    const near = out.slice(-PAIR_GAP).map(pairOf);
    const last = near.at(-1);
    let at = pool.findIndex((look) => !near.includes(pairOf(look)));
    if (at < 0) at = pool.findIndex((look) => pairOf(look) !== last);
    if (at < 0) at = 0;
    out.push(pool.splice(at, 1)[0]!);
  }
  return out;
}
