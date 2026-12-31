'use client';

// The stopped publishes the foot's own lines don't say (docs/specs/013-workspace/automations.md "Shortcuts", "Every
// stopped publish shows until one goes live"): one is a card of its own; several fold into one line that opens to a
// list which scrolls inside the foot, so the foot never grows with them.

import { useState } from 'react';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import type { StoppedPublish } from '@livesites/api-schema/publish';
import { useShowProblem } from '@/components/publish/useShowProblem';
import { ShortcutCard } from './ShortcutCard';
import { momentWords, stoppedWords } from './shortcut-words';

type Shared = {
  rules: readonly ItemListedRule[];
  now: number;
  /** The way to a rule of this site's. */
  onOpen: (rule: ItemListedRule) => () => void;
};

const NAMED = 2;

/** The rules that were stopped, by name: the first two, and how many more. */
export function stoppedNames(names: readonly string[]): string {
  const said = names.slice(0, NAMED).map((n) => `“${n}”`);
  const more = names.length - said.length;
  return more > 0 ? `${said.join(', ')} and ${more} more.` : `${said.join(' and ')}.`;
}

function StopCard({ stop, rules, now, onOpen }: Shared & { stop: StoppedPublish }) {
  const showMe = useShowProblem();
  const rule = rules.find((r) => r.id === stop.ruleId);
  const show = stop.problems.map(showMe).find((go) => go !== null);
  return (
    <ShortcutCard
      state="stopped"
      title={`“${rule?.name ?? stop.rule}” was stopped ${momentWords(stop.at, now)}`}
      line={`${rule ? '' : 'A rule in another app. '}${stoppedWords(stop)}`}
      actions={show ? [{ label: 'Show Me', onSelect: show }] : []}
      {...(rule ? { onOpen: onOpen(rule) } : {})}
    />
  );
}

export function StoppedPublishes({
  stops,
  besides,
  ...shared
}: Shared & {
  stops: readonly StoppedPublish[];
  /** A line above says one of its own was stopped, so these are others. */
  besides: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [first] = stops;
  if (!first) return null;
  if (stops.length === 1) return <StopCard stop={first} {...shared} />;
  const names = stops.map((s) => shared.rules.find((r) => r.id === s.ruleId)?.name ?? s.rule);
  return (
    <div data-stopped-publishes={stops.length} className="flex flex-col gap-3">
      <ShortcutCard
        state="stopped"
        title={`${stops.length} ${besides ? 'other ' : ''}publishes were stopped`}
        line={`${stoppedNames(names)} The live site is as it was.`}
        actions={[
          {
            label: open ? 'Show Fewer' : 'Show All',
            expanded: open,
            onSelect: () => setOpen((v) => !v),
          },
        ]}
      />
      {open ? (
        <ul
          aria-label="Stopped Publishes"
          // Reached by the keyboard to scroll, as a card may hold nothing to press.
          tabIndex={0}
          className="ml-11 flex max-h-56 flex-col gap-3 overflow-y-auto overscroll-contain rounded-lg border border-slate-200 p-3 outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-700"
        >
          {stops.map((stop) => (
            <li key={`${stop.ruleId ?? stop.rule}-${stop.at}`}>
              <StopCard stop={stop} {...shared} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
