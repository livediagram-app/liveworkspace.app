'use client';
// A Design background's design (site-editor.md "Right panel", Background; Thomas, 2026-12-29: "You only added two
// designs? Why not all the other amazing ones from livedocuments?"): a preview tile of the one in use, its name and
// family inside it, that opens a gallery of small live previews, one family at a time, picked by their pictures. Every
// preview is the published page's own picture (site-designs.ts) in the site's colours, light or dark as the frames
// are. Hovering rings a tile quietly; reduced motion keeps every tile still.
import { useMemo, useState } from 'react';
import { PopoverOrSheet } from '@liveworkspace/workbench/components/primitives/PopoverOrSheet';
import { ChevronIcon } from '@liveworkspace/workbench/components/primitives/ChevronIcon';
import {
  darkPalette,
  designPaletteOf,
  siteDesignDataUrl,
  SITE_DESIGN_FAMILIES,
  SITE_DESIGN_META,
  type SiteDesign,
  type SiteDesignFill,
  type SiteTheme,
} from '@livesites/design/site';
import { useSiteEditor } from '../site-editor-store';
import { framesDark } from '../site-render-cache';

/** A preview's drawing size: a wide section's shape, small enough to draw a family at once. */
const PREVIEW = { width: 480, height: 270 };
/** The tile's drawing: a wide section's shape, as the tile shows it. */
const TILE = { width: 640, height: 280 };

/** The gallery's widest, and its narrowest, so its family rail and two columns of designs still fit. */
export const DESIGN_POPOVER_MAX = 312;
const DESIGN_POPOVER_MIN = 200;

/** The Design gallery's width for a tile `tile` wide: the tile's own, within the gallery's bounds. */
export function designPopoverWidth(tile: number): number {
  return Math.round(Math.min(DESIGN_POPOVER_MAX, Math.max(DESIGN_POPOVER_MIN, tile)));
}

/** The palette previews draw in: the frames' scheme. */
export function usePreviewPalette(theme: SiteTheme): {
  palette: ReturnType<typeof designPaletteOf>;
  paper: string;
} {
  const scheme = useSiteEditor((s) => s.scheme);
  const dark = framesDark(theme, scheme);
  return useMemo(
    () => ({
      palette: designPaletteOf(dark ? darkPalette(theme) : theme.palette),
      paper: dark ? darkPalette(theme).background : theme.palette.background,
    }),
    [theme, dark],
  );
}

/** A design's preview picture, as an image address. */
export function previewUrl(
  fill: SiteDesignFill,
  palette: ReturnType<typeof designPaletteOf>,
  size: { width: number; height: number } = PREVIEW,
): string {
  return siteDesignDataUrl(fill, palette, size);
}

