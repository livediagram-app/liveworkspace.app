'use client';
// One enquiry, whole (docs/specs/040-publishing/enquiries.md "Enquiries, the window"): what was asked and what they
// said, why it wasn't sent and until when it is kept, where it went, and what can be done with it.
import { useEffect, useState } from 'react';
import { Button, buttonClassName, lucideGlyph } from '@livesites/ui';
import { ButtonContent, CompactEmptyState, TrashIcon } from '@liveworkspace/ui';
import {
  lucideChevronLeft,
  lucideCircleAlert,
  lucideCircleCheck,
  lucideClock,
  lucideInbox,
  lucideReply,
  lucideSend,
} from '@liveworkspace/icons/lucide';
import { EllipsisTriggerButton } from '@liveworkspace/workbench/components/primitives/EllipsisTriggerButton';
import {
  MenuActionRow,
  MenuGroupSeparator,
  PortalMenu,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import type { Enquiry, EnquiryPlace, EnquiryRow } from '@livesites/api-schema/enquiries';
import { enquiriesApi, type EnquiriesWho } from './enquiries-client';
import { EnquiryPill } from './EnquiryPill';
import { cameInFull, notSentWords, placeWords, replyHref, wholeDate } from './enquiry-words';

const BackGlyph = lucideGlyph(lucideChevronLeft, 18);
const ReplyGlyph = lucideGlyph(lucideReply, 15);
const SendGlyph = lucideGlyph(lucideSend, 16);
const ClockGlyph = lucideGlyph(lucideClock, 16);
const DoneGlyph = lucideGlyph(lucideCircleCheck, 15);
const FailedGlyph = lucideGlyph(lucideCircleAlert, 15);
const WaitGlyph = lucideGlyph(lucideClock, 15);
const InboxGlyph = lucideGlyph(lucideInbox, 18);

const HEADING = 'text-xs font-semibold text-slate-600 dark:text-slate-300';

export function EnquiryDetail({
  who,
  row,
  siteName,
  version,
  onBack,
  onChanged,
  onSendOn,
  onDelete,
}: {
  who: EnquiriesWho;
  row: EnquiryRow;
  siteName: string;
  /** Goes up when it may have changed: it was sent on. */
  version: number;
  /** On a phone, back to the list. */
  onBack: (() => void) | null;
  onChanged: (next: Enquiry) => void;
  onSendOn: (enquiry: Enquiry) => void;
  onDelete: () => void;
}) {
  const [held, setHeld] = useState<Enquiry | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [again, setAgain] = useState(0);
  const [menu, setMenu] = useState(false);
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const { id } = row;
  useEffect(() => {
    const ctl = new AbortController();
    enquiriesApi.one(who, id, ctl.signal).then(
      (enquiry) => {
        if (ctl.signal.aborted) return;
        setHeld(enquiry);
        setFailed(false);
      },
      () => !ctl.signal.aborted && setFailed(true),
    );
    return () => ctl.abort();
  }, [who, id, version, again]);

  const enquiry = held?.id === id ? held : null;
  const shown = enquiry ?? row;
  const waiting = notSentWords(shown);
  const mark = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const next = await enquiriesApi.replied(who, id, shown.repliedAt === null);
      setHeld(next);
      onChanged(next);
    } catch {
      setProblem('Couldn’t save that. Check your connection and try again.');
    }
    setBusy(false);
  };
  const pick = (go: () => void) => () => {
    setMenu(false);
    go();
  };

  return (
    <article aria-labelledby="enquiry-who" className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-start gap-2 border-b border-slate-100 px-4 py-3 sm:px-5 dark:border-slate-800">
        {onBack ? (
          <button
            type="button"
            aria-label="Back to the List"
            onClick={onBack}
            className="-ml-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-slate-600 outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <BackGlyph aria-hidden />
          </button>
        ) : null}
        <div className="min-w-0 flex-1">
          <h3
            id="enquiry-who"
            className="text-[15px] font-semibold text-slate-900 [overflow-wrap:anywhere] dark:text-slate-50"
          >
            {shown.who}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {cameInFull(shown.at)} · The form on {shown.page}
          </p>
          <div className="mt-1.5">
            <EnquiryPill row={shown} />
          </div>
        </div>
        <EllipsisTriggerButton
          ref={setButton}
          size="lg"
          label={`More for ${shown.who}`}
          expanded={menu}
          onClick={() => setMenu((v) => !v)}
        />
        {menu ? (
          <PortalMenu anchor={button} placement="below" onClose={() => setMenu(false)}>
            <MenuActionRow
              plain
              label="Send On"
              icon={<SendGlyph />}
              disabled={!enquiry}
              onClick={pick(() => enquiry && onSendOn(enquiry))}
            />
            <MenuGroupSeparator />
            <MenuActionRow plain label="Delete" icon={<TrashIcon />} onClick={pick(onDelete)} />
          </PortalMenu>
        ) : null}
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-4 sm:px-5">
        {waiting ? (
          <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
            <p className="flex gap-2 text-[13px] font-semibold">
              <span aria-hidden className="mt-px shrink-0">
                <ClockGlyph />
              </span>
              <span>{waiting.why}</span>
            </p>
            <p className="text-xs text-pretty">{waiting.safe}</p>
            <div>
              <Button
                variant="secondary"
                size="xs"
                className="max-sm:min-h-11"
                disabled={!enquiry}
                onClick={() => enquiry && onSendOn(enquiry)}
              >
                Send On
              </Button>
            </div>
          </div>
        ) : null}

        {enquiry ? (
          <dl className="flex flex-col gap-4">
            {enquiry.answers.map((a) => (
              <div key={a.id} className="flex flex-col gap-1">
                <dt className={HEADING}>{a.label}</dt>
                <dd className="whitespace-pre-wrap text-sm leading-relaxed text-slate-900 [overflow-wrap:anywhere] dark:text-slate-100">
                  {a.value || <span className="text-slate-500 dark:text-slate-400">No answer</span>}
                </dd>
              </div>
            ))}
          </dl>
        ) : failed ? (
          <CompactEmptyState
            icon={<InboxGlyph />}
            title="Couldn’t Open This Enquiry"
            description="It is safe."
            action={
              <Button
                variant="secondary"
                size="xs"
                onClick={() => {
                  setFailed(false);
                  setAgain((n) => n + 1);
                }}
              >
                Try Again
              </Button>
            }
          />
        ) : (
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading the enquiry"
            className="flex flex-col gap-5"
          >
            {[0.5, 0.7, 0.9].map((w) => (
              <span key={w} className="flex flex-col gap-2">
                <span className="h-3 w-24 rounded bg-slate-200/80 motion-safe:animate-pulse dark:bg-slate-700/60" />
                <span
                  className="h-4 rounded bg-slate-200/80 motion-safe:animate-pulse dark:bg-slate-700/60"
                  style={{ width: `${w * 100}%` }}
                />
              </span>
            ))}
          </div>
        )}

        {enquiry?.places.length ? (
          <section aria-labelledby="enquiry-places" className="flex flex-col gap-2">
            <h4 id="enquiry-places" className={HEADING}>
              Where It Went
            </h4>
            <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
              {enquiry.places.map((p) => (
                <PlaceRow key={p.key} place={p} />
              ))}
            </ul>
          </section>
        ) : null}
        {enquiry && enquiry.state === 'sent' ? (
          <p className="text-xs text-slate-600 dark:text-slate-300">
            It is deleted by itself on {wholeDate(enquiry.deleteAfter)}.
          </p>
        ) : null}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-3 sm:px-5 dark:border-slate-800">
        {shown.email ? (
          <a
            href={replyHref(shown.email, siteName)}
            className={buttonClassName({ size: 'sm', className: 'max-sm:min-h-11' })}
          >
            <ButtonContent>
              <ReplyGlyph aria-hidden />
              Reply
            </ButtonContent>
          </a>
        ) : null}
        <Button
          variant="secondary"
          size="sm"
          busy={busy}
          onClick={() => void mark()}
          className="max-sm:min-h-11"
        >
          {shown.repliedAt === null ? 'Mark as Replied' : 'Mark as Not Replied'}
        </Button>
        {shown.email ? null : (
          <span className="text-xs text-slate-600 dark:text-slate-300">
            They left no email address.
          </span>
        )}
        {problem ? (
          <p role="alert" className="w-full text-xs text-red-700 dark:text-red-300">
            {problem}
          </p>
        ) : null}
      </footer>
    </article>
  );
}

function PlaceRow({ place }: { place: EnquiryPlace }) {
  const Glyph =
    place.state === 'sent' ? DoneGlyph : place.state === 'failed' ? FailedGlyph : WaitGlyph;
  const tint =
    place.state === 'sent'
      ? 'text-emerald-700 dark:text-emerald-300'
      : place.state === 'failed'
        ? 'text-red-700 dark:text-red-300'
        : 'text-amber-700 dark:text-amber-300';
  return (
    <li className="flex items-start gap-2.5 px-3 py-2.5">
      <span aria-hidden className={`mt-0.5 shrink-0 ${tint}`}>
        <Glyph />
      </span>
      <span className="min-w-0 flex-1 text-[13px]">
        <span className="block font-medium text-slate-900 [overflow-wrap:anywhere] dark:text-slate-100">
          {place.label}
        </span>
        <span className="block text-xs text-slate-600 dark:text-slate-300">
          {placeWords(place)}
        </span>
      </span>
    </li>
  );
}
