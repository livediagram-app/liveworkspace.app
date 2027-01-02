'use client';
// A few ready-made rules in a small quiet block (docs/specs/013-workspace/automations.md "Offered where it helps"): each a
// row with what starts it, its name and what it does for the site, opening that template.
import type { ItemTemplate } from '@liveworkspace/automations/item';
import { lucideGlyph } from '@livesites/ui';
import { lucideChevronRight } from '@liveworkspace/icons/lucide';
import { sitePicture } from '@/components/automations/site-picture-kinds';

const Chevron = lucideGlyph(lucideChevronRight, 14);
const NOBODY = { tabs: [], people: [], timeZone: 'UTC' };

export function OfferRows({
  label,
  offers,
  onOpen,
}: {
  label: string;
  offers: readonly ItemTemplate[];
  onOpen: (template: ItemTemplate) => void;
}) {
  return (
    <ul
      aria-label={label}
      data-rule-offers=""
      className="flex flex-col divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700"
    >
      {offers.map((t) => {
        const Icon = sitePicture(t.build(NOBODY).body)[0]!.glyph;
        return (
          <li key={t.id}>
            <button
              type="button"
              data-rule-offer={t.id}
              onClick={() => onOpen(t)}
              className="flex min-h-11 w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left outline-none transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 active:bg-slate-100 motion-reduce:transition-none dark:hover:bg-slate-800 dark:active:bg-slate-700"
            >
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-lg bg-cyan-50 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-200"
              >
                <Icon aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-pretty text-slate-900 dark:text-slate-50">
                  {t.name}
                </span>
                <span className="block text-xs text-pretty text-slate-600 dark:text-slate-300">
                  {t.description}
                </span>
              </span>
              <span aria-hidden className="shrink-0 text-slate-500 dark:text-slate-400">
                <Chevron />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
