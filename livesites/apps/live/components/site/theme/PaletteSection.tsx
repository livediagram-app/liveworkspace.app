'use client';
// Palette (docs/specs/030-site/theme-studio.md "Palette"): the six roles as swatches opening the one colour picker, each
// with a lock; From a Photo, proposing a palette from a picture's colours; and the contrast check, with Fix and Fix All.
import { useRef, useState } from 'react';
import {
  lucideCircleCheck,
  lucideImagePlus,
  lucideLock,
  lucideLockOpen,
  lucideTriangleAlert,
} from '@liveworkspace/icons/lucide';
import { Button, HoverCard, lucideGlyph } from '@livesites/ui';
import {
  checkPalette,
  fixContrast,
  fixPalette,
  PALETTE_ROLE_LABELS,
  PALETTE_ROLES,
  paletteFromPixels,
  type PaletteRole,
  type SiteTheme,
} from '@livesites/design/site';
import { track } from '@/lib/telemetry';
import { ColourSwatchButton } from '@/components/colour/ColourSwatchButton';
import { useApplyTheme } from '../useShuffle';
import {
  editColour,
  editTheme,
  pickedHex,
  ratioText,
  smallSize,
  toggleLock,
} from './theme-studio-helpers';

const Lock = lucideGlyph(lucideLock, 14);
const Unlock = lucideGlyph(lucideLockOpen, 14);
const Photo = lucideGlyph(lucideImagePlus, 16);
const Pass = lucideGlyph(lucideCircleCheck, 16);
const Warn = lucideGlyph(lucideTriangleAlert, 14);

/** A picture's pixels, drawn small. */
async function readPixels(file: File): Promise<Uint8ClampedArray | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const { width, height } = smallSize(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, width, height);
    return ctx.getImageData(0, 0, width, height).data;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function PaletteSection({
  theme,
  setTheme,
}: {
  theme: SiteTheme;
  setTheme: (fn: (t: SiteTheme) => SiteTheme) => void;
}) {
  const locks = theme.locks ?? [];
  const apply = useApplyTheme();
  const fileRef = useRef<HTMLInputElement>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoProblem, setPhotoProblem] = useState<string | null>(null);
  const themeOptions = PALETTE_ROLES.map((r) => ({
    id: theme.palette[r],
    colour: theme.palette[r],
    label: PALETTE_ROLE_LABELS[r],
  }));

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoBusy(true);
    setPhotoProblem(null);
    const pixels = await readPixels(file);
    setPhotoBusy(false);
    const palette = pixels ? paletteFromPixels(pixels, theme.palette, locks) : null;
    if (!palette) {
      setPhotoProblem('That picture could not be read. Try another.');
      return;
    }
    apply(editTheme(theme, { palette }), 'Photo palette');
    track('Theme', 'Changed', 'SitePhoto');
  };

  return (
    <div className="space-y-3">
      <ul className="space-y-1" aria-label="Palette Roles">
        {PALETTE_ROLES.map((role) => (
          <RoleRow
            key={role}
            role={role}
            hex={theme.palette[role]}
            locked={locks.includes(role)}
            themeOptions={themeOptions}
            onColour={(hex) => {
              setTheme((t) => editColour(t, role, hex));
              track('Theme', 'Changed', 'SitePalette');
            }}
            onLock={() => setTheme((t) => toggleLock(t, role))}
          />
        ))}
      </ul>
      <div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            void onPhoto(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <HoverCard
          title="From a Photo"
          description="Propose a palette from a picture's colours, locked colours kept"
          block
        >
          <Button
            variant="secondary"
            busy={photoBusy}
            className="min-h-11 w-full cursor-pointer md:min-h-9"
            onClick={() => fileRef.current?.click()}
          >
            <Photo />
            From a Photo
          </Button>
        </HoverCard>
        {photoProblem ? (
          <p role="alert" className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
            {photoProblem}
          </p>
        ) : null}
      </div>
      <ContrastCheck theme={theme} setTheme={setTheme} />
    </div>
  );
}

