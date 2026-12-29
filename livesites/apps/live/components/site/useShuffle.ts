'use client';
// Applying a theme and Shuffle (docs/specs/030-site/theme-studio.md): a whole new look as one commit, so one undo step,
// restyling every page through the theme's variables; the toast names it and offers Compare and Undo. Shuffle draws a
// set of looks onto Style's Presets within the locks and the Keep While Shuffling chips; picking one applies it, and
// with Layout unkept moves each section to another design of its kind, its words kept.
import { useCallback } from 'react';
import {
  isChromeSlot,
  shuffleTheme,
  setTheme,
  type Site,
  type SiteTheme,
  type ShuffleKeep,
} from '@livesites/design/site';
import { shuffleLayout } from '@livesites/templates/site';
import { seededRandom } from '@livesites/design/site';
import { track } from '@/lib/telemetry';
import { useToast } from '@/hooks/ui/useToast';
import { useOptionalEditorContext } from '@/app/design/[id]/EditorContext';
import { setSiteEditor } from './site-editor-store';
import { useSite } from './useSite';

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** "Brutal theme on 7 pages and 31 sections", or "New look on ..." for a shuffle. */
export function themeToastText(site: Site, lead: string): string {
  const sections = site.sections.filter((s) => !isChromeSlot(s.pageId)).length;
  return `${lead} on ${plural(site.pages.length, 'page')} and ${plural(sections, 'section')}`;
}

export function useApplyTheme() {
  const { site, commit } = useSite();
  const toast = useToast();
  const undo = useOptionalEditorContext()?.undo;
  return useCallback(
    (next: SiteTheme, lead: string, opts: { layouts?: boolean; seed?: number } = {}) => {
      if (!site) return;
      const before = site;
      const r = seededRandom(opts.seed ?? Date.now());
      // One function for the toast's count and the commit, so both see the same sections.
      const restyle = (s: Site): Site => {
        const out = setTheme(s, next);
        if (!opts.layouts) return out;
        return {
          ...out,
          sections: out.sections.map((sec) => (sec.componentId ? sec : shuffleLayout(sec, r))),
        };
      };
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

/** The looks a shuffle rolled from `seed`: none the same as the site's, none the same as another. */
export function rolledLooks(theme: SiteTheme, keep: ShuffleKeep, seed: number): SiteTheme[] {
  const out: SiteTheme[] = [];
  const seen = new Set([JSON.stringify(theme)]);
  for (let i = 0; out.length < STYLE_PICKS && i < STYLE_PICKS * 3; i++) {
    const look = shuffleTheme(theme, keep, seed + i * 7919);
    const key = JSON.stringify(look);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(look);
  }
  return out;
}
