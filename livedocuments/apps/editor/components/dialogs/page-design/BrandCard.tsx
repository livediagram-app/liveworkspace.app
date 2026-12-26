'use client';

// Tab Style's Brand card and the Text panel's Brand Fonts card (docs/specs/011-theme/brand-kit.md "The Brand card",
// "Pickers show the brand first"): the kit the document offers, in its own colours and faces. Apply Brand Kit dresses
// the tab in it as one undo step; worn, the card says so, with the Logo on Title Slides switch and Undo. Nothing
// shows for a guest, or where the document offers no kit.
import { useState } from 'react';
import { FONTS } from '@livedocuments/document';
import { Select, Switch } from '@liveworkspace/ui';
import { brandColourOf, brandLogoFor, type BrandKit } from '@liveworkspace/settings/brand-kit';
import { firstCharacter } from '@liveworkspace/model-core/text-cut';
import {
  brandLogoSide,
  hasBrandLogo,
  hasTitleSlide,
  wearsBrandFonts,
  wearsBrandKit,
  withBrandFonts,
  withBrandKitApplied,
  withBrandLogo,
  type PlacedLogo,
} from '@/lib/brand-kit/apply-brand-kit';
import { useOfferedKits, type OfferedKit } from '@/lib/brand-kit/offered-kits';
import { useTabStylePages } from '../tab-style-pages';
import type { BrandDoor } from './brand-door';

const faceOf = (id: string) => FONTS.find((f) => f.id === id);
const faceLabel = (id: string) => faceOf(id)?.label ?? id;

/** The kit's ground, ink, primary and accent, for drawing the card in them. */
function kitInks(kit: BrandKit) {
  const primary = brandColourOf(kit, 'primary')?.hex ?? kit.colours[0]?.hex ?? '#334155';
  return {
    primary,
    accent: brandColourOf(kit, 'accent')?.hex ?? primary,
    light: brandColourOf(kit, 'light')?.hex ?? '#ffffff',
    dark: brandColourOf(kit, 'dark')?.hex ?? '#0f172a',
  };
}

const initials = (label: string) =>
  label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => firstCharacter(w).toUpperCase())
    .join('') || 'B';

// The kit's mark: its logo for a light card, else its first two letters on its primary colour.
function KitMark({ offered }: { offered: OfferedKit }) {
  const logo = brandLogoFor(offered.kit, false);
  const { primary, light } = kitInks(offered.kit);
  return logo ? (
    <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white ring-1 ring-black/10">
      <img src={logo} alt="" className="max-h-9 max-w-9 object-contain" />
    </span>
  ) : (
    <span
      aria-hidden
      className="flex size-11 shrink-0 items-center justify-center rounded-lg text-sm font-bold"
      style={{ backgroundColor: primary, color: light }}
    >
      {initials(offered.label)}
    </span>
  );
}

function Swatches({ kit }: { kit: BrandKit }) {
  if (kit.colours.length === 0) return null;
  return (
    <span
      className="flex h-2.5 w-full max-w-40 overflow-hidden rounded-full ring-1 ring-black/10"
      aria-hidden
    >
      {kit.colours.map((c, i) => (
        <span key={i} className="flex-1" style={{ backgroundColor: c.hex }} />
      ))}
    </span>
  );
}

// The kit chosen among those offered, held while the dialog is open.
function useChosenKit(door: BrandDoor | undefined) {
  const kits = useOfferedKits(door?.teamId ?? null, !!door);
  const [chosen, setChosen] = useState<OfferedKit['owner'] | null>(null);
  const offered = kits.find((k) => k.owner === chosen) ?? kits[0] ?? null;
  return { kits, offered, choose: setChosen };
}