function RoleRow({
  role,
  hex,
  locked,
  themeOptions,
  onColour,
  onLock,
}: {
  role: PaletteRole;
  hex: string;
  locked: boolean;
  themeOptions: { id: string; colour: string; label: string }[];
  onColour: (hex: string) => void;
  onLock: () => void;
}) {
  const name = PALETTE_ROLE_LABELS[role];
  return (
    <li className="flex items-center gap-2.5">
      <ColourSwatchButton
        label={`${name} Colour`}
        swatch={hex}
        value={hex}
        theme={themeOptions}
        onPick={(id: string) => {
          const next = pickedHex(id);
          if (next && next !== hex.toLowerCase()) onColour(next);
        }}
        className="h-11 w-11 rounded-md border border-slate-200 md:h-8 md:w-8 dark:border-slate-700 [&>*]:h-full [&>*]:w-full"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-slate-800 dark:text-slate-100">{name}</span>
        <span className="block font-mono text-[11px] uppercase text-slate-500 dark:text-slate-400">
          {hex}
        </span>
      </span>
      <HoverCard
        title={locked ? `Unlock ${name}` : `Lock ${name}`}
        description={
          locked
            ? 'Let Shuffle, Remix and presets change this colour'
            : 'Keep this colour through Shuffle, Remix and presets'
        }
      >
        <button
          type="button"
          aria-pressed={locked}
          aria-label={`Lock ${name}`}
          onClick={onLock}
          className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-md md:h-8 md:w-8 ${
            locked
              ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
          }`}
        >
          {locked ? <Lock /> : <Unlock />}
        </button>
      </HoverCard>
    </li>
  );
}

function ContrastCheck({
  theme,
  setTheme,
}: {
  theme: SiteTheme;
  setTheme: (fn: (t: SiteTheme) => SiteTheme) => void;
}) {
  const locks = theme.locks ?? [];
  const failing = checkPalette(theme.palette).filter((r) => !r.pass);
  if (!failing.length) {
    return (
      <p
        role="status"
        className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400"
      >
        <Pass />
        All Text Passes Contrast
      </p>
    );
  }
  const fixAll = fixPalette(theme.palette, locks);
  return (
    <div role="status" className="space-y-1.5">
      {failing.map((r) => {
        const fixed = fixContrast(theme.palette, r, locks);
        const can = fixed !== theme.palette;
        return (
          <div key={`${r.fg}-${r.bg}`} className="flex items-center gap-2 text-xs">
            <span className="shrink-0 text-amber-600 dark:text-amber-400">
              <Warn />
            </span>
            <span className="min-w-0 flex-1 text-slate-700 dark:text-slate-200">
              {r.label}{' '}
              <span className="tabular-nums text-slate-500 dark:text-slate-400">
                {ratioText(r.ratio)}, needs {r.min}:1
              </span>
            </span>
            <Button
              variant="ghost"
              size="xs"
              disabled={!can}
              className="min-h-11 cursor-pointer md:min-h-7"
              aria-label={`Fix ${r.label}`}
              onClick={() => {
                setTheme((t) =>
                  editTheme(t, { palette: fixContrast(t.palette, r, t.locks ?? []) }),
                );
                track('Theme', 'Changed', 'SitePalette');
              }}
            >
              Fix
            </Button>
          </div>
        );
      })}
      {failing.length > 1 ? (
        <Button
          variant="secondary"
          size="xs"
          disabled={fixAll === theme.palette}
          className="min-h-11 cursor-pointer md:min-h-7"
          onClick={() => {
            setTheme((t) => editTheme(t, { palette: fixPalette(t.palette, t.locks ?? []) }));
            track('Theme', 'Changed', 'SitePalette');
          }}
        >
          Fix All
        </Button>
      ) : null}
    </div>
  );
}
