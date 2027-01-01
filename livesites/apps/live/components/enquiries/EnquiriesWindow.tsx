'use client';
// Enquiries (docs/specs/040-publishing/enquiries.md "Enquiries, the window"): every answer to the site's forms, kept
// whether or not it was sent. The list on the left and one enquiry on the right; on a phone, one then the other. Loaded
// as it is first opened.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button, Select, lucideGlyph } from '@livesites/ui';
import { CompactEmptyState, useMediaQuery } from '@liveworkspace/ui';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { useMinuteClock } from '@liveworkspace/automations-ui/screen-clock';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { downloadBlob } from '@liveworkspace/ui/download-blob';
import {
  lucideCircleAlert,
  lucideCircleCheck,
  lucideInbox,
  lucideSearch,
} from '@liveworkspace/icons/lucide';
import {
  ENQUIRY_SENT_KEPT_DAYS,
  ENQUIRY_UNSENT_KEPT_DAYS,
  type Enquiry,
  type EnquiryFilter,
  type EnquiryRow,
} from '@livesites/api-schema/enquiries';
import { isContactForm } from '@livesites/design/site';
import { ConfirmDialog } from '@liveworkspace/workbench/components/dialogs/ConfirmDialog';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { SearchInput } from '@liveworkspace/workbench/components/primitives/SearchInput';
import { SegmentedRadio } from '@liveworkspace/workbench/components/primitives/SegmentedRadio';
import { useToast } from '@liveworkspace/workbench/hooks/ui/useToast';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { track } from '@/lib/telemetry';
import { setSiteEditor } from '../site/site-editor-store';
import { useGlideToSection } from '../site/useGlideToSection';
import { useSite } from '../site/useSite';
import { enquiriesApi, type EnquiriesWho } from './enquiries-client';
import { enquiriesHeroArt } from './EnquiriesHeroArt';
import { readForms, useForms, type EnquiriesOpen } from './enquiries-store';
import { EnquiryDetail } from './EnquiryDetail';
import { EnquiryPill } from './EnquiryPill';
import { cameAt, count } from './enquiry-words';
import { SendOnDialog, type SendOnAsk } from './SendOnDialog';
import { useEnquiries, type EnquiriesList } from './use-enquiries';

const InboxGlyph = lucideGlyph(lucideInbox, 18);
const SearchGlyph = lucideGlyph(lucideSearch, 18);
const DoneGlyph = lucideGlyph(lucideCircleCheck, 18);
const AlertGlyph = lucideGlyph(lucideCircleAlert, 18);

const FILTERS: readonly { id: EnquiryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unsent', label: 'Not Sent' },
  { id: 'unreplied', label: 'Not Replied' },
];

