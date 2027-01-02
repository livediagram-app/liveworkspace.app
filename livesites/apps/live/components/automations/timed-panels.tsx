'use client';

// The panels of a timed change's steps (docs/specs/040-publishing/timed-changes.md "What a rule may change", "Picking
// a part", "Words from outside"): Show a Notice, Change Part of a Page and Put It Back, from the platform's panel
// parts. A part is picked by pressing it on the page, in a window over the builder that hands the pick back, or from
// a list. Words that hold a value from outside the site always ask a person first, and the switch says why.

import { useState } from 'react';
import { Button, SwitchRow } from '@liveworkspace/ui';
import {
  CHANGE_PART,
  isTimedRule,
  PUT_BACK,
  stepFromOutside,
  type ChangePart,
  type PutBack,
  type ShowNotice,
} from '@livesites/design/automations';
import {
  NOTICE_LINK_WORDS_MAX,
  NOTICE_WORDS_MAX,
  pickPart,
  SITE_LIMITS,
  type PartPicture,
} from '@livesites/design/site';
import type { ItemPart } from '@liveworkspace/automations/item';
import type { ActionPanelProps } from '@liveworkspace/automations-ui/kit';
import type { ItemUiOutline } from '@liveworkspace/automations-ui/item';
import {
  PanelField,
  PanelNote,
  PanelSelect,
} from '@liveworkspace/automations-ui/step-panels/panel-parts';
import { ValueTextField } from '@liveworkspace/automations-ui/ValueInsert';
import { LinkField } from '@/components/site/design/LinkField';
import { useSite } from '@/components/site/useSite';
import { useShortcutRules } from '@/components/shortcuts/use-shortcut-rules';
import { PartFields } from '@/components/timed/PartFields';
import { PickWindow } from '@/components/timed/TimedWindow';

const LIVE_NOTE =
  'Only this goes live, by itself, with nobody’s unfinished edits. At the end of a date with an end it comes down and the page is as it was published.';

const ROW = 'flex min-h-11 items-center justify-between gap-3 text-left';

/** Ask a Person First: a choice for words of the author's own, and locked on for any from outside. */
function AskFirst({ step, onChange }: { step: { ask?: true }; onChange: (ask: boolean) => void }) {
  const outside = stepFromOutside(step as unknown as ItemPart);
  return (
    <SwitchRow
      checked={outside || step.ask === true}
      disabled={outside}
      onChange={onChange}
      layout={ROW}
    >
      <span className="flex flex-col gap-0.5">
        <span className="text-[13px] font-medium text-slate-800 dark:text-slate-100">
          Ask a Person First
        </span>
        <span className="text-[12px] text-pretty text-slate-600 dark:text-slate-300">
          {outside ? 'Always on here, because these words come from outside the site. ' : ''}
          Whoever can edit the whole site is asked, in the bell and by email. Nothing changes until
          one says yes. It is dropped after 7 days.
        </span>
      </span>
    </SwitchRow>
  );
}
// The step with asking on or off, and nothing kept of it when off.
function asking<T extends { ask?: true }>(step: T, ask: boolean): T {
  const { ask: _was, ...rest } = step;
  return (ask ? { ...rest, ask: true } : rest) as T;
}

export function ShowNoticePanel({
  action: step,
  onChange,
  invalidPath,
}: ActionPanelProps<ShowNotice, ItemUiOutline>) {
  const { site } = useSite();
  const { link, ...plain } = step;
  return (
    <div className="flex flex-col gap-4">
      <ValueTextField
        label="What It Says"
        value={step.words}
        multiline
        maxLength={NOTICE_WORDS_MAX}
        invalid={invalidPath === 'words'}
        onChange={(words) => onChange({ ...step, words })}
      />
      <SwitchRow
        checked={link !== undefined}
        onChange={(on) =>
          onChange(
            on
              ? {
                  ...step,
                  link: {
                    words: 'Find Out More',
                    to: { kind: 'page', pageId: site?.pages[0]?.id ?? '' },
                  },
                }
              : plain,
          )
        }
        layout={ROW}
      >
        <span className="text-[13px] font-medium text-slate-800 dark:text-slate-100">
          Add a Link
        </span>
      </SwitchRow>
      {link && site ? (
        <>
          <ValueTextField
            label="Link Words"
            value={link.words}
            maxLength={NOTICE_LINK_WORDS_MAX}
            invalid={invalidPath === 'link.words'}
            onChange={(words) => onChange({ ...step, link: { ...link, words } })}
          />
          <LinkField
            site={site}
            value={link.to}
            onChange={(to) => onChange(to ? { ...step, link: { ...link, to } } : plain)}
          />
        </>
      ) : null}
      <AskFirst step={step} onChange={(ask) => onChange(asking(step, ask))} />
      <PanelNote>A bar across the top of every page. {LIVE_NOTE}</PanelNote>
    </div>
  );
}

