'use client';

// One template opened (liveworkspace/docs/specs/018-automations/automations.md "A gallery that suggests"): its picture
// large, what it does, what it asks with every answer that can be guessed already given, what it uses, Open in Builder
// and Turn On. The window holds the rule itself: a question's control changes the part it is about, so what Open in
// Builder takes on and what Turn On saves are the same thing. Left to set something up, it is kept as it stood.

import { useEffect, useId, useMemo, useState } from 'react';
import { freeRuleName } from '@liveworkspace/automations';
import {
  leftToAnswer,
  questionPart,
  withoutUnasked,
  withPart,
  type ItemPart,
  type ItemRuleBody,
} from '@liveworkspace/automations/item';
import { Button, DialogFooter, HeaderCloseWell } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { AutomationRefusal } from '../automations-client';
import { AutomationsHelp } from '../AutomationsHelp';
import type { AutomationsScope } from '../kit';
import { useAutomationsKit } from '../kit-context';
import { PanelOutlineProvider, RuleContextProvider, type RuleContext } from '../rule-context';
import { refusalWords } from '../refusal-words';
import { ChannelField, throughChannel } from './ChannelField';
import { dropAnswers, keepAnswers, keptAnswers } from './kept-answers';
import { NeedCard } from './NeedCard';
import { QUESTION_FIELDS } from './question-fields';
import { TemplatePicture } from './TemplatePicture';
import type { GuidedTemplate } from './types';
import { missingNeed, type Setup } from './use-setup';

/** What one run of it costs, and whether it asks AI. */
export function usesWords(body: Pick<ItemRuleBody, 'steps'>): string {
  const count = (steps: readonly ItemPart[]): number =>
    steps.filter((s) => s.kind === 'notify').length;
  const messages = count(body.steps);
  const runs = `Uses ${1 + messages} automation ${messages === 0 ? 'run' : 'runs'} each time`;
  const ai = body.steps.some((s) => s.kind === 'ai');
  return `${runs}${messages > 0 ? ', one of them for the message' : ''}.${ai ? ' It asks AI once each time.' : ''}`;
}

const asItIs = (_id: string, body: ItemRuleBody): ItemRuleBody => body;
const useNoGuess = () => asItIs;

const plainEmail = (step: ItemPart): ItemPart => ({
  kind: 'email',
  to: { owner: true },
  subject: 'News from {{item.name}}',
  body: step['text'],
});

