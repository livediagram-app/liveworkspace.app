'use client';
// The device selector, at the far left of the site toolbar (docs/specs/004-interface-design/device-preview.md): the
// palette's dropdown (the selection mode's control), its trigger the device's glyph and name (no size), its menu the
// three breakpoints as tiles over the devices of the one shown at the orientation shown, then Custom; its foot Portrait
// and Landscape, or Custom's Width and Height. Keys 1, 2 and 3 work from anywhere on the canvas (useSiteKeys).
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
import { HoverCard, lucideGlyph } from '@livesites/ui';
import { BREAKPOINTS } from '@livesites/design/site';
import { siteEditorState, useSiteEditor } from './site-editor-store';
import {
  CUSTOM_DEVICE,
  CUSTOM_LIMITS,
  clampCustom,
  defaultFrameFor,
  deviceById,
  devicesIn,
  frameBreakpoint,
  frameDeviceLabel,
  frameSize,
  type DeviceKind,
} from './devices';
import { FRAME_KEY, FRAME_LABEL, setFrame, switchFrame } from './site-frame';

const GLYPHS: Record<DeviceKind | 'custom', ReturnType<typeof lucideGlyph>> = {
  monitor: lucideGlyph(lucideMonitor, 16),
  laptop: lucideGlyph(lucideLaptop, 16),
  tablet: lucideGlyph(lucideTablet, 16),
  phone: lucideGlyph(lucideSmartphone, 16),
  foldable: lucideGlyph(lucideColumns2, 16),
  custom: lucideGlyph(lucideRuler, 16),
};

export function DeviceSelector({ compact }: { compact: boolean }) {
  const frame = useSiteEditor((s) => s.frame);
  const [open, setOpen] = useState(false);
  const shown = frameSize(frame);
  const bp = frameBreakpoint(frame);
  const custom = frame.device === CUSTOM_DEVICE;
  const device = deviceById(frame.device);
  // Only the devices of the breakpoint shown (Thomas, 2026-12-28: "no gigantic lists"): the three breakpoints are the
  // tiles over them, and a press on one moves to its devices.
  const options: PaletteDropdownOption[] = [
    ...devicesIn(bp, frame.landscape).map((d) => {
      const G = GLYPHS[d.kind];
      return { id: d.id, label: d.label, icon: <G />, group: 0 };
    }),
    {
      id: CUSTOM_DEVICE,
      label: 'Custom',
      icon: <GLYPHS.custom />,
      group: 1,
    },
  ];
  const name = frameDeviceLabel(frame);
  return (
    <div data-site-device-selector="" className="flex shrink-0">
      <PaletteDropdown
        ariaLabel={`Device: ${name}, ${shown.width} by ${shown.height}${name === FRAME_LABEL[bp] ? '' : `, ${FRAME_LABEL[bp]}`}`}
        // Names alone, no sizes (Thomas, 2026-12-20: "IE iPhone SE, not iPhone SE 375"); the accessible name keeps
        // the size for a screen reader, and Custom's fields are the one place a size is shown.
        hoverCardTitle={name === FRAME_LABEL[bp] ? name : `${name} · ${FRAME_LABEL[bp]}`}
        hoverCardDescription={`${name === FRAME_LABEL[bp] ? name : `${name} (${FRAME_LABEL[bp]})`}: the page's width decides which breakpoint you edit. Shortcuts: 1, 2 and 3.`}
        variant="toolbar"
        iconOnly={compact}
        autoHeight
        comfortable
        menuWidth={DEVICE_MENU_WIDTH}
        value={frame.device}
        options={options}
        open={open}
        onOpenChange={setOpen}
        groupLabels={{ 0: `${FRAME_LABEL[bp]} Devices`, 1: 'Your Own Size' }}
        header={<BreakpointTiles shown={custom ? null : bp} />}
        triggerLabel={
          <span data-device-name="" className="min-w-0 truncate">
            {name}
          </span>
        }
        onChange={(id) => setFrame({ ...siteEditorState().frame, device: id })}
        footer={custom ? <CustomSize /> : <Orientation turns={device?.turns ?? false} />}
      />
    </div>
  );
}

// Wide enough for the three breakpoint tiles to read as tiles, and a device's whole name.
const DEVICE_MENU_WIDTH = 320;

const BP_GLYPH: Record<(typeof BREAKPOINTS)[number], ReturnType<typeof lucideGlyph>> = {
  desktop: GLYPHS.monitor,
  tablet: GLYPHS.tablet,
  phone: GLYPHS.phone,
};

/** Desktop, Tablet and Phone as tiles, glyph over name with its key: a press shows the breakpoint's default device,
 *  and the list under them its other devices. */
function BreakpointTiles({ shown }: { shown: (typeof BREAKPOINTS)[number] | null }) {
  return (
    <div role="group" aria-label="Breakpoint" className="grid grid-cols-3 gap-1">
      {BREAKPOINTS.map((b) => {
        const G = BP_GLYPH[b];
        const on = shown === b;
        return (
          <button
            key={b}
            type="button"
            aria-pressed={on}
            onClick={() => {
              // From Custom, a press leaves it for the breakpoint's default device, even one Custom's width falls in.
              if (shown === null) setFrame(defaultFrameFor(b, siteEditorState().frame));
              else switchFrame(b);
            }}
            className={`relative flex cursor-pointer flex-col items-center gap-1.5 rounded-lg px-1 py-3 text-[13px] font-medium outline-none transition-colors duration-micro focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none ${
              on
                ? 'bg-brand-50 text-brand-800 ring-1 ring-brand-300 dark:bg-brand-400/10 dark:text-brand-100 dark:ring-brand-400/40'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
            }`}
          >
            <G />
            {FRAME_LABEL[b]}
            <kbd className="absolute right-1 top-1 font-sans text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
              {FRAME_KEY[b]}
            </kbd>
          </button>
        );
      })}
    </div>
  );
}

const SEGMENT =
  'touch-target-y flex h-7 min-w-0 flex-1 basis-0 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-medium outline-none transition-[background-color,color,box-shadow] duration-micro focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none';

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
