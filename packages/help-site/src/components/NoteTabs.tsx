'use client';

import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { appList, type AppId } from '@liveworkspace/help-registry';
import {
  appNoteStyle,
  NOTE_BOX_CLASS,
  NOTE_LABEL_CLASS,
  NOTE_TEXT_CLASS,
} from '../lib/app-palette';
import { AppMark } from './AppMarks';

// A box of notes under All Apps (liveworkspace/docs/specs/017-help/help-centre.md "One app at a time under All Apps"):
// a row of the apps they name as tabs, one app's note showing at a time. A tab changes this box only, so a reader can
// compare the apps in place; the header's picker is what turns the whole page. Through an app's lens the row and the
// box are gone and that app's note reads as the article's own text (the lens styles, Lens.tsx). A box of one note has
// a label, not tabs.

export interface NoteTab {
  apps: readonly AppId[];
  /** The space list the lens styles match (`data-lens-for`). */
  lensFor: string;
  content: ReactNode;
}

const TAB =
  'inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition-colors duration-micro focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400';
const TAB_ON =
  'border-(--note-border) bg-white/70 text-(--note-label) dark:border-(--note-border-dark) dark:bg-slate-900/60 dark:text-(--note-label-dark)';
const TAB_OFF =
  'border-transparent text-(--note-label) opacity-75 hover:opacity-100 dark:text-(--note-label-dark)';

const Marks = ({ apps }: { apps: readonly AppId[] }) => (
  <span aria-hidden className="inline-flex items-center gap-1">
    {apps.map((a) => (
      <AppMark key={a} app={a} size={16} />
    ))}
  </span>
);

export function NoteTabs({
  tabs,
  lensFor,
  label,
}: {
  tabs: readonly NoteTab[];
  lensFor: string;
  label: string;
}) {
  const [shown, setShown] = useState(0);
  const id = useId();
  const current = tabs[shown] ?? tabs[0];
  if (!current) return null;
  const tabbed = tabs.length > 1;

  // Arrow keys move along the row, as a tab list's do (WAI-ARIA tabs, automatic activation).
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? tabs.length - 1
          : (shown + step + tabs.length) % tabs.length;
    setShown(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  };

  return (
    <section
      data-note-group=""
      data-lens-for={lensFor}
      aria-label={label}
      className={`my-5 rounded-xl border p-4 ${NOTE_BOX_CLASS}`}
      style={appNoteStyle(current.apps[0]!)}
    >
      {tabbed ? (
        <div
          data-lens-shared=""
          role="tablist"
          aria-label={label}
          onKeyDown={onKey}
          className="mb-2 flex flex-wrap items-center gap-1"
        >
          {tabs.map((tab, i) => (
            <button
              key={`${tab.lensFor}-${i}`}
              id={`${id}-tab-${i}`}
              type="button"
              role="tab"
              aria-selected={i === shown}
              aria-controls={`${id}-panel-${i}`}
              tabIndex={i === shown ? 0 : -1}
              onClick={() => setShown(i)}
              className={`${TAB} ${i === shown ? TAB_ON : TAB_OFF}`}
            >
              <Marks apps={tab.apps} />
              <span>{appList(tab.apps)}</span>
            </button>
          ))}
        </div>
      ) : (
        <p
          data-lens-shared=""
          className={`mb-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-widest ${NOTE_LABEL_CLASS}`}
        >
          <Marks apps={current.apps} />
          <span>{`In ${appList(current.apps)}`}</span>
        </p>
      )}
      {tabs.map((tab, i) => (
        <div
          key={`${tab.lensFor}-${i}`}
          id={`${id}-panel-${i}`}
          {...(tabbed && { role: 'tabpanel', 'aria-labelledby': `${id}-tab-${i}` })}
          data-note-panel=""
          data-note-shown={i === shown ? '' : undefined}
          data-lens-for={tab.lensFor}
          data-app-note={tab.apps.join(',')}
          className={`text-sm leading-relaxed ${NOTE_TEXT_CLASS} [&_li]:text-(--note-text) [&_p]:mb-2 [&_p]:text-sm [&_p]:text-(--note-text) [&_p:last-child]:mb-0 dark:[&_li]:text-(--note-text-dark) dark:[&_p]:text-(--note-text-dark)`}
        >
          <p className="sr-only">{`In ${appList(tab.apps)}`}</p>
          {tab.content}
        </div>
      ))}
    </section>
  );
}
