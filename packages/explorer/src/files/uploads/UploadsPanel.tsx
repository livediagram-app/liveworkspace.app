'use client';

// The uploads panel (one-explorer.md "The uploads panel"): every file added since it last emptied, how far each has got,
// and what went wrong with the ones that were not added. In the corner on a desktop; on a phone a sheet over a dimmed
// page, which a tap makes small again. Made Smaller, it is one line that leaves the page alone.

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { fileGlyph } from '@liveworkspace/files';
import { isOwnerScope } from '@liveworkspace/subscription';
import { formatTierLimit, limitRow, TIER_LIMITS } from '@liveworkspace/subscription';
import { ownerViewOf, UPGRADE_LABEL, useUpgrade } from '@liveworkspace/subscription-ui';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { useOwnerView } from '@liveworkspace/subscription-ui/provider';
import { Portal, Tooltip } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { useIsPhone } from '../../explorer/useViewMode';
import { FOCUS_RING } from '../../ui/classes';
import {
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  TriangleAlertIcon,
  UploadIcon,
} from '../../ui/icons';
import { FileDrawn, FilePlain } from '../FilePicture';
import type { UploadQueue, UploadRow } from './queue';
import { lineOfUpload, summaryOfUploads, type UploadsSummary } from './words';

const ROUND = `relative flex shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 ${FOCUS_RING}`;
const BAR = 'block overflow-hidden bg-slate-200 dark:bg-slate-700';
const FILL =
  'block h-full origin-left bg-slate-700 transition-[width] duration-micro motion-reduce:transition-none dark:bg-slate-200';
const SHADOW = 'shadow-[0_12px_32px_rgb(15_23_42/0.14)] dark:shadow-[0_12px_32px_rgb(2_6_23/0.5)]';
const SURFACE = 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900';
const PRIMARY = `relative touch-target-y h-8 cursor-pointer rounded-md bg-slate-800 px-3 text-xs font-semibold text-white transition hover:bg-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white ${FOCUS_RING}`;
const SECONDARY = `relative touch-target-y h-8 cursor-pointer rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 ${FOCUS_RING}`;

const TONES: Record<UploadsSummary['tone'], string> = {
  going: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  ok: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  bad: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
};
const ToneIcon = ({ tone }: { tone: UploadsSummary['tone'] }) =>
  tone === 'ok' ? (
    <CheckIcon size={18} />
  ) : tone === 'bad' ? (
    <TriangleAlertIcon size={18} />
  ) : (
    <UploadIcon size={18} />
  );

