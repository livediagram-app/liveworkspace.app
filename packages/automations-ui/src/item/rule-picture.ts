// A rule as a row of icons (blueprint item-ui.md "The suggesting gallery"; automations.md "A gallery that suggests"):
// its trigger, what it asks, and its steps in order, each with a word or two, read from the rule itself. The kinds
// every app has are worded and drawn here; an app hands in its own. A kind nobody worded reads by its picker name, so
// a new one is never left out of a picture. Pure, but for the icons it holds.

import type { AutomationScheduled } from '@liveworkspace/automations';
import {
  itemStepLists,
  weekdayName,
  type ItemEmail,
  type ItemKinds,
  type ItemPart,
  type ItemRuleBody,
} from '@liveworkspace/automations/item';
import { lucideGlyph } from '@liveworkspace/ui';
import {
  lucideCalendar,
  lucideCalendarClock,
  lucideCircleCheck,
  lucideEye,
  lucideFunnel,
  lucideHand,
  lucideHourglass,
  lucideListChecks,
  lucideLockOpen,
  lucideMessageSquare,
  lucidePlug,
  lucideStamp,
  lucideUndo2,
  lucideUser,
  lucideUserPlus,
  lucideZap,
} from '@liveworkspace/icons/lucide';
import { CROSS_APP_GLYPHS } from '../cross-app/cross-app-glyphs';
import { IfGlyph, WaitGlyph } from '../glyphs';
import type { PictureStep } from '../guided/types';
import type { GlyphType } from '../kit';
import { stepKey } from '../types';
import { ITEM_ACTION_GLYPHS } from './glyphs';

/** What a kind is called in a picture: fixed, or read from the part. */
export type PictureWords = {
  label: string | ((part: ItemPart) => string);
  glyph: GlyphType;
};

const g = (path: Parameters<typeof lucideGlyph>[0]): GlyphType => lucideGlyph(path, 16);
const word = (glyph: GlyphType, label: PictureWords['label']): PictureWords => ({ label, glyph });

const everyWords = (part: ItemPart): string => {
  const t = part as unknown as AutomationScheduled;
  if (t.every === 'week') return `Every ${weekdayName(t.days?.[0] ?? 1)}`;
  return { day: 'Every Day', weekday: 'Weekdays', month: 'Every Month' }[t.every];
};
const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;
const waitWords = (part: ItemPart): string => {
  const hours = Number(part['hours']);
  return hours % 24 === 0 ? count(hours / 24, 'Day') : count(hours, 'Hour');
};
const mailWords = (part: ItemPart): string => {
  const { to } = part as unknown as ItemEmail;
  return 'person' in to ? 'Email One Person' : 'trigger' in to ? 'Email Them' : 'Email';
};

const TRIGGERS: Readonly<Record<string, PictureWords>> = {
  scheduled: word(g(lucideCalendarClock), everyWords),
  on_date: word(g(lucideCalendar), 'On a Date'),
  manual: word(g(lucideHand), 'One Press'),
  incoming_webhook: word(g(lucidePlug), 'Another Tool'),
  edited: word(g(lucideHourglass), 'Editing Stops'),
  not_edited: word(g(lucideHourglass), (p) => `${count(Number(p['days']), 'Day')} Quiet`),
  snapshot_taken: word(ITEM_ACTION_GLYPHS['take_snapshot']!, 'Snapshot'),
  joined: word(g(lucideUserPlus), 'Someone Joins'),
  access_requested: word(g(lucideLockOpen), 'Asks to Edit'),
  approval_given: word(g(lucideStamp), 'A Yes'),
  comment_added: word(g(lucideMessageSquare), 'Comment'),
  thread_resolved: word(g(lucideCircleCheck), 'Sorted'),
  threads_resolved: word(g(lucideListChecks), 'All Sorted'),
  action_assigned: word(g(lucideUser), 'Job Given'),
  action_done: word(g(lucideCircleCheck), 'Job Done'),
};
const CONDITIONS: Readonly<Record<string, PictureWords>> = {
  who: word(g(lucideUser), (p) => {
    const [who] = p['who'] as { role?: string }[];
    return who?.role === 'editor' ? 'An Editor' : 'The Right Person';
  }),
};
const STEPS: Readonly<Record<string, PictureWords>> = {
  take_snapshot: word(ITEM_ACTION_GLYPHS['take_snapshot']!, 'Snapshot'),
  revert_snapshot: word(ITEM_ACTION_GLYPHS['revert_snapshot']!, 'Put Back'),
  email: word(ITEM_ACTION_GLYPHS['email']!, mailWords),
  notify_slack: word(ITEM_ACTION_GLYPHS['notify_slack']!, 'Slack'),
  notify_teams: word(ITEM_ACTION_GLYPHS['notify_teams']!, 'Teams'),
  ai_summarise: word(ITEM_ACTION_GLYPHS['ai_summarise']!, 'AI Summary'),
  wait: word(WaitGlyph, waitWords),
  if: word(IfGlyph, 'This or That'),
  plan_card: word(CROSS_APP_GLYPHS.plan_card, 'Card'),
  kb_page: word(CROSS_APP_GLYPHS.kb_page, 'New Page'),
  space_post: word(CROSS_APP_GLYPHS.space_post, 'Space'),
  doc_tab: word(CROSS_APP_GLYPHS.doc_tab, 'New Page'),
  inbox_notice: word(CROSS_APP_GLYPHS.inbox_notice, 'Notify'),
};

