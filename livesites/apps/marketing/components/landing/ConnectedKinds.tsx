import { RAIL_CLEAR_PADDING } from '@livesites/ui';
import { BAND_CARD, BAND_SECTION } from '@liveworkspace/marketing-site/lib/band-classes';
import { EYEBROW } from '@liveworkspace/marketing-site/lib/eyebrow';
import type { ComponentType } from 'react';
import { APP_HUE, CONNECTED_KINDS, type ConnectedKindId } from '@/lib/connected-kinds';
import {
  ArticlesKindArt,
  CardsKindArt,
  DeckKindArt,
  DesignsKindArt,
  DiagramsKindArt,
  DocsKindArt,
  FormsKindArt,
  InfographicKindArt,
} from './kind-art';

// "Every kind of work, on a page" (docs/specs/019-marketing/marketing-site.md "Brought up to the other apps'
// standard"), anchored #kinds, straight after the Connected Content beat: each kind a section can be filled from, as
// a tile with the section it becomes drawn small, the app it comes from and a few of the ways it shows. The words are
// lib/connected-kinds.ts. Four across from `lg`, two from `sm`, one on a phone, on the inset band (the beat before it
// is tinted and the one after it white, so it reads as the beat's own appendix).

const ART: Record<ConnectedKindId, ComponentType<{ hue: string }>> = {
  articles: ArticlesKindArt,
  docs: DocsKindArt,
  form: FormsKindArt,
  design: DesignsKindArt,
  diagram: DiagramsKindArt,
  cards: CardsKindArt,
  deck: DeckKindArt,
  infographic: InfographicKindArt,
};

export function ConnectedKinds() {
  return (
    <section id="kinds" aria-labelledby="kinds-title" className={`${BAND_SECTION} scroll-mt-20`}>
      <div className={`mx-auto max-w-7xl ${RAIL_CLEAR_PADDING} py-20 sm:py-24`}>
        <div className="enter-on-scroll mx-auto max-w-2xl text-center">
          <p className={EYEBROW}>Connected kinds</p>
          <h2
            id="kinds-title"
            className="mt-3 text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl dark:text-slate-100"
          >
            Every kind of work, on a page
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-pretty text-slate-600 dark:text-slate-300">
            Eight kinds of work your team already keeps, each one a section of its own. Pick it in
            the Connected library, choose how it shows, and the site stays in step with the source.
          </p>
        </div>
        <ul className="mt-14 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CONNECTED_KINDS.map((kind) => {
            const Art = ART[kind.id];
            const hue = APP_HUE[kind.app];
            return (
              <li key={kind.id} className={`flex flex-col p-3 ${BAND_CARD}`}>
                <div
                  className="rounded-xl p-2"
                  style={{ background: `color-mix(in srgb, ${hue} 9%, transparent)` }}
                >
                  <Art hue={hue} />
                </div>
                <div className="flex flex-1 flex-col px-2 pt-4 pb-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {kind.name}
                    </h3>
                    <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <span
                        aria-hidden
                        className="h-2 w-2 rounded-full"
                        style={{ background: hue }}
                      />
                      {kind.app}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-pretty text-slate-600 dark:text-slate-300">
                    {kind.line}
                  </p>
                  <ul
                    aria-label={`${kind.name} shows as`}
                    className="mt-auto flex flex-wrap gap-1.5 pt-4"
                  >
                    {kind.shows.map((s) => (
                      <li
                        key={s}
                        className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