export function TemplateWindow({
  template,
  scope,
  outline,
  rules,
  timeZone,
  setup,
  full,
  onSave,
  onBuild,
  onConnect,
  onClose,
}: {
  template: GuidedTemplate;
  scope: AutomationsScope;
  outline: unknown;
  rules: readonly { id: string; name: string }[];
  timeZone: string;
  setup: Setup;
  /** Why no rule may be added, or null. */
  full: string | null;
  /** Turns the rule on; rejects with a refusal. */
  onSave: (body: ItemRuleBody) => Promise<void>;
  onBuild: (body: ItemRuleBody) => void;
  /** Off to the item's connections, the answers kept. */
  onConnect: () => void;
  onClose: () => void;
}) {
  const kit = useAutomationsKit();
  const guided = kit.templates.guided!;
  const titleId = useId();
  const { item } = kit.plumbing.words;
  const questions = template.questions ?? [];
  const useGuess = guided.useGuess ?? useNoGuess;
  const guess = useGuess();
  const [body, setBody] = useState<ItemRuleBody>(() => {
    const kept = keptAnswers(scope.itemId, template.id);
    if (kept) return kept;
    const fresh = kit.templates.build(template.id, outline, timeZone)!.body as ItemRuleBody;
    return guess(template.id, fresh);
  });
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const change = (next: ItemRuleBody) => {
    setSaid(null);
    setBody(next);
  };

  // The one channel there is needs no picking.
  const { channels } = setup;
  const sole = channels.length === 1 ? channels[0]! : null;
  const asksChannel = questions.find((q) => q.kind === 'channel');
  useEffect(() => {
    if (!sole || !asksChannel) return;
    // oxlint-disable-next-line react/set-state-in-effect -- an answer that could only be guessed once the list was read
    setBody((was) => {
      const step = questionPart(was, asksChannel.at);
      return step?.kind === 'notify' && step['webhook'] === ''
        ? withPart(was, asksChannel.at, throughChannel(step, sole))
        : was;
    });
  }, [sole, asksChannel]);

  const byEmail = asksChannel && questionPart(body, asksChannel.at)?.kind === 'email';
  const needs = (template.needs ?? []).filter((n) => !(n === 'connection' && byEmail));
  const missing = missingNeed(setup, needs);
  const left = leftToAnswer(body, questions);
  const picture = useMemo(() => guided.picture(body), [guided, body]);
  const tone = guided.groups[template.category]?.tone ?? 'violet';
  const group = kit.templates.categories.find((c) => c.id === template.category)?.name;
  // What Insert a Value offers in a question's words: this rule's own.
  const context = useMemo<RuleContext>(
    () => ({ body, incoming: false, ruleId: null, hook: undefined, now: 0 }),
    [body],
  );
  const keep = () => keepAnswers(scope.itemId, template.id, body);

  const turnOn = async () => {
    if (busy || missing || left.length > 0 || full) return;
    setBusy(true);
    setSaid(null);
    try {
      const rule = withoutUnasked(body, questions);
      await onSave({ ...rule, name: freeRuleName(rule.name, rules) });
      dropAnswers(scope.itemId, template.id);
    } catch (error) {
      setSaid(
        error instanceof AutomationRefusal
          ? refusalWords(error, item, kit.sentence.refusalPicks)
          : 'Couldn’t turn this on. Check your connection and try again.',
      );
      setBusy(false);
    }
  };

  const emailInstead = () => {
    const step = questionPart(body, asksChannel!.at)!;
    const email = guided.emailInstead?.(step, body) ?? plainEmail(step);
    change(withPart(body, asksChannel!.at, email));
  };
  // A need no question draws for itself: a form, something connected, a plan to put a card on.
  const need = missing && missing !== 'connection' ? setup.needs[missing]!.view : null;

  return (
    <Dialog open onClose={onClose} titleId={titleId} size="xl" phoneSheet>
      <div data-template-window={template.id} className="relative">
        <TemplatePicture steps={picture} tone={tone} large />
        <div className="absolute right-3 top-3">
          <HeaderCloseWell help={<AutomationsHelp />} onClose={onClose} />
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-5 max-sm:px-4">
        <div className="flex flex-col gap-1">
          {group ? (
            <p className="text-[12px] font-medium text-slate-600 dark:text-slate-300">{group}</p>
          ) : null}
          <h2 id={titleId} className="text-lg font-semibold text-slate-900 dark:text-slate-50">
            {template.name}
          </h2>
          <p className="text-sm text-pretty text-slate-600 dark:text-slate-300">
            {template.description}
          </p>
        </div>
        {full ? (
          <Callout tone="warning" size="md" role="status">
            {full}
          </Callout>
        ) : null}
        {need ? (
          <NeedCard
            view={need}
            onAction={
              need.action.run
                ? () => {
                    keep();
                    onClose();
                    need.action.run!();
                  }
                : undefined
            }
          />
        ) : null}
        <RuleContextProvider value={context}>
          {questions.map((q) => {
            const part = questionPart(body, q.at);
            if (!part || (need && q.id === missing)) return null;
            const onPart = (next: ItemPart) => change(withPart(body, q.at, next));
            if (q.kind === 'channel')
              return (
                <ChannelField
                  key={q.id}
                  question={q}
                  step={part}
                  onStep={onPart}
                  setup={setup}
                  onEmail={emailInstead}
                  onConnect={() => {
                    keep();
                    onConnect();
                  }}
                />
              );
            const Field = guided.fields?.[q.kind] ?? QUESTION_FIELDS[q.kind];
            return Field ? (
              <PanelOutlineProvider key={q.id} outline={outline} step={part}>
                <Field
                  question={q}
                  part={part}
                  onPart={onPart}
                  body={body}
                  outline={outline}
                  timeZone={timeZone}
                />
              </PanelOutlineProvider>
            ) : null;
          })}
        </RuleContextProvider>
        {said ? (
          <Callout tone="error" size="md" role="alert">
            {said}
          </Callout>
        ) : null}
        <p data-template-uses="" className="text-[12px] text-slate-600 dark:text-slate-300">
          {usesWords(body)}
        </p>
      </div>
      <DialogFooter>
        <Button
          variant="secondary"
          size="sm"
          disabled={!!full}
          onClick={() => onBuild(withoutUnasked(body, questions))}
        >
          Open in Builder
        </Button>
        <Button
          size="sm"
          busy={busy}
          disabled={!!full || !!missing || left.length > 0}
          onClick={() => void turnOn()}
        >
          Turn On
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
