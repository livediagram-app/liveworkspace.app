'use client';

// Set It Up, the wizard's second step (liveworkspace/docs/specs/010-site/site.md "Start a Project", "Set It Up"):
// the picked kit with its picture, the project's name and the role its connections give (the shared role switch,
// Editor first) with its line, the kit's pieces, then Create, the step's primary action, with what it makes beside
// it. Signed out, Create is Sign In to Create; until the session is known it waits. Every piece off, Create waits
// with the reason beside it.
import { useId } from 'react';
import { KIT_NAME_MAX, type Kit, type Level } from '@liveworkspace/index-client';
import { ACCOUNT_BUTTON as BUTTON } from '@liveworkspace/settings-ui';
import { PANEL_INK, RoleSwitch } from '@liveworkspace/ui';
import { KitFileArt } from './KitFileArt';
import { KitPieces } from './KitPieces';
import {
  createLabels,
  fallbackLines,
  LEVEL_TITLES,
  LEVELS,
  makesLine,
  NO_PIECES,
  roleLine,
} from './kit-words';

// The step's card surface, shared with the run's card that takes its place.
export const DOCK =
  'rounded-2xl border border-slate-200 bg-white shadow-[0_18px_40px_-24px_rgba(2,6,23,0.45)] dark:border-slate-700 dark:bg-slate-900';

const ROLE_OPTIONS = LEVELS.map((value) => ({ value, label: LEVEL_TITLES[value] }));

export function KitSetup({
  kit,
  off,
  onOff,
  name,
  onName,
  level,
  onLevel,
  signedIn,
  signInHref,
  error,
  onCreate,
}: {
  // The kit as the page offers it, every piece.
  kit: Kit;
  off: ReadonlySet<string>;
  onOff: (off: Set<string>) => void;
  name: string;
  onName: (name: string) => void;
  level: Level;
  onLevel: (level: Level) => void;
  signedIn: 'checking' | 'out' | 'in';
  signInHref: string;
  error: string | null;
  onCreate: () => void;
}) {
  const nameId = useId();
  const lineId = useId();
  const errorId = useId();
  const reasonId = useId();
  // What Create makes: the pieces left on.
  const chosen: Kit = { ...kit, parts: kit.parts.filter((p) => !off.has(p.slot)) };
  const none = chosen.parts.length === 0;
  const labels = createLabels(chosen);
  const fallbacks = fallbackLines(chosen, level);
  return (
    <form
      aria-label="Set up your project"
      className={`${DOCK} flex flex-col ${PANEL_INK}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (signedIn === 'in' && !none) onCreate();
      }}
    >
      <div className="grid gap-5 border-b border-slate-200 p-4 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] sm:items-center sm:p-6 dark:border-slate-700">
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
          <KitFileArt kit={kit} />
        </div>
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-400">
            {kit.category}
          </p>
          <p className="text-xl font-semibold text-slate-900 dark:text-white">{kit.title}</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">{kit.summary}</p>
        </div>
      </div>
      <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start lg:gap-x-6">
        <label
          htmlFor={nameId}
          className="flex min-h-14 cursor-text flex-col justify-center rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 transition-shadow duration-micro focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-600/30 dark:border-slate-700 dark:bg-slate-950 dark:focus-within:border-brand-400 dark:focus-within:ring-brand-400/30"
        >
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Project Name
          </span>
          <input
            id={nameId}
            value={name}
            maxLength={KIT_NAME_MAX}
            placeholder={kit.title}
            autoComplete="off"
            onChange={(e) => onName(e.target.value)}
            className="w-full bg-transparent text-base text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-white dark:placeholder:text-slate-400"
          />
        </label>
        <div className="flex flex-col justify-center">
          <RoleSwitch
            value={level}
            options={ROLE_OPTIONS}
            onChange={onLevel}
            label="Role the connections give"
            describedBy={lineId}
            size="large"
          />
        </div>
        {/* Under the switch it speaks for, wrapping to the switch's width rather than widening its column. */}
        <div
          id={lineId}
          className="-mt-3 text-xs text-slate-600 lg:col-start-2 lg:w-0 lg:min-w-full dark:text-slate-400"
        >
          <p>{roleLine(level)}</p>
          {fallbacks.map((line) => (
            <p key={line} className="mt-1">
              {line}
            </p>
          ))}
        </div>
      </div>
      <div className="px-4 pb-4 sm:px-6 sm:pb-6">
        <KitPieces kit={kit} off={off} onOff={onOff} />
      </div>
      <div className="flex flex-col-reverse gap-3 border-t border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-end sm:p-6 dark:border-slate-700">
        <p
          id={reasonId}
          className={`text-sm sm:mr-auto ${none ? 'font-medium text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}
        >
          {none ? NO_PIECES : makesLine(chosen)}
        </p>
        <div className="flex flex-col gap-2">
          {signedIn === 'out' ? (
            <a
              href={signInHref}
              className={`${BUTTON.primary} relative touch-target-y min-h-11 px-6 py-2.5 text-center`}
            >
              Sign In to Create
            </a>
          ) : (
            <button
              type="submit"
              disabled={signedIn === 'checking' || none}
              aria-describedby={
                [none ? reasonId : '', error ? errorId : ''].join(' ').trim() || undefined
              }
              className={`${BUTTON.primary} relative touch-target-y min-h-11 px-6 py-2.5`}
            >
              <span className="hidden sm:inline">{labels.wide}</span>
              <span className="sm:hidden">{labels.narrow}</span>
            </button>
          )}
          {error ? (
            <p
              id={errorId}
              role="alert"
              className="text-xs text-red-700 sm:max-w-56 dark:text-red-400"
            >
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </form>
  );
}