/** Tab Style's Brand card, first on its home. */
export function BrandCard() {
  const door = useTabStylePages().brand;
  const { kits, offered, choose } = useChosenKit(door);
  const [busy, setBusy] = useState(false);
  // The tab this opening's Apply left, so Undo shows only while that apply is the last change.
  const [applied, setApplied] = useState<{ before: unknown; after: unknown } | null>(null);
  if (!door || !offered) return null;
  const { tab } = door;
  const { kit, label } = offered;
  if (applied && applied.after === null && tab !== applied.before)
    setApplied({ ...applied, after: tab });
  const canUndo = !!applied && applied.after === tab;
  const worn = wearsBrandKit(tab, kit);
  const slides = hasTitleSlide(tab);
  const logoFor = () => brandLogoFor(kit, brandLogoSide(tab) === 'dark');
  const offersLogo = slides && !!logoFor();
  const faces = `${faceLabel(kit.fonts.heading)} over ${faceLabel(kit.fonts.body)}`;
  const inks = kitInks(kit);

  const placed = async (): Promise<PlacedLogo | null | undefined> => {
    const logo = slides ? logoFor() : null;
    if (!logo) return null;
    // A logo that couldn't be placed leaves the slide as it was.
    return (await door.placeLogo(logo)) ?? undefined;
  };
  const apply = async () => {
    setBusy(true);
    const logo = await placed();
    setBusy(false);
    setApplied({ before: tab, after: null });
    door.restyle((t) => withBrandKitApplied(t, kit, { logo }), 'BrandKit');
  };
  const setLogo = async (on: boolean) => {
    if (!on) {
      door.restyle((t) => withBrandLogo(t, null), 'BrandLogo');
      return;
    }
    setBusy(true);
    const logo = await placed();
    setBusy(false);
    if (logo) door.restyle((t) => withBrandLogo(t, logo, kit.name), 'BrandLogo');
  };

  return (
    <section
      aria-label="Brand"
      data-brand-card={worn ? 'worn' : 'offered'}
      className="mx-3 flex flex-col gap-3 overflow-hidden rounded-xl p-3 ring-1 ring-black/10 dark:ring-white/15"
      style={{ backgroundColor: inks.light, color: inks.dark }}
    >
      <div className="flex items-center gap-3">
        <KitMark offered={offered} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span
            className="text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: inks.primary }}
          >
            Brand
          </span>
          <span
            className="truncate text-sm font-semibold"
            style={{ fontFamily: faceOf(kit.fonts.heading)?.stack }}
          >
            {worn ? `Wearing ${label}` : <bdi>{label}</bdi>}
          </span>
          <span className="text-xs opacity-80">
            {worn
              ? `Colours, ${faceLabel(kit.fonts.heading)} and ${faceLabel(kit.fonts.body)}${
                  hasBrandLogo(tab) ? ', logo on title slides' : ''
                }.`
              : `${offered.owner === 'team' ? 'Team kit' : 'Your kit'} · ${faces}`}
          </span>
        </div>
      </div>
      {worn ? null : <Swatches kit={kit} />}
      {kits.length > 1 ? (
        <Select
          aria-label="Brand kit"
          size="sm"
          value={offered.owner}
          onChange={(e) => choose(e.target.value as OfferedKit['owner'])}
        >
          {kits.map((k) => (
            <option key={k.owner} value={k.owner}>
              {k.label} ({k.owner === 'team' ? 'team' : 'yours'})
            </option>
          ))}
        </Select>
      ) : null}
      {worn && offersLogo ? (
        <label className="flex items-center justify-between gap-3 text-xs font-medium">
          Logo on Title Slides
          <Switch
            size="sm"
            checked={hasBrandLogo(tab)}
            busy={busy}
            onChange={(on) => void setLogo(on)}
            label="Logo on Title Slides"
          />
        </label>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {worn ? null : (
          <button
            type="button"
            data-brand-apply=""
            aria-busy={busy || undefined}
            onClick={() => void apply()}
            className="w-full cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold shadow-sm transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 sm:w-auto"
            style={{ backgroundColor: inks.primary, color: inks.light, outlineColor: inks.primary }}
          >
            {busy ? 'Applying…' : 'Apply Brand Kit'}
          </button>
        )}
        {canUndo ? (
          <button
            type="button"
            onClick={() => {
              setApplied(null);
              door.undo();
            }}
            // A real button, outlined in the kit's dark ink as drawn, not a bare word under the switch.
            className="cursor-pointer rounded-lg border px-3 py-2 text-sm font-semibold transition hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{
              borderColor: `color-mix(in srgb, ${inks.dark} 25%, transparent)`,
              outlineColor: inks.primary,
            }}
          >
            Undo
          </button>
        ) : null}
      </div>
    </section>
  );
}

/** Tab Style › Text's Brand Fonts card: the kit's faces, set in one press. */
export function BrandFontsCard() {
  const door = useTabStylePages().brand;
  const { offered } = useChosenKit(door);
  if (!door || !offered) return null;
  const { kit, label } = offered;
  const inUse = wearsBrandFonts(door.tab, kit);
  return (
    <button
      type="button"
      data-brand-fonts=""
      aria-pressed={inUse}
      onClick={() => door.restyle((t) => withBrandFonts(t, kit), 'BrandFonts')}
      className={`flex w-full cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition ${
        inUse
          ? 'border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-500/15'
          : 'border-slate-200 bg-white hover:border-brand-300 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-brand-500/60'
      }`}
    >
      <span
        aria-hidden
        className="text-2xl leading-tight text-slate-800 dark:text-slate-100"
        style={{ fontFamily: faceOf(kit.fonts.heading)?.stack }}
      >
        Aa
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[12px] font-semibold text-slate-800 dark:text-slate-100">
          Brand Fonts · <bdi>{label}</bdi>
        </span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {faceLabel(kit.fonts.heading)} headings · {faceLabel(kit.fonts.body)} body
        </span>
      </span>
      {inUse ? (
        <span className="text-[10px] font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-200">
          In Use
        </span>
      ) : null}
    </button>
  );
}