/** An app's own kinds, worded and drawn for a picture, by kind. */
export interface PictureKinds {
  triggers?: Readonly<Record<string, PictureWords>>;
  conditions?: Readonly<Record<string, PictureWords>>;
  steps?: Readonly<Record<string, PictureWords>>;
  /** A step that waits for a person's yes first: drawn as a step of its own before it. */
  asksFirst?: (step: ItemPart) => boolean;
  /** What a rule with an end does at it: "Put Back". */
  end?: string;
}

const ASK = word(g(lucideEye), 'Your Yes');
const Bolt = g(lucideZap);
const Funnel = g(lucideFunnel);
const Undo = g(lucideUndo2);

/** The rule's picture, its conditions as one: what it only runs on. */
export function rulePicture(
  body: Pick<ItemRuleBody, 'trigger' | 'conditions' | 'steps'>,
  kinds: ItemKinds,
  own: PictureKinds = {},
): PictureStep[] {
  const draw = (
    as: PictureStep['as'],
    part: ItemPart,
    words: PictureWords | undefined,
    name: string | undefined,
    glyph: GlyphType,
  ): PictureStep => ({
    as,
    label: words
      ? typeof words.label === 'function'
        ? words.label(part)
        : words.label
      : (name ?? part.kind),
    glyph: words?.glyph ?? glyph,
  });
  const condition = (c: ItemPart): PictureStep =>
    draw(
      'condition',
      c,
      own.conditions?.[c.kind] ?? CONDITIONS[c.kind],
      kinds.condition(c.kind)?.name,
      Funnel,
    );
  const step = (s: ItemPart): PictureStep[] => {
    const key = stepKey(s);
    const drawn = draw('step', s, own.steps?.[key] ?? STEPS[key], kinds.action(s.kind)?.name, Bolt);
    const inner = (['then', 'else'] as const).flatMap(
      (list) => (itemStepLists(s, list) ?? []) as ItemPart[],
    );
    return [
      ...(own.asksFirst?.(s) ? [draw('step', s, ASK, undefined, Bolt)] : []),
      drawn,
      ...inner.flatMap(step),
    ];
  };
  const { trigger } = body;
  const last = body.conditions.at(-1);
  // A condition that is asked again after a Wait stands where it matters: after it.
  const waits = body.steps.findIndex((s) => s.kind === 'wait');
  const before = waits >= 0 ? body.steps.slice(0, waits + 1) : [];
  const after = body.steps.slice(before.length);
  return [
    draw(
      'trigger',
      trigger,
      own.triggers?.[trigger.kind] ?? TRIGGERS[trigger.kind],
      kinds.trigger(trigger.kind)?.name,
      Bolt,
    ),
    ...before.flatMap(step),
    ...(last ? [condition(last)] : []),
    ...after.flatMap(step),
    ...(trigger['until'] && own.end ? [{ as: 'step' as const, label: own.end, glyph: Undo }] : []),
  ];
}
