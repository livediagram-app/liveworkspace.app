'use client';

// Choose a Kit's cards (liveworkspace/docs/specs/010-site/site.md "Start a Project"): one poster card per kit the
// search and category leave, in the catalogue's order, each a button that opens its Set It Up. A card opens with its
// files' picture (KitFileArt), then its title and line, the words searched for marked, and a foot of its parts' app
// logos and how many files; the parts' names are read out. Three across from lg, two from sm, one on a phone. Each
// card carries its own view-transition name, so a search's reflow slides the cards that stay (KitGallery).
import type { KeyboardEvent } from 'react';
import { KITS as ALL_KITS, kitOffered, type Kit, type KitId } from '@liveworkspace/index-client';
import { isListedApp } from '@liveworkspace/sites';
import { BrandMark } from '@liveworkspace/brand';
import { KitFileArt } from './KitFileArt';
import { markedStretches } from './kit-search';
import { appName, filesLine } from './kit-words';

// The kits the page offers: each as this build's environment offers it, its parts in an app held here left out
// (kits.md "Held apps"), so the page never shows or names livesites where it is held.
export const KITS: readonly Kit[] = ALL_KITS.map((kit) =>
  kitOffered(kit, (app) => isListedApp(app, 'elsewhere')),
);

/** An offered kit by id, or null for one this page does not offer. */
export const offeredKit = (id: string | null): Kit | null =>
  KITS.find((kit) => kit.id === id) ?? null;

/** A line with the words searched for marked. */
export function Marked({ text, words }: { text: string; words: readonly string[] }) {
  return (
    <>
      {markedStretches(text, words).map((s, i) =>
        s.hit ? (
          <mark
            key={i}
            className="rounded-[3px] bg-amber-100 px-px text-inherit dark:bg-amber-400/25 dark:text-white"
          >
            {s.text}
          </mark>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}

export function KitCards({
  kits,
  words,
  onPick,
  onUp,
}: {
  kits: readonly Kit[];
  words: readonly string[];
  onPick: (kit: KitId) => void;
  // Up from a card in the first row: back to the search.
  onUp: () => void;
}) {
  // Arrows walk the cards in reading order; Up from the first card goes back to the search.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const cards = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[data-kit]'));
    const at = cards.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    const step: Record<string, number> = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
    };
    if (!(e.key in step)) return;
    e.preventDefault();
    const to = at + step[e.key]!;
    if (to < 0) onUp();
    else cards[Math.min(cards.length - 1, to)]?.focus();
  };
  return (
    <div
      role="list"
      aria-label="Kits"
      onKeyDown={onKeyDown}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {kits.map((kit) => (
        <div
          key={kit.id}
          role="listitem"
          className="flex"
          style={{ viewTransitionName: `kit-${kit.id}` }}
        >
          <button
            type="button"
            data-kit={kit.id}
            onClick={() => onPick(kit.id)}
            className="group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left transition-[border-color,box-shadow,transform] duration-micro outline-none hover:border-slate-300 hover:shadow-md focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 motion-safe:hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:focus-visible:ring-brand-400 dark:focus-visible:ring-offset-slate-950"
          >
            <KitFileArt kit={kit} />
            <span className="flex flex-1 flex-col gap-1.5 p-4 sm:p-5">
              <span className="text-base font-semibold text-slate-900 dark:text-white">
                <Marked text={kit.title} words={words} />
              </span>
              <span className="text-sm text-slate-600 dark:text-slate-400">
                <Marked text={kit.summary} words={words} />
              </span>
              <span className="sr-only">
                {kit.parts.map((part) => `${part.name} in ${appName(part.app)}`).join(', ')}
              </span>
              <span className="mt-auto flex items-center justify-between gap-3 pt-3">
                <span aria-hidden className="flex gap-1.5">
                  {kit.parts.map((part) => (
                    <BrandMark key={part.slot} app={part.app} className="size-5" />
                  ))}
                </span>
                <span className="text-xs text-slate-600 dark:text-slate-400">{filesLine(kit)}</span>
              </span>
            </span>
          </button>
        </div>
      ))}
    </div>
  );
}
