'use client';
// A face's row in Type and the list it opens (docs/specs/030-site/theme-studio.md "Type"): a popover of its own over
// Style on a desktop, a sheet on a phone, so nothing under the row moves; every face on offer at once by its kind, each
// named in its own letters, the one in use ticked. A face no longer offered shows only to a site still set in it.
import { useEffect, useId, useState } from 'react';
import { lucideCheck, lucideChevronDown } from '@liveworkspace/icons/lucide';
import { ResponsivePopover, lucideGlyph, useMediaQuery } from '@livesites/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { canvasThemeHeroArt } from '@liveworkspace/ui/dialog-hero-art/canvas-theme';
import { googleFontsHref, siteFont, snapWeight, type SiteFont } from '@livesites/design/site';
import { loadSiteFonts } from '../SiteFrame';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { fontColumns } from './theme-studio-helpers';

const Chevron = lucideGlyph(lucideChevronDown, 14);
const Tick = lucideGlyph(lucideCheck, 14);

const COLUMNS = { heading: fontColumns('heading'), body: fontColumns('body') };
/** The weight each name is drawn in, or the face's nearest: strong enough to show its character at 15 px,
 *  and a little over Semibold so a face with only the weights each side of it takes the stronger. */
const NAME_WEIGHT = 620;
const nameWeight = (f: SiteFont) => snapWeight(f.id, NAME_WEIGHT);

/** The one weight of each face its name needs, so opening the list loads no more than that. */
const listHref = (fonts: readonly SiteFont[]) =>
  googleFontsHref(
    fonts.map((f) => f.id),
    Object.fromEntries(fonts.map((f) => [f.id, [nameWeight(f)]])),
  );

export function FontPicker({
  label,
  slot,
  fontId,
  onPick,
}: {
  label: string;
  slot: 'heading' | 'body';
  fontId: string;
  onPick: (id: string) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const phone = !useMediaQuery('(min-width: 640px)');
  const face = siteFont(fontId);
  const columns = COLUMNS[slot];
  const title = `${label} Font`;
  useEffect(() => {
    if (open) loadSiteFonts(listHref(columns.flat().flatMap((g) => g.fonts)));
  }, [open, columns]);
  const close = () => setOpen(false);
  const pick = (id: string) => {
    if (id !== fontId) onPick(id);
    close();
  };
  const list = (
    <div
      className={
        // On a phone the list scrolls under the sheet's header, which stays with Back to Type and the close.
        phone
          ? 'min-h-0 overflow-y-auto overscroll-contain px-3 pb-4 pt-1'
          : `grid gap-x-3 p-3 ${columns.length > 1 ? 'grid-cols-3' : ''}`
      }
    >
      {face.retired ? (
        <button
          type="button"
          aria-pressed
          onClick={close}
          className={`${ROW} ${ROW_ON} col-span-full mb-2 py-2`}
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px]" style={nameStyle(face)}>
              {face.label}
            </span>
            <span className="mt-0.5 block text-xs text-slate-600 dark:text-slate-300">
              No longer offered. Your site keeps it until you pick another.
            </span>
          </span>
          <Tick />
        </button>
      ) : null}
      {columns.map((groups) => (
        <div key={groups[0]!.category} className="min-w-0">
          {groups.map((g) => (
            <div key={g.category} role="group" aria-label={g.label} className="pb-2">
              <p className="px-2 pb-1 pt-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                {g.label}
              </p>
              {g.fonts.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={f.id === fontId}
                  onClick={() => pick(f.id)}
                  className={`${ROW} ${f.id === fontId ? ROW_ON : ROW_OFF}`}
                >
                  <span className="min-w-0 flex-1 truncate text-[15px]" style={nameStyle(f)}>
                    {f.label}
                  </span>
                  {f.id === fontId ? <Tick /> : null}
                </button>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
  return (
    <>
      <button
        ref={setAnchor}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 text-left hover:border-slate-300 hover:bg-slate-50 aria-expanded:border-brand-600 md:min-h-9 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 dark:aria-expanded:border-brand-400"
      >
        <span className="w-14 shrink-0 text-xs text-slate-500 dark:text-slate-400">{label}</span>
        <span
          className="min-w-0 flex-1 truncate text-[15px] text-slate-900 dark:text-slate-100"
          style={nameStyle(face)}
        >
          {face.label}
        </span>
        <span className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}>
          <Chevron />
        </span>
      </button>
      <ResponsivePopover
        open={open}
        onClose={close}
        anchor={anchor}
        titleId={titleId}
        align="start"
        width={anchor?.offsetWidth || 560}
        bare
      >
        {phone ? (
          // A screen of Style's Type: its art, with Back to Type where its mark stands.
          <HeroDialogHeader
            art={canvasThemeHeroArt}
            titleId={titleId}
            title={title}
            help={<HelpArticleLink article="changingTheme" variant="header" />}
            onBack={close}
            backLabel="Back to Type"
            onClose={close}
          />
        ) : (
          <h2 id={titleId} className="sr-only">
            {title}
          </h2>
        )}
        {list}
      </ResponsivePopover>
    </>
  );
}

const nameStyle = (f: SiteFont) => ({ fontFamily: f.stack, fontWeight: nameWeight(f) });
const ROW =
  'flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left md:min-h-8';
const ROW_ON = 'bg-brand-50 text-brand-900 dark:bg-brand-950 dark:text-brand-100';
const ROW_OFF = 'text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800';
