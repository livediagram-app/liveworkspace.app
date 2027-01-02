'use client';
// What a timed change's card does when pressed (docs/specs/040-publishing/timed-changes.md "What people see"): the
// api's doors, the rule's own switch, and the windows. One hook, so the card does the same wherever it stands.
import { timedFormOf } from '@livesites/design/automations';
import type { TimedChange } from '@livesites/api-schema/publish';
import { closePublish, openPublish, startPublish } from '@/components/publish/publish-store';
import { usePublishAction } from '@/components/publish/usePublishAction';
import { useShortcutRules } from '@/components/shortcuts/use-shortcut-rules';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { previewHref, previewWindowName } from '@/lib/preview-path';
import { track } from '@/lib/telemetry';
import { looksRight, putUpNow, takeDownNow } from './timed-client';
import { closeTimed, openTimed } from './timed-store';
import type { CardAct } from './timed-words';

export const HISTORY_ID = 'publish-history';

export function useTimedActs(change: TimedChange) {
  const action = usePublishAction();
  const shortcut = useShortcutRules();
  const siteId = useOptionalEditorContext()?.siteId ?? null;
  const rule = shortcut?.rules.find((r) => r.id === change.rule) ?? null;
  const edit = () => {
    const form = rule && timedFormOf(rule);
    closePublish();
    if (rule && form)
      openTimed({ kind: 'form', form: form.notice ? 'holidays' : 'part', rule: rule.id });
    else if (rule) {
      closeTimed();
      shortcut?.openRule(rule);
    }
  };
  const act = (what: CardAct): void => {
    switch (what) {
      case 'preview': {
        if (!siteId) return;
        track('UI', 'Opened', 'SitePreview');
        // On the day it shows: now while it is up, else the day it goes up.
        const at = change.state === 'showing' ? Date.now() : (change.from ?? Date.now()) + 60_000;
        window.open(`${previewHref(siteId)}?at=${at}`, previewWindowName(siteId));
        return;
      }
      case 'turnOff':
      case 'turnOn':
        if (rule) void shortcut?.turn(rule, what === 'turnOn');
        return;
      case 'down':
        return void action.run(what, takeDownNow(change.rule));
      case 'up':
      case 'try':
        return void action.run(what, putUpNow(change.rule));
      case 'right':
        return void action.run(what, looksRight(change.rule));
      case 'publish':
        openPublish();
        return void startPublish();
      case 'history':
        document.getElementById(HISTORY_ID)?.scrollIntoView({ block: 'start' });
        document.getElementById(HISTORY_ID)?.focus({ preventScroll: true });
        return;
      case 'run':
        closePublish();
        if (rule) shortcut?.openRuns(rule);
        return;
      case 'both':
        closePublish();
        return shortcut?.openAll();
      case 'changeWords':
      case 'pick':
        return edit();
    }
  };
  const ruled = action.busy ?? (shortcut?.busy === 'turn' ? 'turn' : null);
  return {
    act,
    edit,
    rule,
    /** Nothing to press for someone who only reads the panel. */
    can: shortcut !== null,
    busy: (what: CardAct) =>
      ruled === what || (ruled === 'turn' && (what === 'turnOff' || what === 'turnOn')),
    error: action.error?.message ?? (ruled === null ? (shortcut?.error ?? null) : null),
  };
}
