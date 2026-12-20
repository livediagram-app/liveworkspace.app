'use client';
// The device selector, at the far left of the site toolbar (docs/specs/004-interface-design/device-preview.md): the
// palette's dropdown (the selection mode's control), its trigger the device's glyph, name and width, its menu every
// device in bands named for the breakpoint each falls in at the orientation shown, then Custom; its foot Portrait and
// Landscape, or Custom's Width and Height. Keys 1, 2 and 3 work from anywhere on the canvas (useSiteKeys).
import { isComposingKey } from '@liveworkspace/ui';
import { useState } from 'react';
import {
  lucideColumns2,
  lucideLaptop,
  lucideMonitor,
  lucideRuler,
  lucideSmartphone,
  lucideTablet,
} from '@liveworkspace/icons/lucide';
import {
  PaletteDropdown,
  type PaletteDropdownOption,
} from '@liveworkspace/workbench/components/palette/PaletteDropdown';
import { HoverCard, lucideGlyph } from '@livesite/ui';
import { BREAKPOINTS, type Breakpoint } from '@livesite/design/site';
import { siteEditorState, useSiteEditor } from './site-editor-store';
import {
  CUSTOM_DEVICE,
  CUSTOM_LIMITS,
  DEFAULT_DEVICE,
  clampCustom,
  deviceById,
  deviceSize,
  devicesIn,
  frameBreakpoint,
  frameDeviceLabel,
  frameSize,
  type DeviceKind,
} from './devices';
import { FRAME_KEY, FRAME_LABEL, setFrame } from './site-frame';

const GLYPHS: Record<DeviceKind | 'custom', ReturnType<typeof lucideGlyph>> = {
  monitor: lucideGlyph(lucideMonitor, 16),
  laptop: lucideGlyph(lucideLaptop, 16),
  tablet: lucideGlyph(lucideTablet, 16),
  phone: lucideGlyph(lucideSmartphone, 16),
  foldable: lucideGlyph(lucideColumns2, 16),
  custom: lucideGlyph(lucideRuler, 16),
};

/** The widths each band covers, as its title's quiet line says them. */
const BAND_WORDS: Record<Breakpoint, string> = {
  desktop: '1024 and wider',
  tablet: '640 to 1023',
  phone: 'Under 640',
};

const size = (w: number, h: number) => `${w} × ${h}`;

export function DeviceSelector({ compact }: { compact: boolean }) {
  const frame = useSiteEditor((s) => s.frame);
  const [open, setOpen] = useState(false);
  const shown = frameSize(frame);
  const bp = frameBreakpoint(frame);
  const custom = frame.device === CUSTOM_DEVICE;
  const device = deviceById(frame.device);
  const options: PaletteDropdownOption[] = [
    ...BREAKPOINTS.flatMap((band, group) =>
      devicesIn(band, frame.landscape).map((d) => {
        const at = deviceSize(d, frame.landscape);
        const G = GLYPHS[d.kind];
        const key = BREAKPOINTS.find((b) => DEFAULT_DEVICE[b] === d.id);
        return {
          id: d.id,
          label: d.label,
          icon: <G />,
          detail: size(at.width, at.height),
          shortcut: key && !frame.landscape ? FRAME_KEY[key] : undefined,
          group,
        };
      }),
    ),
    {
      id: CUSTOM_DEVICE,
      label: 'Custom',
      icon: <GLYPHS.custom />,
      detail: size(frame.custom.width, frame.custom.height),
      group: BREAKPOINTS.length,
    },
  ];
  const name = frameDeviceLabel(frame);
  return (
    <div data-site-device-selector="" className="flex shrink-0">
      <PaletteDropdown
        ariaLabel={`Device: ${name}, ${shown.width} by ${shown.height}, ${FRAME_LABEL[bp]}`}
        hoverCardTitle={
          name === FRAME_LABEL[bp]
            ? `${name} ${shown.width}`
            : `${name} · ${FRAME_LABEL[bp]} ${shown.width}`
        }
        hoverCardDescription="The device the page is shown on. Its width decides which breakpoint you edit. Shortcuts: 1, 2 and 3."
        variant="toolbar"
        iconOnly={compact}
        autoHeight
        comfortable
        menuClassName="w-[19rem]"
        value={frame.device}
        options={options}
        open={open}
        onOpenChange={setOpen}
        groupLabels={{
          0: FRAME_LABEL.desktop,
          1: FRAME_LABEL.tablet,
          2: FRAME_LABEL.phone,
          3: 'Your Own Size',
        }}
        groupDetails={{ 0: BAND_WORDS.desktop, 1: BAND_WORDS.tablet, 2: BAND_WORDS.phone }}
        triggerLabel={
          <span data-device-name="" className="flex min-w-0 items-baseline gap-1.5">
            <span className="truncate">{name}</span>
            <span className="text-[11.5px] font-medium tabular-nums opacity-70">{shown.width}</span>
          </span>
        }
        onChange={(id) => setFrame({ ...siteEditorState().frame, device: id })}
        footer={custom ? <CustomSize /> : <Orientation turns={device?.turns ?? false} />}
      />
    </div>
  );
}