export function UploadsPanel({
  queue,
  onManageFiles,
  floor,
}: {
  queue: UploadQueue;
  /** Goes to where a space's files are deleted. */
  onManageFiles?: (teamId: string | null) => void;
  /** How tall the page's own bar at its foot is, to stand on; `--explorer-floor` where it was mounted when left out. */
  floor?: string;
}) {
  const uploads = useSyncExternalStore(queue.subscribe, queue.snapshot, queue.snapshot);
  const { rows, active } = uploads;
  const phone = useIsPhone();
  const [small, setSmall] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const summary = summaryOfUploads(uploads);
  const shown = rows.length > 0;

  // Opened in full again for the next files, and for anything that went wrong while it was small.
  const [was, setWas] = useState({ shown, tone: summary.tone });
  if (was.shown !== shown || was.tone !== summary.tone) {
    setWas({ shown, tone: summary.tone });
    if (!shown) setLeaving(false);
    if (!was.shown || summary.tone === 'bad') setSmall(false);
  }
  if (leaving && !active) setLeaving(false);

  // It is drawn over the page from its body, where the bar's height is not known: read where it was mounted.
  const here = useRef<HTMLSpanElement>(null);
  const [measured, setMeasured] = useState('0px');
  useLayoutEffect(() => {
    const own = here.current;
    if (own)
      setMeasured(getComputedStyle(own).getPropertyValue('--explorer-floor').trim() || '0px');
  }, []);
  const stand = { '--uploads-floor': floor ?? measured } as CSSProperties;

  useEffect(() => {
    if (!active) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [active]);

  // Said once as they start and once as they end, never for each step between.
  const said = shown
    ? `${summary.title}. ${active ? summary.sub.split(' · ')[0] : summary.sub}.`
    : '';

  const makeSmaller = (
    <Tooltip label="Make Smaller">
      <button
        type="button"
        aria-label="Make Smaller"
        onClick={() => setSmall(true)}
        className={`size-9 ${ROUND}`}
      >
        <ChevronDownIcon size={18} />
      </button>
    </Tooltip>
  );
  return (
    <>
      <span ref={here} hidden />
      <Portal>
        <span role="status" className="sr-only">
          {said}
        </span>
        {!shown ? null : small ? (
          <section
            aria-label="Uploads"
            data-uploads="small"
            style={stand}
            className={`fixed right-3 bottom-[calc(var(--uploads-floor)+0.75rem)] z-[calc(var(--z-modal)-1)] flex w-[min(380px,calc(100vw-1.5rem))] items-center gap-3 rounded-full border py-2 pl-2 pr-2.5 sm:right-6 ${SURFACE} ${SHADOW}`}
          >
            <span
              className={`flex size-9 shrink-0 items-center justify-center rounded-full ${TONES[summary.tone]}`}
            >
              <ToneIcon tone={summary.tone} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-slate-900 dark:text-slate-50">
                {summary.title}
              </span>
              {summary.percent === null ? null : (
                <span aria-hidden className={`mt-1.5 h-1 rounded-full ${BAR}`}>
                  <span
                    className={`rounded-full ${FILL}`}
                    style={{ width: `${summary.percent}%` }}
                  />
                </span>
              )}
            </span>
            {summary.percent === null ? null : (
              <span className="text-xs tabular-nums text-slate-600 dark:text-slate-300">
                {`${summary.percent}%`}
              </span>
            )}
            <Tooltip label="Show Uploads">
              <button
                type="button"
                aria-label="Show Uploads"
                onClick={() => setSmall(false)}
                className={`size-8 ${ROUND}`}
              >
                <span className="rotate-180">
                  <ChevronDownIcon size={17} />
                </span>
              </button>
            </Tooltip>
          </section>
        ) : (
          <>
            {phone ? (
              <div
                aria-hidden
                data-uploads-scrim=""
                onClick={() => setSmall(true)}
                className="fixed inset-0 z-[calc(var(--z-modal)-1)] bg-slate-950/35 motion-safe:animate-fade-in dark:bg-slate-950/60"
              />
            ) : null}
            <section
              aria-label="Uploads"
              data-uploads={phone ? 'sheet' : 'corner'}
              style={stand}
              className={`fixed z-[calc(var(--z-modal)-1)] flex flex-col overflow-hidden ${SURFACE} ${
                phone
                  ? 'inset-x-0 bottom-0 max-h-[85dvh] animate-sheet-up rounded-t-[18px] border-t pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-8px_40px_-12px_rgb(0_0_0/0.25)] motion-reduce:animate-fade-in'
                  : `right-6 bottom-[calc(var(--uploads-floor)+1.5rem)] max-h-[min(34rem,calc(100dvh-10rem))] w-[380px] animate-fade-in rounded-2xl border ${SHADOW}`
              }`}
            >
              {phone ? (
                <span
                  aria-hidden
                  className="mt-2.5 h-1 w-9 shrink-0 self-center rounded-full bg-slate-200 dark:bg-slate-700"
                />
              ) : null}
              <header className="flex shrink-0 items-center gap-3 py-3 pl-4 pr-2.5">
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-full ${TONES[summary.tone]}`}
                >
                  <ToneIcon tone={summary.tone} />
                </span>
                <span className="min-w-0 flex-1">
                  <h2 className="m-0 truncate text-sm leading-5 font-semibold text-slate-900 dark:text-slate-50">
                    {summary.title}
                  </h2>
                  <span className="block truncate text-xs text-slate-600 dark:text-slate-400">
                    {summary.sub}
                  </span>
                </span>
                {makeSmaller}
                <Tooltip label="Close">
                  <button
                    type="button"
                    aria-label="Close"
                    onClick={() => (active ? setLeaving(true) : queue.clear())}
                    className={`size-9 ${ROUND}`}
                  >
                    <CloseIcon size={17} />
                  </button>
                </Tooltip>
              </header>
              {summary.percent === null ? (
                <span aria-hidden className="block h-px shrink-0 bg-slate-200 dark:bg-slate-700" />
              ) : (
                <span
                  role="progressbar"
                  aria-label="All uploads"
                  aria-valuenow={summary.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className={`h-1 shrink-0 ${BAR}`}
                >
                  <span className={FILL} style={{ width: `${summary.percent}%` }} />
                </span>
              )}
              <ul className="scrollbar-slim m-0 flex min-h-0 list-none flex-col overflow-y-auto overscroll-contain p-0 py-1.5">
                {rows.map((row) => (
                  <Row key={row.id} row={row} queue={queue} />
                ))}
              </ul>
              {leaving ? (
                <Notice
                  title={`Stop ${rows.filter((r) => r.state === 'waiting' || r.state === 'sending').length === 1 ? 'This Upload' : 'These Uploads'}?`}
                  text="Files already added stay in the folder."
                >
                  <button type="button" autoFocus onClick={() => queue.clear()} className={PRIMARY}>
                    Stop Uploads
                  </button>
                  <button type="button" onClick={() => setLeaving(false)} className={SECONDARY}>
                    Keep Going
                  </button>
                </Notice>
              ) : null}
              <FullNotice
                rows={rows}
                onManageFiles={
                  onManageFiles &&
                  ((teamId) => {
                    // A phone's sheet covers the files it leads to.
                    if (phone) setSmall(true);
                    onManageFiles(teamId);
                  })
                }
              />
            </section>
          </>
        )}
      </Portal>
    </>
  );
}

function Row({ row, queue }: { row: UploadRow; queue: UploadQueue }) {
  const glyph = fileGlyph(row.name, row.group);
  const bad = row.state === 'failed' || row.state === 'too_large' || row.state === 'full';
  return (
    <li data-upload={row.state} className="flex shrink-0 items-center gap-3 px-4 py-2.5">
      <span
        aria-hidden
        className={`@container h-10 w-[52px] shrink-0 overflow-hidden rounded-md ring-1 ring-slate-900/10 dark:ring-white/10 ${bad || row.state === 'waiting' ? 'opacity-60' : ''}`}
      >
        {row.picture ? (
          <FileDrawn glyph={glyph}>
            <img src={row.picture} alt="" className="size-full object-cover object-top" />
          </FileDrawn>
        ) : (
          <FilePlain name={row.name} glyph={glyph} />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] leading-[18px] font-semibold text-slate-900 dark:text-slate-50">
          <bdi>{row.name}</bdi>
        </span>
        <span
          className={`block text-xs leading-4 tabular-nums ${bad ? 'text-rose-700 dark:text-rose-300' : 'text-slate-600 dark:text-slate-400'}`}
        >
          {lineOfUpload(row)}
        </span>
        {row.state === 'sending' ? (
          <span aria-hidden className={`mt-1.5 h-1 rounded-full ${BAR}`}>
            <span
              className={`rounded-full ${FILL}`}
              style={{ width: `${row.size > 0 ? (row.sent / row.size) * 100 : 0}%` }}
            />
          </span>
        ) : null}
      </span>
      {row.state === 'done' ? (
        <span
          role="img"
          aria-label="Added"
          className="flex size-8 shrink-0 items-center justify-center text-emerald-600 dark:text-emerald-400"
        >
          <CheckIcon size={18} />
        </span>
      ) : row.state === 'sending' || row.state === 'waiting' ? (
        <Tooltip label="Stop">
          <button
            type="button"
            aria-label={`Stop ${row.name}`}
            onClick={() => queue.stop(row.id)}
            className={`touch-target size-8 ${ROUND}`}
          >
            <CloseIcon size={15} />
          </button>
        </Tooltip>
      ) : row.retry ? (
        <button
          type="button"
          aria-label={`Try Again: ${row.name}`}
          onClick={() => queue.retry(row.id)}
          className={`relative touch-target-y h-8 shrink-0 cursor-pointer rounded-lg px-2.5 text-[13px] font-semibold text-slate-800 ring-1 ring-slate-300 transition hover:bg-slate-50 dark:text-slate-100 dark:ring-slate-600 dark:hover:bg-slate-800 ${FOCUS_RING}`}
        >
          Try Again
        </button>
      ) : null}
    </li>
  );
}

function Notice({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div role="group" aria-label={title} className="mx-3 mb-3 shrink-0">
      <Callout tone="warning" size="md" title={title}>
        <p className="m-0 text-pretty">{text}</p>
        {children ? <div className="mt-2.5 mb-1 flex flex-wrap gap-2">{children}</div> : null}
      </Callout>
    </div>
  );
}

/** File Storage met its limit: nothing already kept is lost, and the ways on. Pro is offered only to somebody who can take
 *  it for the space whose storage it is, and only while there is a Pro. */
function FullNotice({
  rows,
  onManageFiles,
}: {
  rows: readonly UploadRow[];
  onManageFiles?: (teamId: string | null) => void;
}) {
  const full = rows.find((r) => r.state === 'full');
  const owner = full?.owner && isOwnerScope(full.owner) ? full.owner : null;
  const view = ownerViewOf(useOwnerView(owner));
  const upgrade = useUpgrade();
  if (!full) return null;
  const action = proOn() ? (view?.action ?? 'none') : 'none';
  const target = { owner, limit: 'imageStorageBytes' as const };
  const storesMore =
    action === 'upgrade' &&
    view !== null &&
    (view.limits?.imageStorageBytes ?? 0) < (TIER_LIMITS.pro.imageStorageBytes ?? Infinity);
  return (
    <Notice
      title="File Storage Is Full"
      text={
        storesMore
          ? `Your files are all safe. Delete some to upload more, or get ${formatTierLimit(limitRow('imageStorageBytes'), 'pro')} with Pro.`
          : 'Your files are all safe. Delete some to upload more.'
      }
    >
      {storesMore ? (
        <button type="button" onClick={() => upgrade.openUpgrade(target)} className={PRIMARY}>
          {UPGRADE_LABEL}
        </button>
      ) : action === 'ask_admin' ? (
        <button type="button" onClick={() => upgrade.openAskAdmin(target)} className={PRIMARY}>
          Ask an Admin
        </button>
      ) : null}
      {onManageFiles ? (
        <button
          type="button"
          onClick={() => onManageFiles(full.place.teamId)}
          className={SECONDARY}
        >
          Manage Files
        </button>
      ) : null}
    </Notice>
  );
}
