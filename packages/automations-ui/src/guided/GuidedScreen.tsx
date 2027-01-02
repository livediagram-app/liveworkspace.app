'use client';

// The Templates tab of an app whose templates suggest (liveworkspace/docs/specs/018-automations/automations.md "A
// gallery that suggests"): the gallery, and over it the one opened; or that one alone, from an app's own offer of it.
// What they both read of the item and the person (the channels, the files, which templates are on) is read here, once,
// as either shows. Loaded with its own chunk, so an app with the plain gallery carries none of it.

import { useEffect, useMemo, useRef } from 'react';
import {
  itemPicks,
  templatesOn,
  type ItemRuleBody,
  type ItemTemplate,
} from '@liveworkspace/automations/item';
import type { AutomationsScope } from '../kit';
import { useAutomationsKit } from '../kit-context';
import type { ListedRule, RuleStart } from '../types';
import { GuidedGallery } from './GuidedGallery';
import { TemplateWindow } from './TemplateWindow';
import type { GuidedTemplate } from './types';
import { useTemplateSetup } from './use-setup';

export type GuidedScreenProps = {
  scope: AutomationsScope;
  signedIn: boolean;
  outline: unknown;
  rules: readonly ListedRule[];
  timeZone: string;
  /** The template whose window is open, or null. */
  start: string | null;
  /** That window alone, with no gallery behind it. */
  alone?: boolean;
  /** The suggestions alone: an item with no rules yet. */
  short?: boolean;
  full: string | null;
  onStart: (id: string) => void;
  onSave: (body: ItemRuleBody) => Promise<void>;
  onBuild: (start: RuleStart) => void;
  onConnect: (template: { id: string; name: string }) => void;
  onCloseStart: () => void;
  /** An app's own window has opened one: the screen closes. */
  onElsewhere: () => void;
  onDescribe?: ((words: string) => void) | undefined;
  onAll?: (() => void) | undefined;
};

export default function GuidedScreen({
  scope,
  signedIn,
  outline,
  rules,
  timeZone,
  start,
  alone = false,
  short = false,
  full,
  onStart,
  onSave,
  onBuild,
  onConnect,
  onCloseStart,
  onElsewhere,
  onDescribe,
  onAll,
}: GuidedScreenProps) {
  const { templates, plumbing } = useAutomationsKit();
  const guided = templates.guided!;
  const setup = useTemplateSetup(guided, scope, signedIn);
  const on = useMemo(() => {
    const list = (templates.list as readonly GuidedTemplate[]).map(
      (t): Pick<ItemTemplate, 'id' | 'name' | 'build' | 'questions'> => ({
        id: t.id,
        name: t.name,
        ...(t.questions ? { questions: t.questions } : {}),
        build: () => ({
          body: templates.build(t.id, outline, timeZone)!.body,
          picks: [],
        }),
      }),
    );
    return templatesOn(list, rules, {
      tabs: [],
      people: [],
      timeZone,
    });
  }, [templates, outline, timeZone, rules]);
  const opened = start
    ? ((templates.list as readonly GuidedTemplate[]).find((t) => t.id === start) ?? null)
    : null;

  // One the app has a window of its own for opens there, wherever it was pressed.
  const own = useRef<string | null>(null);
  const openOwn = (id: string): boolean => {
    const built = templates.build(id, outline, timeZone);
    return !!built && guided.open?.(id, built.body) === true;
  };
  const pick = (id: string) => {
    plumbing.track('template_opened', id);
    if (!openOwn(id)) return onStart(id);
    onElsewhere();
  };
  useEffect(() => {
    if (!opened || own.current === opened.id) return;
    own.current = opened.id;
    if (openOwn(opened.id)) onElsewhere();
  });

  return (
    <>
      {alone ? null : (
        <GuidedGallery
          onPick={pick}
          onDescribe={onDescribe}
          onAll={onAll}
          on={on}
          setup={setup}
          timeZone={timeZone}
          outline={outline}
          full={full}
          short={short}
        />
      )}
      {opened ? (
        <TemplateWindow
          key={opened.id}
          template={opened}
          scope={scope}
          outline={outline}
          rules={rules}
          timeZone={timeZone}
          setup={setup}
          full={full}
          onSave={onSave}
          onBuild={(body) => onBuild({ body, picks: itemPicks(body) })}
          onConnect={() => onConnect(opened)}
          onClose={onCloseStart}
        />
      ) : null}
    </>
  );
}
