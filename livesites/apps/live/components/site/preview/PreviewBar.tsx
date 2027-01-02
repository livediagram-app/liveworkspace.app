'use client';

// The Preview's bar (docs/specs/004-interface-design/site-editor.md "Preview"): a thin pill at the bottom centre over
// the page, saying Preview, with the device switch and Full Window, Forms are off while the page has a form, and Back to Editor. Hide
// tucks it to a small Preview chip in the bottom left corner, which brings it back.
import { useState } from 'react';
import { lucideGlyph, Tooltip } from '@livesites/ui';
import {
  lucideArrowLeft,
  lucideChevronDown,
  lucideEye,
  lucideMaximize2,
  lucideMonitor,
  lucideSmartphone,
  lucideTablet,
} from '@liveworkspace/icons/lucide';
import type { Breakpoint } from '@livesites/design/site';

const EyeIcon = lucideGlyph(lucideEye, 14);
const BackIcon = lucideGlyph(lucideArrowLeft, 14);
const HideIcon = lucideGlyph(lucideChevronDown, 14);
const FullIcon = lucideGlyph(lucideMaximize2, 14);
const DEVICE_ICONS: Record<Breakpoint, ReturnType<typeof lucideGlyph>> = {
  desktop: lucideGlyph(lucideMonitor, 14),
  tablet: lucideGlyph(lucideTablet, 14),
  phone: lucideGlyph(lucideSmartphone, 14),
};
const DEVICES: readonly { id: Breakpoint; label: string }[] = [
  { id: 'desktop', label: 'Desktop' },
  { id: 'tablet', label: 'Tablet' },
  { id: 'phone', label: 'Phone' },
];

const PILL =
  'pointer-events-auto flex items-center rounded-full bg-slate-900/90 text-xs font-medium text-white shadow-lg ring-1 ring-white/10 backdrop-blur';
const BTN =
  'flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-full text-slate-200 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white';

type Props = {
  /** The device whose layout the page is drawn at. */
  device: Breakpoint;
  /** The device each of the three shows, for its card ("Phone, iPhone SE"). */
  deviceName: (device: Breakpoint) => string;
  /** Whether the window can show a device's layout: one it cannot is shown but not offered. */
  offers: (device: Breakpoint) => boolean;
  onDevice: (device: Breakpoint) => void;
  /** Full Window is on: the page alone, as wide as the window. */
  full: boolean;
  /** Null on a phone, whose window the page always fills. */
  onFull: (() => void) | null;
  hasForms: boolean;
  onBack: () => void;
};

export function PreviewBar({
  device,
  deviceName,
  offers,
  onDevice,
  full,
  onFull,
  hasForms,
  onBack,
}: Props) {
  const [hidden, setHidden] = useState(false);
  if (hidden)
    return (
      <div className="pointer-events-none fixed bottom-3 left-3 z-10">
        <button
          type="button"
          data-preview-chip=""
          aria-label="Show the Preview Bar"
          onClick={() => setHidden(false)}
          className={`${PILL} ${BTN} h-8 px-3 text-white`}
        >
          <EyeIcon />
          <span className="text-optical-centre">Preview</span>
        </button>
      </div>
    );
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-10 flex justify-center px-3">
      <div role="group" aria-label="Preview" data-preview-bar="" className={`${PILL} gap-1 p-0.5`}>
        <span className="flex h-7 items-center gap-1.5 pr-1.5 pl-2.5">
          <EyeIcon />
          <span className="text-optical-centre">Preview</span>
        </span>
        <span aria-hidden className="h-4 w-px bg-white/20" />
        <div role="group" aria-label="Device" className="flex items-center gap-0.5 px-0.5">
          {DEVICES.map(({ id, label }) => {
            const Icon = DEVICE_ICONS[id];
            const on = !full && device === id;
            const offered = on || offers(id);
            const name = deviceName(id);
            const card = name === label ? label : `${label}, ${name}`;
            return (
              <Tooltip key={id} label={offered ? card : `${label}, Wider Than This Window`}>
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={label}
                  disabled={!offered}
                  onClick={() => onDevice(id)}
                  className={`${BTN} w-7 ${on ? 'bg-white/15 text-white' : ''} disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent`}
                >
                  <Icon />
                </button>
              </Tooltip>
            );
          })}
          {onFull ? (
            <Tooltip label="Full Window">
              <button
                type="button"
                aria-pressed={full}
                aria-label="Full Window"
                onClick={onFull}
                className={`${BTN} w-7 ${full ? 'bg-white/15 text-white' : ''}`}
              >
                <FullIcon />
              </button>
            </Tooltip>
          ) : null}
        </div>
        {hasForms ? (
          <>
            <span aria-hidden className="h-4 w-px bg-white/20" />
            <span data-preview-forms-off="" className="text-optical-centre px-2 text-slate-300">
              Forms are off
            </span>
          </>
        ) : null}
        <span aria-hidden className="h-4 w-px bg-white/20" />
        <button type="button" onClick={onBack} className={`${BTN} px-2.5`}>
          <BackIcon />
          <span className="text-optical-centre">Back to Editor</span>
        </button>
        <Tooltip label="Hide the Preview Bar">
          <button
            type="button"
            aria-label="Hide the Preview Bar"
            onClick={() => setHidden(true)}
            className={`${BTN} w-7`}
          >
            <HideIcon />
          </button>
        </Tooltip>
      </div>
    </div>
  );
}
