'use client';

// The Publish panel's own rules (docs/specs/013-workspace/automations.md "Shortcuts", "The Publish panel"): a line in
// the pinned foot for each that is set, saying when it publishes next or what is wrong, and the arrow beside the
// primary button, whose menu offers Publish Later, Publish on a Schedule and every rule on the site. The forms load
// as the menu opens.

import { useState, type ReactNode, type Ref } from 'react';
import { Button, lucideGlyph } from '@livesites/ui';
import {
  lucideCalendarClock,
  lucideCalendarRange,
  lucideChevronDown,
  lucideZap,
} from '@liveworkspace/icons/lucide';
import { localZone, useMinuteClock } from '@liveworkspace/automations-ui/screen-clock';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import {
  MenuGroupSeparator,
  PortalMenu,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { useMenuItemProps } from '@liveworkspace/workbench/components/primitives/menu-item-props';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { closePublish, openPublishForm } from '@/components/publish/publish-store';
import { useShowProblem } from '@/components/publish/useShowProblem';
import { PublishTimeForm } from './publish-form-panel';
import { publishRulesOf } from './publish-rules';
import { RuleState } from './RuleState';
import type { CardAction } from './ShortcutCard';
import { nextPublishWords, publishesWhen } from './shortcut-words';
import { useLastSkip, type ShortcutRules } from './use-shortcut-rules';

const LaterGlyph = lucideGlyph(lucideCalendarClock, 16);
const ScheduleGlyph = lucideGlyph(lucideCalendarRange, 16);
const RulesGlyph = lucideGlyph(lucideZap, 16);
const DownGlyph = lucideGlyph(lucideChevronDown, 14);

/** Out of the panel, to the Automations screen. */
const leaveFor = (go: () => void) => () => {
  closePublish();
  go();
};

function RuleLine({
  shortcut,
  rule,
  form,
  own,
  status,
  now,
}: {
  shortcut: ShortcutRules;
  rule: ItemListedRule;
  form: 'later' | 'schedule';
  own: boolean;
  status: PublishStatus;
  now: number;
}) {
  const skip = useLastSkip(shortcut, form === 'schedule' ? rule : null);
  const showMe = useShowProblem();
  const when = publishesWhen(rule, localZone());
  const change: CardAction[] = own
    ? [{ label: 'Change', onSelect: () => openPublishForm(form) }]
    : [];
  const show = status.stopped?.problems.map(showMe).find((go) => go !== null);
  return (
    <RuleState
      shortcut={shortcut}
      rule={rule}
      now={now}
      stopped={status.stopped}
      skip={skip}
      on={{
        title: when,
        line: nextPublishWords(rule, status.changes ?? 0),
        actions: [
          ...change,
          {
            label: 'Turn Off',
            busy: shortcut.busy === 'turn',
            onSelect: () => void shortcut.turn(rule, false),
          },
        ],
      }}
      whenStopped={[...(show ? [{ label: 'Show Me', onSelect: show }] : []), ...change]}
      offTitle={when}
      leave={leaveFor}
    />
  );
}

/** A line for each rule of the panel's own that is set; nothing while there is none, or while the list is read. */
export function PublishRuleLines({
  shortcut,
  status,
}: {
  shortcut: ShortcutRules;
  status: PublishStatus;
}) {
  const now = useMinuteClock();
  const { later, schedule } = publishRulesOf(shortcut.rules, now, status.stopped);
  if (!later && !schedule) return null;
  const line = (form: 'later' | 'schedule', found: typeof later) =>
    found ? (
      <RuleLine
        key={found.rule.id}
        shortcut={shortcut}
        rule={found.rule}
        own={found.own}
        form={form}
        status={status}
        now={now}
      />
    ) : null;
  return (
    <div data-publish-rules="" role="status" className="flex flex-col gap-3 pb-3.5">
      {line('later', later)}
      {line('schedule', schedule)}
    </div>
  );
}

function MenuRow({
  icon,
  label,
  line,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  line: string;
  onClick: () => void;
}) {
  const { itemProps } = useMenuItemProps({ disabled: false });
  return (
    <button
      type="button"
      {...itemProps}
      onClick={onClick}
      className="flex min-h-12 w-full cursor-pointer items-start gap-3 px-3 py-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
    >
      <span aria-hidden className="mt-0.5 text-slate-500 dark:text-slate-400">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium text-slate-900 dark:text-slate-100">
          {label}
        </span>
        <span className="block text-xs text-slate-500 dark:text-slate-400">{line}</span>
      </span>
    </button>
  );
}

/** The arrow joined to the primary button's right. */
export function PublishArrow({
  shortcut,
  quiet,
  disabled,
  ref,
}: {
  shortcut: ShortcutRules;
  /** Beside the quiet Publish Again rather than the filled Publish. */
  quiet: boolean;
  disabled: boolean;
  ref?: Ref<HTMLButtonElement>;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const pick = (go: () => void) => () => {
    setAnchor(null);
    go();
  };
  return (
    <>
      <Button
        ref={ref}
        size="md"
        variant={quiet ? 'secondary' : 'primary'}
        aria-label="More Ways to Publish"
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        disabled={disabled}
        onPointerEnter={() => void PublishTimeForm.preload()}
        onFocus={() => void PublishTimeForm.preload()}
        onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
        className={`touch-target relative rounded-l-none px-2.5 max-sm:min-w-11 ${
          quiet ? 'border-l-0' : 'border-l-white/30 dark:border-l-white/30'
        }`}
      >
        <DownGlyph aria-hidden />
      </Button>
      {anchor ? (
        <PortalMenu anchor={anchor} placement="above-start" onClose={() => setAnchor(null)}>
          <MenuRow
            icon={<LaterGlyph />}
            label="Publish Later"
            line="Once, on a day you pick"
            onClick={pick(() => openPublishForm('later'))}
          />
          <MenuRow
            icon={<ScheduleGlyph />}
            label="Publish on a Schedule"
            line="Every week, when something is new"
            onClick={pick(() => openPublishForm('schedule'))}
          />
          <MenuGroupSeparator />
          <MenuRow
            icon={<RulesGlyph />}
            label="Automations"
            line="Every rule on this site"
            onClick={pick(leaveFor(shortcut.openAll))}
          />
        </PortalMenu>
      ) : null}
    </>
  );
}