export function DesignPicker({
  theme,
  value,
  onChange,
}: {
  theme: SiteTheme;
  value: SiteDesignFill;
  onChange: (design: SiteDesign) => void;
}) {
  const [open, setOpen] = useState(false);
  // The tile the gallery hangs from, held as state so the popover reads it during render.
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  // The gallery is the tile's own width (site-editor.md), taken as it opens, so it never stands past the panel's edge.
  const [width, setWidth] = useState(DESIGN_POPOVER_MAX);
  const { palette, paper } = usePreviewPalette(theme);
  const meta = SITE_DESIGN_META.find((d) => d.id === value.design) ?? SITE_DESIGN_META[0]!;
  const family = SITE_DESIGN_FAMILIES.find((f) => f.id === meta.family);
  const src = useMemo(() => previewUrl(value, palette, TILE), [value, palette]);
  const choose = (next: SiteDesign) => {
    setOpen(false);
    anchor?.focus();
    if (next !== value.design) onChange(next);
  };
  return (
    <>
      <button
        ref={setAnchor}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Design: ${meta.label}`}
        onClick={() => {
          if (!open && anchor) setWidth(designPopoverWidth(anchor.getBoundingClientRect().width));
          setOpen((o) => !o);
        }}
        data-design-tile={meta.id}
        className="group block w-full cursor-pointer overflow-hidden rounded-lg bg-white text-left outline-none ring-1 ring-slate-900/10 transition-shadow duration-micro hover:ring-slate-900/25 focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none dark:bg-slate-950 dark:ring-white/10 dark:hover:ring-white/25"
      >
        {/* The whole drawing, at a section's shape, so a design at an edge (Bauhaus, Waves) shows too. */}
        <span className="relative block aspect-[16/7] w-full" style={{ background: paper }}>
          <img alt="" src={src} className="absolute inset-0 size-full object-cover" />
        </span>
        {/* Its name and family inside the control, under the picture. */}
        <span className="flex h-8 items-center gap-1.5 border-t border-slate-900/5 px-2.5 text-slate-900 dark:border-white/10 dark:text-slate-100">
          <span className="min-w-0 flex-1 truncate text-xs font-semibold">{meta.label}</span>
          <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
            {family?.label}
          </span>
          <span className="shrink-0 text-slate-400">
            <ChevronIcon open={open} />
          </span>
        </span>
      </button>
      {open && anchor ? (
        <PopoverOrSheet
          anchor={anchor}
          name="Design"
          width={width}
          align="start"
          onClose={() => setOpen(false)}
        >
          {() => (
            <DesignGallery
              value={value.design}
              start={meta.family}
              palette={palette}
              paper={paper}
              onChoose={choose}
            />
          )}
        </PopoverOrSheet>
      ) : null}
    </>
  );
}

function DesignGallery({
  value,
  start,
  palette,
  paper,
  onChoose,
}: {
  value: SiteDesign;
  start: string;
  palette: ReturnType<typeof designPaletteOf>;
  paper: string;
  onChoose: (d: SiteDesign) => void;
}) {
  const [family, setFamily] = useState(start);
  const designs = SITE_DESIGN_META.filter((d) => d.family === family);
  const onFamilyKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const at = SITE_DESIGN_FAMILIES.findIndex((f) => f.id === family);
    const next =
      SITE_DESIGN_FAMILIES[
        (at + step + SITE_DESIGN_FAMILIES.length) % SITE_DESIGN_FAMILIES.length
      ]!;
    setFamily(next.id);
    e.currentTarget.querySelector<HTMLElement>(`[data-family="${next.id}"]`)?.focus();
  };
  return (
    <div className="p-2">
      <div
        role="tablist"
        aria-label="Design Family"
        onKeyDown={onFamilyKey}
        className="mb-2 flex flex-wrap gap-1"
      >
        {SITE_DESIGN_FAMILIES.map((f) => {
          const on = f.id === family;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={on}
              tabIndex={on ? 0 : -1}
              data-family={f.id}
              onClick={() => setFamily(f.id)}
              className={`h-7 cursor-pointer rounded-full px-2.5 text-xs font-medium outline-none transition-colors duration-micro focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none ${
                on
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <span className="text-optical-line">{f.label}</span>
            </button>
          );
        })}
      </div>
      <div
        role="radiogroup"
        aria-label="Design"
        key={family}
        className="grid animate-fade-in grid-cols-3 gap-x-2 gap-y-2.5 motion-reduce:animate-none"
      >
        {designs.map((d) => {
          const on = d.id === value;
          return (
            <button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={on}
              data-design={d.id}
              onClick={() => onChoose(d.id)}
              className="group flex cursor-pointer flex-col gap-1 rounded-md text-left outline-none"
            >
              <span
                className={`relative block aspect-[16/10] w-full overflow-hidden rounded-md transition-shadow duration-micro motion-reduce:transition-none group-focus-visible:ring-2 group-focus-visible:ring-brand-500 ${
                  on
                    ? 'ring-2 ring-brand-500 dark:ring-brand-400'
                    : 'ring-1 ring-slate-900/10 group-hover:ring-slate-900/30 dark:ring-white/10 dark:group-hover:ring-white/30'
                }`}
                style={{ background: paper }}
              >
                <PreviewImage design={d.id} palette={palette} />
              </span>
              <span
                className={`truncate px-0.5 text-[11px] leading-tight ${
                  on
                    ? 'font-semibold text-brand-700 dark:text-brand-200'
                    : 'font-medium text-slate-600 dark:text-slate-300'
                }`}
              >
                {d.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PreviewImage({
  design,
  palette,
}: {
  design: SiteDesign;
  palette: ReturnType<typeof designPaletteOf>;
}) {
  const src = useMemo(() => previewUrl({ kind: 'design', design }, palette), [design, palette]);
  return <img alt="" src={src} className="absolute inset-0 size-full object-cover" />;
}