const SEGMENT =
  'touch-target-y flex h-7 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-medium outline-none transition-[background-color,color,box-shadow] duration-micro focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none';

/** Portrait and Landscape: a segmented pair; a device that does not turn has it disabled, with its reason. */
function Orientation({ turns }: { turns: boolean }) {
  const landscape = useSiteEditor((s) => s.frame.landscape);
  const Phone = GLYPHS.phone;
  const pair = (
    <div
      role="radiogroup"
      aria-label="Orientation"
      className="flex w-full gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
    >
      {(['Portrait', 'Landscape'] as const).map((label) => {
        const on = turns ? (label === 'Landscape') === landscape : label === 'Portrait';
        return (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={!turns}
            onClick={() =>
              setFrame({ ...siteEditorState().frame, landscape: label === 'Landscape' })
            }
            className={`${SEGMENT} ${
              on
                ? 'bg-white text-slate-900 shadow-sm shadow-slate-900/10 dark:bg-slate-600 dark:text-white'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <span aria-hidden className={`flex ${label === 'Landscape' ? 'rotate-90' : ''}`}>
              <Phone />
            </span>
            {label}
          </button>
        );
      })}
    </div>
  );
  return turns ? (
    pair
  ) : (
    <HoverCard title="Orientation" description="A desktop screen has one orientation." block>
      {pair}
    </HoverCard>
  );
}

const FIELD =
  'h-7 w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 text-xs tabular-nums text-slate-800 outline-none transition-colors focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';

/** Custom's Width and Height, applied as typed within CUSTOM_LIMITS. */
function CustomSize() {
  const custom = useSiteEditor((s) => s.frame.custom);
  const [draft, setDraft] = useState({
    width: String(custom.width),
    height: String(custom.height),
  });
  // The size changed elsewhere (another tab, an undo of the frame): the fields follow it, during render.
  const [seen, setSeen] = useState(custom);
  if (seen.width !== custom.width || seen.height !== custom.height) {
    setSeen(custom);
    setDraft({ width: String(custom.width), height: String(custom.height) });
  }
  const apply = (next: { width: string; height: string }) => {
    setDraft(next);
    const w = Number(next.width);
    const h = Number(next.height);
    // A value mid-typing ("1", "12") waits until it is a size: applied once in bounds, else on leaving the field.
    if (
      w >= CUSTOM_LIMITS.minWidth &&
      w <= CUSTOM_LIMITS.maxWidth &&
      h >= CUSTOM_LIMITS.minHeight &&
      h <= CUSTOM_LIMITS.maxHeight
    )
      setFrame({ ...siteEditorState().frame, custom: { width: w, height: h } });
  };
  const settle = () => {
    const c = clampCustom({ width: Number(draft.width), height: Number(draft.height) });
    setDraft({ width: String(c.width), height: String(c.height) });
    setFrame({ ...siteEditorState().frame, custom: c });
  };
  const field = (key: 'width' | 'height', label: string, max: number, min: number) => (
    <label className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="px-0.5 text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
        {label}
      </span>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={draft[key]}
        aria-label={`${label} in CSS Pixels`}
        className={FIELD}
        onChange={(e) => apply({ ...draft, [key]: e.currentTarget.value })}
        onBlur={settle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !isComposingKey(e)) settle();
        }}
      />
    </label>
  );
  return (
    <div className="flex items-end gap-2 px-1 pb-1">
      {field('width', 'Width', CUSTOM_LIMITS.maxWidth, CUSTOM_LIMITS.minWidth)}
      <span aria-hidden className="pb-1.5 text-xs text-slate-500 dark:text-slate-400">
        ×
      </span>
      {field('height', 'Height', CUSTOM_LIMITS.maxHeight, CUSTOM_LIMITS.minHeight)}
    </div>
  );
}
