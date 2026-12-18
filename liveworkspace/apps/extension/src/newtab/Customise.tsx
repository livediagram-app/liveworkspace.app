// Customise (extension.md "New tab"): a panel at the page's right edge that arranges the new tab while the person
// watches it change. The backdrop, what the hero shows, and each widget's place and whether it shows. Every change
// saves as it is made; Escape, Done or its header's close closes it, and focus goes back to Customise. Its header
// ends with the Help and close pill (ui/HelpClose).
import { useEffect, useRef, useState } from 'react';
import { Switch } from '../options/Switch';
import { Button, IconButton } from '../ui/Button';
import { HelpClose } from '../ui/HelpClose';
import { HELP } from '../shared/help';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CheckIcon,
  EyeOffIcon,
  ResetIcon,
} from '../ui/icons';
import { BackdropOf, rampVars } from './Hero';
import {
  BACKDROPS,
  canMove,
  DEFAULT_LAYOUT,
  moveWidget,
  movedWords,
  showWidget,
  switchColumn,
  WIDGET_NAMES,
  type NewTabLayout,
} from './layout';

type Props = {
  layout: NewTabLayout;
  onChange: (next: NewTabLayout) => void;
  onTurnOff: () => void;
  onClose: () => void;
};

const SECTION =
  'text-xs font-semibold tracking-[0.08em] text-slate-500 uppercase dark:text-slate-400';