export function ChangePartPanel({
  action: step,
  onChange,
  invalidPath,
}: ActionPanelProps<ChangePart, ItemUiOutline>) {
  const { site } = useSite();
  const [picking, setPicking] = useState(false);
  if (!site) return null;
  const at = step.node ? pickPart(site, step.section, step.node) : null;
  const words = at?.ok ? at.part.fields.includes('text') : false;
  const others = at?.ok ? at.part.fields.filter((f) => f !== 'text') : [];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-start gap-2">
        <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-50">
          {step.node ? (step.name ?? 'The part') : 'Nothing Picked Yet'}
        </span>
        {at && !at.ok ? (
          <p role="status" className="text-xs text-amber-800 dark:text-amber-200">
            {at.why}
          </p>
        ) : null}
        <Button size="sm" variant="secondary" onClick={() => setPicking(true)}>
          {step.node ? 'Pick Another' : 'Press It on the Page'}
        </Button>
      </div>
      {words ? (
        <ValueTextField
          label="Words"
          value={step.text ?? ''}
          multiline
          maxLength={SITE_LIMITS.textLength}
          invalid={invalidPath === 'text'}
          onChange={(text) => onChange({ ...step, text })}
        />
      ) : null}
      {others.length ? (
        <PartFields site={site} part={step} fields={others} onChange={onChange} />
      ) : null}
      {words ? <AskFirst step={step} onChange={(ask) => onChange(asking(step, ask))} /> : null}
      <PanelNote>{LIVE_NOTE}</PanelNote>
      {picking ? (
        <PickWindow
          site={site}
          done={(picked) => {
            setPicking(false);
            if (!picked) return;
            const same = picked.node === step.node;
            const held: PartPicture | undefined = step.picture;
            onChange({
              kind: CHANGE_PART,
              section: picked.section,
              node: picked.node,
              name: picked.name,
              // The words written so far go with the new pick; a picture or a link is its own part's.
              ...(picked.field === 'text' ? { text: step.text ?? 'Closed' } : {}),
              ...(picked.field === 'picture'
                ? { picture: (same && held) || { src: '', alt: '' } }
                : {}),
              ...(same && step.link !== undefined ? { link: step.link } : {}),
              ...(step.ask ? { ask: true as const } : {}),
            });
          }}
        />
      ) : null}
    </div>
  );
}

/** Whose change comes down: this rule's own, or another's. */
export function PutBackPanel({ action: step, onChange }: ActionPanelProps<PutBack, ItemUiOutline>) {
  const rules = (useShortcutRules()?.rules ?? []).filter((r) => isTimedRule(r));
  const known = rules.some((r) => r.id === step.change);
  return (
    <div className="flex flex-col gap-4">
      <PanelField label="What to Put Back">
        {(id) => (
          <PanelSelect
            id={id}
            value={step.change ?? '*'}
            onChange={(e) => {
              const rule = rules.find((r) => r.id === e.target.value);
              onChange(
                rule ? { kind: PUT_BACK, change: rule.id, name: rule.name } : { kind: PUT_BACK },
              );
            }}
          >
            <option value="*">What This Rule Put Up</option>
            {step.change && !known ? (
              <option value={step.change}>{`${step.name ?? 'A rule'} (No Longer Here)`}</option>
            ) : null}
            {rules.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </PanelSelect>
        )}
      </PanelField>
      <PanelNote>
        The page is as it was published, with any edits published since. It is never held back by a
        limit.
      </PanelNote>
    </div>
  );
}
