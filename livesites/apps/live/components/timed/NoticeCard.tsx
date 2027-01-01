'use client';
// A showing change's own window, opened by pressing its notice on the page (docs/specs/040-publishing/
// timed-changes.md "What people see"): its card, and what the notice says, changed in place.
import { useId, useState } from 'react';
import { Button, TextArea } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { SHOW_NOTICE, wordsFromOutside } from '@livesites/design/automations';
import { NOTICE_WORDS_MAX } from '@livesites/design/site';
import type { TimedChange } from '@livesites/api-schema/publish';
import type { ShortcutRules } from '../shortcuts/use-shortcut-rules';
import { LABEL } from './PartFields';
import { TimedCard } from './TimedCard';
import { noticeHeroArt } from './TimedHeroArt';

export function NoticeCard({
  change,
  shortcut,
  onClose,
}: {
  change: TimedChange;
  shortcut: ShortcutRules | null;
  onClose: () => void;
}) {
  const titleId = useId();
  const wordsId = useId();
  const rule = shortcut?.rules.find((r) => r.id === change.rule) ?? null;
  const step = rule?.steps.find((s) => s.kind === SHOW_NOTICE);
  const held = typeof step?.['words'] === 'string' ? step['words'] : null;
  const [words, setWords] = useState(held ?? '');
  // Words a value fills in are the rule's to write, in the builder.
  const mayWrite = held !== null && !wordsFromOutside(held) && !held.includes('{{');
  const save = () => {
    if (!rule || !shortcut || !step) return;
    const { name, trigger, conditions, chain, timeZone } = rule;
    const steps = rule.steps.map((s) => (s === step ? { ...s, words: words.trim() } : s));
    void shortcut
      .set(rule, { name, trigger, conditions, steps, chain, timeZone })
      .then((ok) => ok && onClose());
  };
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="sm">
      <HeroDialogHeader
        art={noticeHeroArt}
        titleId={titleId}
        title={change.name}
        subtitle="A notice across the top of every page."
        onClose={onClose}
        help={<HelpArticleLink article="timedChanges" variant="header" />}
      />
      <div className="flex min-h-0 flex-col gap-4 overflow-y-auto p-5">
        <TimedCard change={change} leaves={['history']} />
        {mayWrite ? (
          <form
            className="flex flex-col gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (words.trim() && words.trim() !== held) save();
            }}
          >
            <label htmlFor={wordsId} className={LABEL}>
              What It Says
            </label>
            <TextArea
              id={wordsId}
              rows={3}
              maxLength={NOTICE_WORDS_MAX}
              value={words}
              onChange={(e) => setWords(e.target.value)}
            />
            <div className="mt-2 flex justify-end">
              <Button
                type="submit"
                size="md"
                busy={shortcut?.busy === 'set'}
                disabled={!words.trim() || words.trim() === held}
              >
                Save
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </Dialog>
  );
}
