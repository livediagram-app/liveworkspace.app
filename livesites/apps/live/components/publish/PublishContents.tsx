'use client';

// What Gets Published (docs/specs/040-publishing/publishing.md "The Publish panel" 5): the pages that go out, and
// what would stop the publish or make the site worse, each with Show Me where it is one element. At most three notes
// show; the rest wait behind Show All.
import { useEffect, useMemo, useState } from 'react';
import { lucideGlyph } from '@livesites/ui';
import {
  lucideCircleCheck,
  lucideCircleX,
  lucideFileText,
  lucideTriangleAlert,
} from '@liveworkspace/icons/lucide';
import type { PublishProblem } from '@livesites/api-schema/publish';
import { useSite } from '@/components/site/useSite';
import {
  openEnquiries,
  readForms,
  useEnquiriesWho,
  useForms,
} from '@/components/enquiries/enquiries-store';
import { ENQUIRIES_WAITING, publishContents } from './publish-checks';
import { closePublish } from './publish-store';
import { PanelHeading, Reveal } from './publish-ui';
import { pagesWords } from './publish-words';

const PagesIcon = lucideGlyph(lucideFileText, 16);
const OkIcon = lucideGlyph(lucideCircleCheck, 16);
const WarnIcon = lucideGlyph(lucideTriangleAlert, 16);
const StopIcon = lucideGlyph(lucideCircleX, 16);

/** Notes shown before Show All. */
const FIRST_NOTES = 3;

/** Whether the site as it is now would be stopped before it is sent (a site with no pages). */
export function usePublishBlocked(): boolean {
  const { site } = useSite();
  return useMemo(
    () => (site ? publishContents(site).notes.some((n) => n.blocking) : false),
    [site],
  );
}

export function PublishContents({
  showMe,
}: {
  showMe: (problem: PublishProblem) => (() => void) | null;
}) {
  const { site } = useSite();
  const who = useEnquiriesWho();
  const { forms } = useForms(who);
  // How many wait is read again each time the panel opens.
  useEffect(() => {
    if (who) void readForms(who);
  }, [who]);
  const contents = useMemo(() => (site ? publishContents(site, forms) : null), [site, forms]);
  const [all, setAll] = useState(false);
  if (!contents) return null;
  const { notes } = contents;
  const first = notes.slice(0, FIRST_NOTES);
  const rest = notes.slice(FIRST_NOTES);
  return (
    <section aria-labelledby="publish-contents" className="flex flex-col gap-2.5">
      <PanelHeading id="publish-contents">What Gets Published</PanelHeading>
      <div className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-3 px-3.5 py-3">
          <span className="text-slate-500 dark:text-slate-400">
            <PagesIcon aria-hidden />
          </span>
          <p className="min-w-0 flex-1 truncate text-sm text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {pagesWords(contents.pages)}
            </span>
            {contents.pages > 0 ? ` · ${contents.pagesLine}` : null}
          </p>
        </div>
        <ul className="flex flex-col">
          {notes.length === 0 ? (
            <li className="flex items-center gap-3 border-t border-slate-100 px-3.5 py-3 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
              <span className="text-emerald-600 dark:text-emerald-400">
                <OkIcon aria-hidden />
              </span>
              Nothing to fix
            </li>
          ) : (
            first.map((n, i) => <Note key={`${n.code}-${i}`} note={n} showMe={showMe} />)
          )}
        </ul>
        {rest.length > 0 ? (
          <>
            <Reveal open={all}>
              <ul className="flex flex-col">
                {rest.map((n, i) => (
                  <Note key={`${n.code}-${i}`} note={n} showMe={showMe} />
                ))}
              </ul>
            </Reveal>
            <button
              type="button"
              aria-expanded={all}
              onClick={() => setAll((v) => !v)}
              className="cursor-pointer border-t border-slate-100 px-3.5 py-2.5 text-left text-sm font-medium text-brand-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 dark:border-slate-700 dark:text-brand-300 dark:hover:bg-slate-800/60"
            >
              {all ? 'Show Fewer' : `Show All ${notes.length}`}
            </button>
          </>
        ) : null}
      </div>
    </section>
  );
}

function Note({
  note,
  showMe,
}: {
  note: PublishProblem;
  showMe: (problem: PublishProblem) => (() => void) | null;
}) {
  const waits = note.code === ENQUIRIES_WAITING;
  const show = waits
    ? () => {
        closePublish();
        openEnquiries({ filter: 'unsent' });
      }
    : showMe(note);
  return (
    <li
      data-publish-note={note.code}
      className="flex items-start gap-3 border-t border-slate-100 px-3.5 py-3 dark:border-slate-700"
    >
      <span
        className={`mt-0.5 shrink-0 ${note.blocking ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`}
      >
        {note.blocking ? <StopIcon aria-hidden /> : <WarnIcon aria-hidden />}
      </span>
      <p className="min-w-0 flex-1 text-sm leading-snug text-slate-700 dark:text-slate-200">
        <span className="sr-only">{note.blocking ? 'Stops the publish: ' : 'Worth a look: '}</span>
        {note.message}
      </p>
      {show ? (
        <button
          type="button"
          onClick={show}
          className="shrink-0 cursor-pointer text-sm font-medium text-brand-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:text-brand-300"
        >
          {waits ? 'See Them' : 'Show Me'}
        </button>
      ) : null}
    </li>
  );
}
