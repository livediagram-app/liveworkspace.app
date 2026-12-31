'use client';

// A shortcut's card for the states every place has alike (docs/specs/013-workspace/automations.md "Shortcuts",
// "States"): off, paused, its author without access, stopped and the month's runs used. What it says while it is on
// is the place's own (`on`).

import type { ReactNode } from 'react';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import type { StoppedPublish } from '@livesites/api-schema/publish';
import { ShortcutCard, SpentNotice, monthSpent, type CardAction } from './ShortcutCard';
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
  leave = (go) => go,
}: {
  shortcut: ShortcutRules;
  rule: ItemListedRule;
  now: number;
  stopped?: StoppedPublish | undefined;
  skip?: Skip | null;
  on: { title: string; line: ReactNode; actions: readonly CardAction[] };
  whenStopped: readonly CardAction[];
  /** What the rule does, over "Off."; none: the state's words alone. */
  offTitle?: string;
  /** Wraps a way out to the Automations screen (the Publish panel closes first). */
  leave?: (go: () => void) => () => void;
}) {
  const state = shortcutState(rule, { stopped, skip, spent: monthSpent(shortcut) }, now);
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
        ? card(offTitle, state.title, [turnOn('Turn On')])
        : card(state.title, null, [turnOn('Turn On')]);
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
