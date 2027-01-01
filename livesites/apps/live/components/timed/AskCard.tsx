'use client';
// Words from outside the site, before anyone has said yes (docs/specs/040-publishing/timed-changes.md "Words from
// outside"): what is live now and what it would become, exactly, with Don't Use and Put Live; and afterwards, what was
// said.
import { Button } from '@livesites/ui';
import { useMinuteClock } from '@liveworkspace/automations-ui/screen-clock';
import type { TimedAsk, TimedPartView } from '@livesites/api-schema/publish';
import { ActionError } from '@/components/publish/publish-ui';
import { usePublishAction } from '@/components/publish/usePublishAction';
import { momentWords } from '@/components/shortcuts/shortcut-words';
import { answerAsk } from './timed-client';
import { partNow } from './timed-words';

const wasWords = (p: TimedPartView): string =>
  p.kind === 'notice' ? 'No notice' : typeof p.was === 'string' ? p.was : 'As it is on the page';

function saidWords(ask: TimedAsk, now: number): string {
  const when = ask.saidAt ? momentWords(ask.saidAt, now) : '';
  const by = ask.by ? ` by ${ask.by}` : '';
  switch (ask.state) {
    case 'live':
      return `Put live ${when}${by}`;
    case 'unused':
      return `Not used${by}`;
    case 'dropped':
      return 'Dropped after 7 days, as nobody said yes';
    default:
      return 'It changed again, so the newer words are asked about instead';
  }
}

export function AskCard({ ask, can }: { ask: TimedAsk; can: boolean }) {
  const now = useMinuteClock();
  const action = usePublishAction();
  const waiting = ask.state === 'waiting';
  // One turned down, or that nobody got to, can still be put live.
  const late = ask.state === 'unused' || ask.state === 'dropped';
  // Once answered, the left side is what was there when it was asked, not what is live now.
  const words =
    ask.state === 'live'
      ? { was: 'Before', now: 'Put live' }
      : waiting || late
        ? { was: 'Live now', now: 'Would become' }
        : { was: 'Before', now: 'Asked for' };
  return (
    <div
      data-timed-ask={ask.state}
      className={`rounded-xl border p-3.5 ${
        waiting
          ? 'border-amber-300 bg-amber-50 dark:border-amber-700/70 dark:bg-amber-950/30'
          : 'border-slate-200 dark:border-slate-700'
      }`}
    >
      <p className="text-[13px] font-semibold leading-5 text-pretty text-slate-900 dark:text-slate-50">
        {waiting ? 'Check these words before visitors see them' : saidWords(ask, now)}
      </p>
      <p className="text-xs text-slate-700 dark:text-slate-300">
        {ask.name}
        {waiting ? `. Asked ${momentWords(ask.at, now)}.` : ''}
        {waiting && ask.again ? ' The newest in place of ones asked before.' : ''}
      </p>
      <dl className="mt-2.5 flex flex-col gap-2.5">
        {ask.parts.map((p) => (
          <div key={p.key} className="grid gap-x-3 gap-y-1 text-xs sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-slate-600 dark:text-slate-300">{words.was}</dt>
              <dd className="break-words text-slate-800 dark:text-slate-100">{wasWords(p)}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-slate-600 dark:text-slate-300">{words.now}</dt>
              <dd className="break-words font-semibold text-slate-900 dark:text-slate-50">
                {partNow(p)}
              </dd>
            </div>
          </div>
        ))}
      </dl>
      {can && (waiting || late) ? (
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          {waiting ? (
            <Button
              size="sm"
              variant="secondary"
              busy={action.busy === 'no'}
              disabled={action.busy !== null}
              onClick={() => void action.run('no', answerAsk(ask.id, 'no'))}
            >
              Don’t Use
            </Button>
          ) : null}
          <Button
            size="sm"
            variant={waiting ? 'primary' : 'secondary'}
            busy={action.busy === 'live'}
            disabled={action.busy !== null}
            onClick={() => void action.run('live', answerAsk(ask.id, 'live'))}
          >
            {waiting ? 'Put Live' : 'Put Live Anyway'}
          </Button>
        </div>
      ) : null}
      {action.error ? <ActionError message={action.error.message} className="mt-2" /> : null}
    </div>
  );
}
