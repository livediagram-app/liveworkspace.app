'use client';
// Send On (docs/specs/040-publishing/enquiries.md "Enquiries, the window"): kept enquiries sent by hand, free, to the
// form's places that are ticked. Several go 25 at a time, and it says how far it has got. What it couldn't send stays
// where it was, with why.
import { useId, useState } from 'react';
import { Button } from '@livesites/ui';
import { DialogFooter } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import type { FormState, SendOnRequest } from '@livesites/api-schema/enquiries';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { ENQUIRIES_FAILED, enquiriesApi, type EnquiriesWho } from './enquiries-client';
import { enquiriesHeroArt } from './EnquiriesHeroArt';
import { count, enquiries } from './enquiry-words';

export type SendOnAsk = {
  /** How many, as the window counts them. */
  count: number;
  /** These alone, else every one not sent (`form`: of that form). */
  ids?: string[];
  form?: string;
  /** Places it has reached already: not ticked to begin with. */
  reached?: readonly string[];
};

const ROW =
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-[13px] font-medium text-slate-800 transition-colors hover:bg-slate-50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800/60';

const KIND_LINE: Readonly<Record<string, string>> = {
  email: 'Email',
  answer_card: 'A card in a plan',
  notify: 'A message',
};

export function SendOnDialog({
  who,
  ask,
  forms,
  onDone,
  onClose,
}: {
  who: EnquiriesWho;
  ask: SendOnAsk;
  /** The forms whose answers these are: one, or several each with places of its own. */
  forms: readonly FormState[];
  onDone: (sent: number) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const places = forms.length === 1 ? forms[0]!.places : [];
  const [off, setOff] = useState<ReadonlySet<string>>(() => {
    const had = new Set(ask.reached);
    // All reached already: sending it again is what was asked.
    return places.every((p) => had.has(p.key)) ? new Set<string>() : had;
  });
  const [sending, setSending] = useState<number | null>(null);
  const [failures, setFailures] = useState<readonly string[]>([]);
  const [lost, setLost] = useState<string | null>(null);
  const ticked = places.filter((p) => !off.has(p.key));
  const busy = sending !== null;
  const nowhere = places.length > 0 && ticked.length === 0;

  const send = async () => {
    setSending(0);
    setFailures([]);
    setLost(null);
    let sent = 0;
    const why = new Map<string, string>();
    const body: SendOnRequest = {
      ...(ask.ids ? { ids: ask.ids } : {}),
      ...(ask.form ? { form: ask.form } : {}),
      ...(places.length ? { places: ticked.map((p) => p.key) } : {}),
    };
    try {
      for (;;) {
        const answer = await enquiriesApi.sendOn(who, body);
        sent += answer.sent;
        for (const f of answer.failed) why.set(f.id, f.reason);
        setSending(sent);
        // Nothing got through this time: the rest would fail the same way.
        if (answer.left === 0 || answer.sent === 0) break;
      }
    } catch (err) {
      setLost(err instanceof Error && err.message ? err.message : ENQUIRIES_FAILED);
    }
    setSending(null);
    if (sent > 0) onDone(sent);
    const reasons = [...new Set(why.values())];
    setFailures(reasons);
    if (reasons.length === 0 && sent > 0) onClose();
  };

  return (
    <Dialog open onClose={() => !busy && onClose()} titleId={titleId} size="sm">
      <HeroDialogHeader
        art={enquiriesHeroArt}
        titleId={titleId}
        title={`Send ${enquiries(ask.count)} On`}
        subtitle="By hand, so it uses no automation run."
        help={<HelpArticleLink article="enquiries" variant="header" />}
        onClose={() => !busy && onClose()}
      />
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto p-5">
        {places.length ? (
          <fieldset className="flex flex-col gap-2" disabled={busy}>
            <legend className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
              Where
            </legend>
            {places.map((p) => (
              <label key={p.key} className={ROW}>
                <input
                  type="checkbox"
                  checked={!off.has(p.key)}
                  onChange={(e) => {
                    const next = new Set(off);
                    if (e.currentTarget.checked) next.delete(p.key);
                    else next.add(p.key);
                    setOff(next);
                  }}
                  className="size-4 shrink-0 accent-cyan-600"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{p.label}</span>
                  <span className="block text-xs font-normal text-slate-600 dark:text-slate-300">
                    {KIND_LINE[p.kind] ?? 'Another app'}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
        ) : (
          <p className="text-[13px] text-slate-700 dark:text-slate-200">
            They came from different forms. Each goes where its own form sends its answers.
          </p>
        )}
        {nowhere ? (
          <p className="text-xs text-slate-600 dark:text-slate-300">Tick where to send it.</p>
        ) : null}
        {failures.length ? (
          <Callout tone="error" role="alert" title="Not everything was sent">
            {failures.join(' ')} What wasn’t is still kept in Enquiries.
          </Callout>
        ) : null}
        {lost ? (
          <Callout tone="error" role="alert">
            {lost} Nothing is lost: what wasn’t sent is still here.
          </Callout>
        ) : null}
        <p role="status" className="sr-only">
          {busy && ask.count > 1 ? `Sent ${count(sending, 'enquiry', 'enquiries')}` : ''}
        </p>
      </div>
      <DialogFooter>
        <Button
          variant="secondary"
          size="sm"
          className="max-sm:min-h-11"
          disabled={busy}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          size="sm"
          className="max-sm:min-h-11"
          busy={busy}
          disabled={nowhere}
          onClick={() => {
            if (!busy) void send();
          }}
        >
          {busy
            ? ask.count > 1 && sending > 0
              ? `Sent ${sending} of ${ask.count}…`
              : 'Sending…'
            : 'Send On'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