export function Customise({ layout, onChange, onTurnOff, onClose }: Props) {
  const panel = useRef<HTMLElement>(null);
  const [said, setSaid] = useState('');
  useEffect(() => {
    panel.current?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <aside
      ref={panel}
      role="dialog"
      aria-modal="false"
      aria-labelledby="newtab-customise"
      className="fixed inset-y-0 right-0 z-30 flex w-full max-w-[360px] animate-rise flex-col bg-white shadow-[0_0_0_1px_#e2e8f0,-24px_0_48px_-24px_rgba(15,23,42,0.35)] dark:bg-slate-900 dark:shadow-[0_0_0_1px_#1e293b,-24px_0_48px_-24px_rgba(0,0,0,0.7)]"
    >
      <header className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
        <h2 id="newtab-customise" className="flex-1 text-base font-bold">
          Customise
        </h2>
        <HelpClose help={HELP.newTab} onClose={onClose} side="bottom-end" />
      </header>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        <h3 className={SECTION}>Backdrop</h3>
        <div role="radiogroup" aria-label="Backdrop" className="mt-2.5 grid grid-cols-3 gap-2.5">
          {BACKDROPS.map((b) => {
            const on = layout.backdrop === b.kind;
            return (
              <button
                key={b.kind}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onChange({ ...layout, backdrop: b.kind })}
                className="group text-left"
              >
                <span
                  style={rampVars(b.app, '--color-brand')}
                  className={`relative block h-[58px] overflow-hidden rounded-xl ${on ? 'shadow-[0_0_0_2px_#0f172a] dark:shadow-[0_0_0_2px_#e2e8f0]' : 'shadow-[0_0_0_1px_#e2e8f0] group-hover:shadow-[0_0_0_1px_#94a3b8] dark:shadow-[0_0_0_1px_#334155]'}`}
                >
                  {/* The hero's own drawing at a quarter of its size, so the swatch is the real thing. */}
                  <span className="@container absolute top-0 left-0 block h-[232px] w-[400px] origin-top-left scale-[0.25]">
                    <BackdropOf kind={b.kind} />
                  </span>
                  {on && (
                    <span className="absolute right-1 bottom-1 flex size-4 items-center justify-center rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                      <CheckIcon size={10} />
                    </span>
                  )}
                </span>
                <span className="mt-1 block truncate text-xs font-medium">{b.name}</span>
              </button>
            );
          })}
        </div>

        <h3 className={`${SECTION} mt-6`}>Show</h3>
        <ul className="mt-1.5">
          <Toggle
            id="greeting"
            name="Greeting"
            on={layout.greeting}
            onChange={(greeting) => onChange({ ...layout, greeting })}
          />
          <Toggle
            id="make"
            name="What you can make"
            on={layout.make}
            onChange={(make) => onChange({ ...layout, make })}
          />
        </ul>

        <h3 className={`${SECTION} mt-6`}>Widgets</h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Continue and Pinned stay at the top.
        </p>
        {(['main', 'side'] as const).map((col) => {
          const list = layout.widgets.filter((w) => w.side === (col === 'side'));
          return (
            <div key={col} className="mt-3">
              <h4 className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">
                {col === 'main' ? 'Main column' : 'Side column'}
              </h4>
              {list.length === 0 && (
                <p className="mt-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-2.5 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  Empty: the other column takes the width.
                </p>
              )}
              <ul className="mt-1">
                {list.map((w) => {
                  const name = WIDGET_NAMES[w.id];
                  const move = (next: NewTabLayout) => {
                    onChange(next);
                    setSaid(movedWords(next, w.id));
                  };
                  return (
                    <li
                      key={w.id}
                      className="flex items-center gap-1 border-b border-slate-100 py-1.5 last:border-0 dark:border-slate-800"
                    >
                      <span
                        id={`newtab-widget-${w.id}`}
                        className={`flex-1 truncate text-sm ${w.on ? '' : 'text-slate-500 dark:text-slate-400'}`}
                      >
                        {name}
                      </span>
                      <IconButton
                        label={`Move ${name} Up`}
                        disabled={!canMove(layout, w.id, -1)}
                        className="disabled:opacity-30"
                        onClick={() => move(moveWidget(layout, w.id, -1))}
                      >
                        <ArrowUpIcon />
                      </IconButton>
                      <IconButton
                        label={`Move ${name} Down`}
                        disabled={!canMove(layout, w.id, 1)}
                        className="disabled:opacity-30"
                        onClick={() => move(moveWidget(layout, w.id, 1))}
                      >
                        <ArrowDownIcon />
                      </IconButton>
                      <IconButton
                        label={`Move ${name} to ${w.side ? 'Main' : 'Side'}`}
                        side="bottom-end"
                        onClick={() => move(switchColumn(layout, w.id))}
                      >
                        {w.side ? <ArrowLeftIcon size={14} /> : <ArrowRightIcon />}
                      </IconButton>
                      <span className="ml-1.5">
                        <Switch
                          on={w.on}
                          labelledBy={`newtab-widget-${w.id}`}
                          onChange={(on) => onChange(showWidget(layout, w.id, on))}
                        />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
        <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800">
          <Button tone="quiet" size="sm" icon={<EyeOffIcon size={14} />} onClick={onTurnOff}>
            Turn Off New Tab Page
          </Button>
          <p className="mt-1 px-3 text-xs text-slate-500 dark:text-slate-400">
            Back to the browser’s own; turn it on again in Settings.
          </p>
        </div>
        <p role="status" className="sr-only">
          {said}
        </p>
      </div>

      <footer className="flex items-center gap-2 border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
        <Button
          size="sm"
          icon={<ResetIcon />}
          onClick={() => {
            onChange(DEFAULT_LAYOUT);
            setSaid('The new tab is back to how it started');
          }}
        >
          Reset
        </Button>
        <span className="flex-1" />
        <Button tone="primary" size="sm" onClick={onClose}>
          Done
        </Button>
      </footer>
    </aside>
  );
}

function Toggle({
  id,
  name,
  on,
  onChange,
}: {
  id: string;
  name: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <li className="flex items-center gap-3 py-1.5">
      <span id={`newtab-show-${id}`} className="flex-1 text-sm">
        {name}
      </span>
      <Switch on={on} labelledBy={`newtab-show-${id}`} onChange={onChange} />
    </li>
  );
}
