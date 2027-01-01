'use client';

// Republish When This Changes (docs/specs/013-workspace/automations.md "Shortcuts", "Connected content"): the switch
// near the foot of Connect Content, applied with Connect, and the same switch in a connected section's From, applied as
// it is pressed, with when it last published and what is wrong when something is.

import { republishRule, republishRuleOf } from '@livesites/design/automations';
import { localZone, useMinuteClock } from '@liveworkspace/automations-ui/screen-clock';
import { openPublish, startPublish, usePublishState } from '@/components/publish/publish-store';
import { stopOf } from './publish-rules';
import { RuleState } from './RuleState';
import { ShortcutSwitch } from './ShortcutCard';
import { momentWords } from './shortcut-words';
import { useShortcutRules } from './use-shortcut-rules';

type Source = { id: string; name: string };

const LABEL = 'Republish When This Changes';
const HOW =
  'Visitors see an edit within a few minutes. Edits close together make one publish. It sends your other waiting changes too.';
const NOT_LIVE = 'It starts once you have published this site yourself.';

const useSiteLive = () => usePublishState((s) => s.status === null || s.status.state === 'live');

/** In the sheet: what Connect will do. `was`: the source the section shows now, whose rule goes with it. */
export function RepublishChoice({
  source,
  was,
  value,
  onChange,
}: {
  source: Source;
  was: string | null;
  value: boolean | null;
  onChange: (on: boolean) => void;
}) {
  const shortcut = useShortcutRules();
  const live = useSiteLive();
  if (!shortcut || shortcut.status !== 'ready') return null;
  const { rules } = shortcut;
  const held = republishRuleOf(rules, source.id) ?? (was ? republishRuleOf(rules, was) : null);
  // A rule about anything the site shows covers this one too: nothing to add, and nothing here to turn off.
  if (held && !held.own && held.rule.enabled)
    return (
      <p className="text-xs text-slate-600 dark:text-slate-300">
        A rule on this site already republishes when this changes.
      </p>
    );
  return (
    <ShortcutSwitch
      label={LABEL}
      hint={live ? HOW : `${HOW} ${NOT_LIVE}`}
      checked={value ?? held?.rule.enabled ?? false}
      onChange={onChange}
    />
  );
}

/** In From: the switch, and under it what the rule last did. */
export function RepublishRow({ source }: { source: Source }) {
  const shortcut = useShortcutRules();
  const now = useMinuteClock();
  const live = useSiteLive();
  const republished = usePublishState((s) => s.status?.republished);
  const stops = usePublishState((s) => s.status?.stopped);
  if (!shortcut || shortcut.status !== 'ready') return null;
  const found = republishRuleOf(shortcut.rules, source.id);
  const rule = found?.rule ?? null;
  const flip = (on: boolean) => {
    if (rule) void shortcut.turn(rule, on);
    else if (on)
      void shortcut.set(
        null,
        republishRule(source, { timeZone: localZone(), rules: shortcut.rules }),
      );
  };
  const last =
    republished?.source === source.id
      ? `Last: ${momentWords(republished.at, now)}, after ${
          republished.edits === 1 ? 'an edit' : `${republished.edits} edits`
        } to ${republished.name || source.name}.`
      : live
        ? 'Edits go live about five minutes after the last one.'
        : NOT_LIVE;
  // The switch says on and off by itself; a rule that is off has nothing more to say than how it works.
  const quiet = !rule || (!rule.enabled && !rule.paused);
  return (
    <div data-republish="" className="mt-3 border-t border-slate-200 pt-2 dark:border-slate-700">
      {found && !found.own ? null : (
        <ShortcutSwitch
          label={LABEL}
          hint={quiet ? (live ? HOW : `${HOW} ${NOT_LIVE}`) : undefined}
          checked={!quiet && rule.enabled}
          busy={shortcut.busy !== null}
          onChange={flip}
        />
      )}
      {rule && (!quiet || !found!.own) ? (
        <RuleState
          shortcut={shortcut}
          rule={rule}
          now={now}
          stopped={stopOf(rule, stops, now)}
          on={{ title: 'Republishes when this changes', line: last, actions: [] }}
          whenStopped={[
            {
              label: 'Publish Now',
              onSelect: () => {
                openPublish();
                void startPublish();
              },
            },
          ]}
        />
      ) : shortcut.error ? (
        <p role="alert" className="mt-1.5 text-xs text-red-700 dark:text-red-300">
          {shortcut.error}
        </p>
      ) : null}
    </div>
  );
}
