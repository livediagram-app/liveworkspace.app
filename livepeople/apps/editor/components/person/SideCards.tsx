'use client';

import { isOverdue, themeCounts, type ConnectedFile } from '@livepeople/people';
import { BrandMark } from '@liveworkspace/brand';
import { appItemHref } from '@liveworkspace/sites';
import { longDay, monthName, plural, shortDay, shortMonth } from '@/lib/person/dates';
import { actionRing, finished, lastReview, openActions, performance } from '@/lib/person/reading';
import { useConnectedItems } from '@/lib/person/useConnectedItems';
import { ActionRows } from './ActionRows';
import { Bar, Card, CardTitle, Face, FEELINGS, IconBox, Press, Quiet } from './bits';
import { useCan, usePersonPage } from './context';
import * as Icon from './icons';

const SHOWN = 4;

function Ring({ done, all, size = 64 }: { done: number; all: number; size?: number }) {
  const round = 2 * Math.PI * 26;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="shrink-0">
      <circle cx="32" cy="32" r="26" fill="none" strokeWidth="8" className="stroke-own-tint" />
      <circle
        cx="32"
        cy="32"
        r="26"
        fill="none"
        strokeWidth="8"
        strokeLinecap="round"
        transform="rotate(-90 32 32)"
        strokeDasharray={`${all ? (done / all) * round : 0} ${round}`}
        className={`stroke-own-fill ${done ? '' : 'opacity-0'}`}
      />
      <text x="32" y="38" textAnchor="middle" className="fill-ink text-[17px] font-bold">
        {done}
      </text>
    </svg>
  );
}

const openWords = (n: number) => (n === 0 ? 'No Open Actions' : `${plural(n, 'Open Action')}`);

export function ActionsCard() {
  const { person, today, open } = usePersonPage();
  const rows = openActions(person);
  const ring = actionRing(person, today);
  if (rows.length === 0 && ring.all === 0) return null;
  return (
    <Card aria-label="Actions" className="flex flex-col gap-[18px]">
      <div className="flex items-center gap-4">
        <Ring {...ring} />
        <div className="min-w-0">
          <CardTitle>{openWords(rows.length)}</CardTitle>
          <p className="text-sm text-body">
            {`${ring.done} of ${ring.all} finished since ${ring.since}`}
          </p>
        </div>
      </div>
      {rows.length > 0 ? <ActionRows rows={rows.slice(0, SHOWN)} /> : null}
      {rows.length > SHOWN ? (
        <Press look="plain" onClick={() => open({ kind: 'actions' })}>
          {`See All ${rows.length}`}
        </Press>
      ) : null}
    </Card>
  );
}

/** The phone's: one line that opens the list. */
export function ActionsLine() {
  const { person, today, open } = usePersonPage();
  const rows = openActions(person);
  const ring = actionRing(person, today);
  if (rows.length === 0) return null;
  const late = rows.filter(({ action }) => isOverdue(action, today)).length;
  return (
    <button
      type="button"
      onClick={() => open({ kind: 'actions' })}
      className="flex w-full cursor-pointer items-center gap-2.5 rounded-[18px] border border-edge bg-card px-4 py-2.5 text-left shadow-card focus-visible:outline-2 focus-visible:outline-own-ink"
    >
      <Ring {...ring} size={40} />
      <span className="flex-1 text-[15px] font-semibold text-ink">{openWords(rows.length)}</span>
      {late ? (
        <span className="text-sm font-semibold text-bad-ink">{`${late} overdue`}</span>
      ) : null}
      <span className="text-muted">
        <Icon.Forward />
      </span>
    </button>
  );
}