export function EnquiriesWindow({
  who,
  start,
  onClose,
}: {
  who: EnquiriesWho;
  start: EnquiriesOpen;
  onClose: () => void;
}) {
  const titleId = useId();
  const toast = useToast();
  const { site } = useSite();
  const glideTo = useGlideToSection();
  const phone = !useMediaQuery('(min-width: 768px)');
  const [filter, setFilter] = useState<EnquiryFilter>(start.filter ?? 'all');
  const [form, setForm] = useState(start.form ?? '');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [asked, setAsked] = useState<SendOnAsk | null>(null);
  const [deleting, setDeleting] = useState<EnquiryRow | null>(null);
  const [removing, setRemoving] = useState(false);
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const list = useEnquiries(who, { filter, form, q });
  const { forms } = useForms(who);
  const { rows, counts } = list;

  // On a wide screen the first is open to begin with; on a phone the list is.
  const open = rows.find((r) => r.id === picked) ?? (phone ? null : (rows[0] ?? null));
  // Back from one on a phone, focus goes to its row again.
  const listRef = useRef<HTMLDivElement>(null);
  const left = useRef<string | null>(null);
  useEffect(() => {
    if (picked || !left.current) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-enquiry="${CSS.escape(left.current)}"]`)
      ?.focus();
    left.current = null;
  }, [picked]);

  // Send 3 On, from the form's settings: asked once, when how many there are is known.
  const [wants, setWants] = useState(start.send === true);
  if (wants && list.status === 'ready' && forms.length > 0) {
    setWants(false);
    if (counts.unsent > 0) setAsked({ count: counts.unsent, ...(form ? { form } : {}) });
  }

  const firstForm = site?.sections.find((s) => isContactForm(site, s)) ?? null;
  const showForm = () => {
    if (!firstForm) return;
    onClose();
    setSiteEditor({
      view: 'pages',
      pageId: firstForm.pageId,
      selection: { sectionId: firstForm.id },
    });
    glideTo(firstForm.id);
  };
  const sendFrom = (enquiry: Enquiry) =>
    setAsked({
      count: 1,
      ids: [enquiry.id],
      form: enquiry.section,
      reached: enquiry.places.filter((p) => p.state === 'sent').map((p) => p.key),
    });
  const changed = () => {
    list.reload();
    setVersion((v) => v + 1);
    void readForms(who);
  };
  const remove = async () => {
    if (!deleting) return;
    setRemoving(true);
    try {
      await enquiriesApi.remove(who, deleting.id);
      list.drop(deleting.id);
      setPicked(null);
      changed();
      toast.success('Enquiry deleted');
    } catch {
      toast.error('Couldn’t delete it. Check your connection and try again.');
    }
    setRemoving(false);
    setDeleting(null);
  };
  const download = async () => {
    setSaving(true);
    try {
      downloadBlob(await enquiriesApi.csv(who), 'enquiries.csv');
      track('Document', 'Exported', 'Enquiries');
    } catch {
      toast.error('Couldn’t download them. Check your connection and try again.');
    }
    setSaving(false);
  };
  const askedForms = asked?.form
    ? forms.filter((f) => f.section === asked.form)
    : forms.filter((f) => f.unsent > 0);

  // With nothing kept at all there is nothing to open beside the list.
  const bare = list.status === 'ready' && counts.all === 0 && !q.trim();
  const all = (
    <div
      ref={listRef}
      className={`flex min-h-0 flex-col border-slate-200 dark:border-slate-800 ${
        bare ? 'flex-1' : 'md:w-[23rem] md:shrink-0 md:border-r'
      } ${phone && open ? 'hidden' : 'max-md:flex-1'}`}
    >
      <div
        className={`flex flex-col gap-2 border-b border-slate-100 p-3 dark:border-slate-800 ${bare ? 'hidden' : ''}`}
      >
        <SegmentedRadio
          label="Show"
          options={FILTERS}
          value={filter}
          onChange={(next) => {
            setFilter(next);
            setPicked(null);
          }}
          size={phone ? 'lg' : 'md'}
          className="w-full [&>*]:flex-1"
        />
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="Search enquiries"
              ariaLabel="Search enquiries"
              clearAriaLabel="Clear Search"
              clearDescription="Show every enquiry again."
              size={phone ? 'lg' : 'row'}
            />
          </div>
          {list.forms.length > 1 || (form && forms.length > 1) ? (
            <Select
              aria-label="Form"
              value={form}
              onChange={(e) => {
                setForm(e.currentTarget.value);
                setPicked(null);
              }}
              className="w-32 shrink-0"
              selectClassName={`w-full text-[13px] ${phone ? 'h-10' : 'h-8'}`}
            >
              <option value="">All Forms</option>
              {form && !list.forms.some((f) => f.section === form) ? (
                <option value={form}>
                  {forms.find((f) => f.section === form)?.page ?? 'This Form'}
                </option>
              ) : null}
              {list.forms.map((f) => (
                <option key={f.section} value={f.section}>
                  {f.page}
                </option>
              ))}
            </Select>
          ) : null}
        </div>
        {filter === 'unsent' && counts.unsent > 0 && !q.trim() && forms.length > 0 ? (
          <Button
            variant="secondary"
            size="xs"
            className="w-full max-sm:min-h-11"
            onClick={() => setAsked({ count: counts.unsent, ...(form ? { form } : {}) })}
          >
            {counts.unsent === 1
              ? 'Send It On'
              : `Send All ${counts.unsent.toLocaleString('en')} On`}
          </Button>
        ) : null}
      </div>
      <Rows
        list={list}
        openId={open?.id ?? null}
        current={!phone}
        onOpen={setPicked}
        empty={
          q.trim() ? (
            <CompactEmptyState
              role="status"
              icon={<SearchGlyph />}
              title={`No Enquiry Matches “${cutText(q.trim(), 40)}”`}
              description="Try another word they may have written."
              action={
                <Button variant="secondary" size="xs" onClick={() => setQ('')}>
                  Clear Search
                </Button>
              }
            />
          ) : filter !== 'all' && counts.all > 0 ? (
            <CompactEmptyState
              role="status"
              icon={<DoneGlyph />}
              title={
                filter === 'unsent'
                  ? 'Every Enquiry Was Sent'
                  : 'Every Enquiry Is Marked as Replied'
              }
              description={
                filter === 'unsent' ? 'Nothing is waiting.' : 'Nobody is waiting for an answer.'
              }
              action={
                <Button variant="secondary" size="xs" onClick={() => setFilter('all')}>
                  {`See All ${counts.all.toLocaleString('en')}`}
                </Button>
              }
            />
          ) : (
            <CompactEmptyState
              icon={<InboxGlyph />}
              title="No Enquiries Yet"
              description={
                firstForm
                  ? 'When someone sends your form, what they wrote is kept here.'
                  : 'Add a Contact section, and what visitors send with it is kept here.'
              }
              action={
                firstForm ? (
                  <Button variant="secondary" size="xs" onClick={showForm}>
                    Show the Form
                  </Button>
                ) : undefined
              }
            />
          )
        }
      />
    </div>
  );

  return (
    <>
      <Dialog
        open
        modal
        size="3xl"
        phoneSheet={false}
        // Not on a filter: with nothing kept the filters are put away, and would take the focus with them.
        initialFocus="container"
        titleId={titleId}
        // Escape on a phone goes back to the list first.
        beforeClose={() => {
          if (!phone || !picked) return true;
          left.current = picked;
          setPicked(null);
          return false;
        }}
        onClose={onClose}
        className="h-[min(46rem,calc(100dvh-2rem))] max-h-none overflow-hidden"
      >
        <HeroDialogHeader
          art={enquiriesHeroArt}
          titleId={titleId}
          title="Enquiries"
          subtitle={
            // A phone's header holds two short lines beside the close.
            <>
              <span className="sm:hidden">Every answer to this site’s forms.</span>
              <span className="max-sm:hidden">
                Every answer to this site’s forms, kept here whether or not it was sent.
              </span>
            </>
          }
          help={<HelpArticleLink article="enquiries" variant="header" />}
          onClose={onClose}
        />
        <div className="flex min-h-0 flex-1">
          {all}
          {open ? (
            <EnquiryDetail
              key={open.id}
              who={who}
              row={open}
              siteName={site?.settings.name ?? ''}
              version={version}
              onBack={
                phone
                  ? () => {
                      left.current = open.id;
                      setPicked(null);
                    }
                  : null
              }
              onChanged={list.put}
              onSendOn={sendFrom}
              onDelete={() => setDeleting(open)}
            />
          ) : phone || bare ? null : (
            <div className="flex-1 bg-slate-50/60 dark:bg-slate-950/20" />
          )}
        </div>
        {phone && open ? null : (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-slate-100 px-4 py-2.5 dark:border-slate-800">
            <p className="min-w-0 flex-1 basis-64 text-xs text-pretty text-slate-600 dark:text-slate-300">
              {`Sent answers are deleted after ${ENQUIRY_SENT_KEPT_DAYS} days, unsent ones after ${ENQUIRY_UNSENT_KEPT_DAYS}. Only people who can edit the whole site see them.`}
            </p>
            {counts.all > 0 ? (
              <Button
                variant="secondary"
                size="xs"
                busy={saving}
                className="max-sm:min-h-11"
                onClick={() => void download()}
              >
                Download as CSV
              </Button>
            ) : null}
          </div>
        )}
      </Dialog>
      {asked ? (
        <SendOnDialog
          who={who}
          ask={asked}
          forms={askedForms}
          onDone={(sent) => {
            changed();
            toast.success(`Sent ${count(sent, 'enquiry', 'enquiries')} on`);
          }}
          onClose={() => setAsked(null)}
        />
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete This Enquiry?"
        message={`What ${deleting?.who ?? 'they'} wrote is gone for good. It stays anywhere it was sent.`}
        confirmLabel="Delete Enquiry"
        busy={removing}
        focusCancel
        onConfirm={() => void remove()}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}

function Rows({
  list,
  openId,
  current,
  empty,
  onOpen,
}: {
  list: EnquiriesList;
  openId: string | null;
  /** The open one is marked: both are on screen. */
  current: boolean;
  empty: ReactNode;
  onOpen: (id: string) => void;
}) {
  const now = useMinuteClock();
  if (list.status === 'failed')
    return (
      <div className="grid min-h-0 flex-1 place-items-center overflow-y-auto p-4">
        <CompactEmptyState
          role="status"
          icon={<AlertGlyph />}
          title="Couldn’t Open Enquiries"
          description="They are safe."
          action={
            <Button variant="secondary" size="xs" onClick={list.reload}>
              Try Again
            </Button>
          }
        />
      </div>
    );
  if (list.rows.length === 0)
    return list.status === 'loading' ? (
      <LoadingRows />
    ) : (
      <div className="grid min-h-0 flex-1 place-items-center overflow-y-auto p-4">{empty}</div>
    );
  return (
    <div
      aria-busy={list.status === 'loading' || undefined}
      className={`min-h-0 flex-1 overflow-y-auto transition-opacity ${list.status === 'loading' ? 'opacity-60' : ''}`}
    >
      <ul className="flex flex-col">
        {list.rows.map((row) => (
          <li key={row.id} className="border-b border-slate-100 dark:border-slate-800">
            <button
              type="button"
              data-enquiry={row.id}
              aria-current={current && row.id === openId ? 'true' : undefined}
              onClick={() => onOpen(row.id)}
              className="flex w-full cursor-pointer flex-col gap-1 px-4 py-3 text-left outline-none transition-colors [contain-intrinsic-size:auto_5.5rem] [content-visibility:auto] hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 active:bg-slate-100 aria-[current]:bg-brand-50 dark:hover:bg-slate-800/60 dark:active:bg-slate-800 dark:aria-[current]:bg-brand-500/15"
            >
              <span className="flex items-baseline gap-2">
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-slate-900 dark:text-slate-50">
                  {row.who}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-slate-600 dark:text-slate-300">
                  {cameAt(row.at, now)}
                </span>
              </span>
              <span className="line-clamp-1 text-[13px] text-slate-700 [overflow-wrap:anywhere] dark:text-slate-200">
                {row.start}
              </span>
              <span className="flex items-center gap-2">
                <EnquiryPill row={row} />
                <span className="min-w-0 truncate text-xs text-slate-600 dark:text-slate-300">
                  {row.page}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {list.more ? (
        <div className="p-3">
          <Button
            variant="secondary"
            size="xs"
            busy={list.fetching}
            className="w-full max-sm:min-h-11"
            onClick={list.next}
          >
            {list.moreFailed ? 'Couldn’t Load More. Try Again' : 'Show More'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

// The list's own shape while it loads.
function LoadingRows() {
  const bar = 'rounded bg-slate-200/80 motion-safe:animate-pulse dark:bg-slate-700/60';
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading enquiries"
      className="min-h-0 flex-1 overflow-hidden"
    >
      {[0.42, 0.55, 0.36, 0.48, 0.4].map((w) => (
        <div
          key={w}
          className="flex flex-col gap-2.5 border-b border-slate-100 px-4 py-3.5 dark:border-slate-800"
        >
          <span className="flex justify-between">
            <span className={`h-3.5 ${bar}`} style={{ width: `${w * 100}%` }} />
            <span className={`h-3 w-9 ${bar}`} />
          </span>
          <span className={`h-3 w-5/6 ${bar}`} />
          <span className={`h-4 w-20 rounded-full ${bar}`} />
        </div>
      ))}
    </div>
  );
}
