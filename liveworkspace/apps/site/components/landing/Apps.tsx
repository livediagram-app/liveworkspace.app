import { lucideGlyph } from '@livediagram/ui';
import { lucideCheck } from '@liveworkspace/icons/lucide';
import { TOURS } from '@liveworkspace/marketing-site/lib/tours';
import type { ReactNode } from 'react';
import { listedApps } from '@/lib/apps';
import { AppLogo } from './AppLogo';
import { AppTour, type AppTourSite } from './AppTour';
import { TimelineScene as PeopleScene } from '@livemanage/ui/scene/timeline';
import { SiteScene } from './SiteScene';

const CheckIcon = lucideGlyph(lucideCheck, 16);

// What each app's tour shows, in a line: its preview's description, for screen readers and the page's Markdown.
const LABELS: Record<AppTourSite, string> = {
  livediagram:
    'The livediagram tour: a system diagram from a template, shapes drawn with a click and with the Shape Pen, ready-made org charts, twelve looks, slides and walkthroughs from the canvas, and a team editing together, live',
  liveplanner:
    'The liveplanner tour: a plan described into being, cards with checklists and custom fields, a stand-up, a timeline, sheets, forms and dashboards, and rules that move the work',
  livedocuments:
    'The livedocuments tour: a slide deck from a template and from a description, a new look in one click, builds, Word files brought in, presenting with notes beside you, and export',
  livedesign:
    'The livedesign tour: a logo from a template, wireframes you click through, Inspect, photos in every size, and 3D models with finishes, ready to print',
  livehuddle:
    'The livehuddle tour: picking a Space, a living town, making your character, walking up to talk, a plan on the wall, the stage, games at the table, building your own Space and the call summed up by AI',
  liveknowledge:
    'The liveknowledge tour: a team handbook set up in a sentence and brought in from Notion, pages written together, page health, required reading, and answers from the pages for people and AI tools',
};

// An app whose tour is not cut yet shows a drawing of its work in the tour's place, until it is.
export const SCENES: Partial<Record<string, ReactNode>> = {
  livesites: <SiteScene />,
  livemanage: <PeopleScene />,
};

const hasTour = (name: string): name is AppTourSite => name in TOURS;

// The apps (liveworkspace/docs/specs/010-site/site.md "The front door"): one section each, in the shared order,
// with its own logo, what it is for, three things it does, its tour, and the way in.
// Each says it signs in with the liveworkspace account: the thread between them.
export function Apps() {
  return (
    <section id="apps" className="scroll-mt-20">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28">
        <p className="text-sm font-semibold tracking-[.18em] text-slate-500 uppercase dark:text-slate-400">
          The apps
        </p>
        <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
          Each app built for one kind of work.
        </h2>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600 dark:text-slate-300">
          Use one, or move between them as the work moves on. They look alike, work alike, and know
          who you are.
        </p>

        <div className="mt-14 flex flex-col gap-8 sm:gap-10">
          {listedApps('elsewhere').map((app, i) => {
            const site = app.name;
            const mirrored = i % 2 === 1;
            return (
              <article
                key={app.id}
                id={app.name}
                className="relative scroll-mt-24 overflow-hidden rounded-[2rem] border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70"
              >
                <div
                  aria-hidden
                  className="absolute inset-0 opacity-70 dark:opacity-40"
                  style={{
                    background: `radial-gradient(60% 80% at ${i % 2 ? '0% 100%' : '100% 0%'}, ${app.accent}26, transparent 70%)`,
                  }}
                />
                <div
                  className={`relative flex flex-col p-6 sm:p-10 lg:grid lg:grid-rows-[auto_2.75rem_auto] lg:gap-x-14 lg:p-14 ${i % 2 ? 'lg:grid-cols-[6fr_5fr]' : 'lg:grid-cols-[5fr_6fr]'}`}
                >
                  {/* Below lg the column dissolves so the tour can sit between the summary and the highlights. From lg
                      the copy spans the preview's row and its transcript's summary row (2.75rem, the summary's
                      height), centred on them, and the open transcript runs in the third row under both columns, so
                      opening it never moves the copy (Work Tracker 1855). */}
                  <div
                    className={`contents lg:row-span-2 lg:row-start-1 lg:block lg:self-center ${i % 2 ? 'lg:col-start-2' : 'lg:col-start-1'}`}
                  >
                    <div className="order-1">
                      <AppLogo app={app} />
                      <h3 className="mt-6 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                        {app.tagline}
                      </h3>
                      <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
                        {app.summary}
                      </p>
                    </div>
                    <ul className="order-3 mt-6 flex flex-col gap-2.5">
                      {app.highlights.map((h) => (
                        <li
                          key={h}
                          className="flex items-center gap-3 font-medium text-slate-800 dark:text-slate-100"
                        >
                          <span
                            className="flex size-6 shrink-0 items-center justify-center rounded-full text-white"
                            style={{ backgroundColor: app.deep }}
                          >
                            <CheckIcon />
                          </span>
                          {h}
                        </li>
                      ))}
                    </ul>
                    <div className="order-4 mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
                      <a
                        href={app.url}
                        className="relative touch-target-y inline-flex min-h-12 items-center gap-2 rounded-full px-6 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2"
                        style={{ backgroundColor: app.deep, outlineColor: app.deep }}
                      >
                        <span className="text-optical-line">{app.action}</span>
                        <span aria-hidden className="text-optical-line">
                          →
                        </span>
                      </a>
                    </div>
                  </div>
                  <div className="order-2 mt-8 lg:contents">
                    {hasTour(site) ? (
                      <AppTour
                        site={site}
                        label={LABELS[site]}
                        accent={app.deep}
                        mirrored={mirrored}
                      />
                    ) : (
                      <figure
                        className={`lg:row-span-2 lg:row-start-1 lg:self-center ${mirrored ? 'lg:col-start-1' : 'lg:col-start-2'}`}
                      >
                        {SCENES[site]}
                      </figure>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
