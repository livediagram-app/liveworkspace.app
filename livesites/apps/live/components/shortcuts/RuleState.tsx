'use client';

// A shortcut's card for the states every place has alike (docs/specs/013-workspace/automations.md "Shortcuts",
// "States"): off, its one time gone, paused, its author without access, stopped and the month's runs used. What it says while it is on
// is the place's own (`on`).

import type { ReactNode } from 'react';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import type { StoppedPublish } from '@livesites/api-schema/publish';
import { ShortcutCard, SpentNotice, monthSpent, type CardAction } from './ShortcutCard';
import { stoppedAtItsTime, timePassed } from './publish-rules';
import { shortcutState, type Skip } from './shortcut-words';
import type { ShortcutRules } from './use-shortcut-rules';

export function RuleState({
  shortcut,
  rule,
  now,
  stopped,
  skip = null,
  on,
  whenStopped,
  offTitle,
  lapsed,
  leave = (go) => go,
}: {
  shortcut: ShortcutRules;
  rule: ItemListedRule;
  now: number;
  stopped?: StoppedPublish | undefined;
  skip?: Skip | null;
  on: { title: string; line: ReactNode; actions: readonly CardAction[] };
  whenStopped: readonly CardAction[];
  /** What the rule would do, as off; none: the state's words alone. */
  offTitle?: string;
  /** For a one-time rule: what it says and offers once it isn't on and its time has gone. `now`: gone for this place
   *  sooner than the rule's last moment. */
  lapsed?: { title: string; tail?: string; actions: readonly CardAction[]; now?: boolean };
  /** Wraps a way out to the Automations screen (the Publish panel closes first). */
  leave?: (go: () => void) => () => void;
}) {
  const state = shortcutState(
    rule,
    {
      stopped,
      stoppedThen: stopped && stoppedAtItsTime(rule, stopped) ? stopped : undefined,
      skip,
      spent: monthSpent(shortcut),
      lapsed: !!lapsed && (lapsed.now || timePassed(rule, now)),
    },
    now,
  );
  const busy = shortcut.busy === 'turn' || shortcut.busy === 'takeOver';
  const onOpen = leave(() => shortcut.openRule(rule));
  const turnOn = (label: string): CardAction => ({
    label,
    busy,
    onSelect: () => void shortcut.turn(rule, true),
  });
  const card = (title: string, line: ReactNode, actions: readonly CardAction[]) => (
    <ShortcutCard
      state={state.kind}
      title={title}
      line={line}
      actions={actions}
      onOpen={onOpen}
      error={shortcut.error}
    />
  );
  switch (state.kind) {
    case 'on':
      return card(on.title, on.line, on.actions);
    case 'skipped':
      return card(on.title, state.line, on.actions);
    case 'off':
      return offTitle
        ? card(offTitle, 'Nothing goes out by itself.', [turnOn('Turn On')])
        : card(state.title, null, [turnOn('Turn On')]);
    case 'lapsed':
      return card(
        lapsed!.title,
        lapsed!.tail ? `${state.line} ${lapsed!.tail}` : state.line,
        lapsed!.actions,
      );
    case 'paused':
      return card(state.title, state.line, [
        turnOn('Resume'),
        { label: 'See Why', onSelect: leave(() => shortcut.openRuns(rule)) },
      ]);
    case 'access':
      return card(state.title, state.line, [
        { label: 'Take Over Rule', busy, onSelect: () => void shortcut.takeOver(rule) },
      ]);
    case 'stopped':
      return card(state.title, state.line, whenStopped);
    case 'spent':
      return (
        <SpentNotice shortcut={shortcut} title={state.title} line={state.line} onOpen={onOpen} />
      );
  }
}