export function PerformanceCard() {
  const { person, open, setView } = usePersonPage();
  const can = useCan();
  const rated = lastReview(person);
  const entries = performance(person).slice(0, 3);
  if (!rated && entries.length === 0) return null;
  return (
    <Card aria-label="Performance" className="flex flex-col gap-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <CardTitle>Performance</CardTitle>
        {rated ? (
          <p className="text-right text-sm font-semibold text-own-ink">{`${rated.rating}, ${rated.word}`}</p>
        ) : null}
      </div>
      {rated ? (
        <div className="flex flex-col gap-2">
          <div aria-hidden className="flex gap-1.5">
            {rated.scale.map((label, i) => (
              <span
                key={label}
                className={`h-2.5 flex-1 rounded-full ${i < rated.rating ? 'bg-own-fill' : 'bg-slate'}`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => setView('performance')}
            className="cursor-pointer self-start rounded text-left text-[13px] text-muted hover:underline"
          >
            {`${rated.review.content.title || 'Review'}, ${monthName(rated.review.content.end)}`}
          </button>
        </div>
      ) : null}
      {entries.length > 0 ? (
        <ul className="flex flex-col gap-3.5">
          {entries.map(({ id, record }) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => open({ kind: 'record', record: 'performance', id })}
                className="flex w-full cursor-pointer items-center gap-[11px] rounded-lg text-left hover:underline focus-visible:outline-2 focus-visible:outline-own-ink"
              >
                <IconBox tint={record.good ? 'good' : 'bad'}>
                  {record.good ? <Icon.Award size={17} /> : <Icon.Flag />}
                </IconBox>
                <span className="min-w-0 flex-1 text-sm font-medium wrap-anywhere text-ink">
                  <span className="sr-only">{record.good ? 'Good: ' : 'Bad: '}</span>
                  {record.title}
                </span>
                <span className="text-[13px] text-muted">{shortMonth(record.date)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {can('review') ? (
        <Press look="plain" onClick={() => open({ kind: 'review' })}>
          <Icon.Star />
          Start a Review
        </Press>
      ) : null}
    </Card>
  );
}

export function ThemesCard() {
  const { person } = usePersonPage();
  const themes = themeCounts(person.records.map((r) => r.record)).slice(0, SHOWN);
  if (themes.length === 0) return null;
  const most = themes[0]!.catchups;
  return (
    <Card aria-label="What keeps coming up" className="flex flex-col gap-3.5">
      <CardTitle>What Keeps Coming Up</CardTitle>
      <ul className="flex flex-col gap-3.5">
        {themes.map(({ theme, catchups }) => (
          <li key={theme} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 font-medium wrap-anywhere text-ink">{theme}</span>
              <span className="shrink-0 text-[13px] text-muted">{plural(catchups, 'catchup')}</span>
            </div>
            <Bar share={catchups / most} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

export const fileHref = ({ app, itemId }: Pick<ConnectedFile, 'app' | 'itemId'>) =>
  appItemHref(app, itemId, window.location.host);

export function FilesCard() {
  const { person, as, open } = usePersonPage();
  const can = useCan();
  const { loaded, byId } = useConnectedItems(person.files, as.who.id !== '');
  if (person.files.length === 0) return null;
  return (
    <Card aria-label="Connected files" className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <CardTitle>Connected Files</CardTitle>
        {can('edit') ? (
          <Press look="text" className="-my-2" onClick={() => open({ kind: 'connect' })}>
            <Icon.Plus />
            Connect
          </Press>
        ) : null}
      </div>
      <ul className="flex flex-col gap-3">
        {person.files.toReversed().map((file) => {
          const item = byId.get(file.itemId);
          const body = (
            <>
              <BrandMark app={file.app} className="size-8 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">
                  {item ? item.title || 'Untitled' : loaded ? 'A File You Can’t Open' : 'Loading…'}
                </span>
                <span className="block truncate text-[13px] text-muted">
                  {`${file.app}, ${longDay(file.addedOn)}`}
                </span>
              </span>
            </>
          );
          return (
            <li key={file.id}>
              {item ? (
                <a
                  href={fileHref(file)}
                  className="flex items-center gap-3 rounded-lg hover:underline focus-visible:outline-2 focus-visible:outline-own-ink"
                >
                  {body}
                </a>
              ) : (
                <div className="flex items-center gap-3">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** How the last six catchups felt, oldest first. */
export function LastSix() {
  const { person, open } = usePersonPage();
  const rows = finished(person)
    .filter((row) => row.record.sentiment)
    .slice(0, 6)
    .toReversed();
  if (rows.length < 2) return null;
  const [before, latest] = [rows.at(-2)!.record, rows.at(-1)!.record];
  const [was, now] = [FEELINGS[before.sentiment!], FEELINGS[latest.sentiment!]];
  return (
    <Card aria-label="Last six catchups" className="flex flex-col gap-4">
      <CardTitle>{rows.length === 6 ? 'Last Six Catchups' : 'Recent Catchups'}</CardTitle>
      <ul className="flex justify-between gap-1">
        {rows.map(({ id, record }) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => open({ kind: 'catchup', id })}
              className="flex cursor-pointer flex-col items-center gap-1.5 rounded-lg px-0.5 text-[13px] text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-own-ink"
            >
              <Face sentiment={record.sentiment!} size={36} />
              {shortDay(record.date)}
            </button>
          </li>
        ))}
      </ul>
      <Quiet>
        {was.word === now.word
          ? `${now.word} again, as it was on ${shortDay(before.date)}.`
          : `${now.word}, after ${was.word} on ${shortDay(before.date)}.`}
      </Quiet>
    </Card>
  );
}
