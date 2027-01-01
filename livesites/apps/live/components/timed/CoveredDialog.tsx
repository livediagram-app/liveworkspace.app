'use client';
// These Words Are Covered (docs/specs/040-publishing/timed-changes.md "What people see"): asked once for each part a
// person changed while a rule's words show in its place, before the publish goes. Theirs wait underneath until the
// rule's come down, or show now and the rule stops changing that part.
import { useId, useState } from 'react';
import { Button } from '@livesites/ui';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { HeaderCloseWell } from '@liveworkspace/ui';
import type { PartValue } from '@livesites/design/site';
import type { Covered } from './covered';
import { dayOnly } from './timed-words';

const said = (v: PartValue): string =>
  typeof v === 'string'
    ? v || 'Nothing'
    : v === null
      ? 'No link'
      : 'src' in v
        ? v.alt || 'A picture'
        : 'kind' in v
          ? v.kind === 'url'
            ? v.url
            : v.kind === 'email'
              ? v.email
              : 'A page'
          : '';

export function CoveredDialog({
  parts,
  onPublish,
  onClose,
}: {
  parts: readonly Covered[];
  /** Goes on with the publish: the keys of the parts whose own words show now. */
  onPublish: (mine: string[]) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const [at, setAt] = useState(0);
  const [mine, setMine] = useState<string[]>([]);
  const [now, setNow] = useState(false);
  const part = parts[at]!;
  const until = part.until === null ? null : dayOnly(part.until, part.timeZone);
  const last = at === parts.length - 1;
  const next = () => {
    const chosen = now ? [...mine, part.key] : mine;
    if (last) return onPublish(chosen);
    setMine(chosen);
    setNow(false);
    setAt(at + 1);
  };
  const choices = [
    {
      now: false,
      label: 'Show Mine When It Comes Down',
      line: until
        ? `Your words are published and wait underneath. Visitors see them from ${until}.`
        : 'Your words are published and wait underneath until the rule’s are taken down.',
    },
    {
      now: true,
      label: 'Show Mine Now',
      line: `The rule stops changing these words.${until ? ` Anything else it put up stays until ${until}.` : ''}`,
    },
  ];
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="sm">
      <form
        className="flex flex-col gap-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-base font-bold text-slate-900 dark:text-slate-50">
              These Words Are Covered
            </h2>
            <p className="text-[13px] text-pretty text-slate-600 dark:text-slate-300">
              “{part.ruleName}” is showing its own in their place.
              {parts.length > 1 ? ` ${at + 1} of ${parts.length}.` : ''}
            </p>
          </div>
          <HeaderCloseWell onClose={onClose} closeLabel="Close, Without Publishing" />
        </div>
        <dl className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3.5 text-[13px] dark:border-slate-700">
          {(
            [
              ['Before the rule', part.before],
              ['Showing now', part.showing],
              ['Your new words', part.yours],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3">
              <dt className="text-slate-600 dark:text-slate-300">{label}</dt>
              <dd className="break-words font-medium text-slate-900 dark:text-slate-50">
                {said(value)}
              </dd>
            </div>
          ))}
        </dl>
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Which to show</legend>
          {choices.map((c) => (
            <label
              key={c.label}
              className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 has-focus-visible:ring-2 has-focus-visible:ring-brand-500 ${
                now === c.now
                  ? 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-500/15'
                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60'
              }`}
            >
              <input
                type="radio"
                name="covered"
                checked={now === c.now}
                onChange={() => setNow(c.now)}
                className="mt-0.5 size-4 accent-brand-700 outline-none dark:accent-brand-400"
              />
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-slate-900 dark:text-slate-50">
                  {c.label}
                </span>
                <span className="block text-xs text-pretty text-slate-600 dark:text-slate-300">
                  {c.line}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="flex justify-end gap-2">
          <Button size="md" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button size="md" type="submit">
            {last ? 'Publish' : 'Next'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
