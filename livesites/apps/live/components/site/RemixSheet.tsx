'use client';
// Remix the Look (docs/specs/030-site/theme-studio.md "Shuffle and Remix"): on a phone, a carousel of six fresh takes
// on the theme, each the site's home page drawn at Phone width in that take with its name. Swiping moves between them,
// Keep applies the one in view as one undo step, Shuffle draws six more. The Keep While Shuffling chips sit under it.
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { lucideChevronLeft, lucideChevronRight, lucideShuffle } from '@liveworkspace/icons/lucide';
import { Button, HoverCard, lucideGlyph } from '@livesites/ui';
import {
  BREAKPOINT_WIDTHS,
  googleFontsHref,
  homePageOf,
  remixCandidates,
  themeFonts,
  type Site,
  type SiteTheme,
} from '@livesites/design/site';
import { track } from '@/lib/telemetry';
import { setSiteEditor, useSiteEditor } from './site-editor-store';
import { SitePanel } from './site-ui';
import { useSite } from './useSite';
import { useApplyTheme } from './useShuffle';
import { loadSiteFonts, SiteFrame } from './SiteFrame';
import { renderEditorPage } from './site-render-cache';
import { KeepChips } from './theme/theme-ui';
import { cardInView, takeName } from './theme/theme-studio-helpers';

const ShuffleIcon = lucideGlyph(lucideShuffle, 16);
const Prev = lucideGlyph(lucideChevronLeft, 18);
const Next = lucideGlyph(lucideChevronRight, 18);

const PHONE = BREAKPOINT_WIDTHS.phone;
/** A card's page, drawn at this share of Phone width. */
const CARD_WIDTH = 240;
const CARD_HEIGHT = 400;
const SCALE = CARD_WIDTH / PHONE;
const GAP = 12;
const COUNT = 6;

const newSeed = () => Math.floor(Math.random() * 2 ** 31);
const noop = () => {};

export function RemixSheet() {
  const { site } = useSite();
  const keep = useSiteEditor((s) => s.keep);
  const apply = useApplyTheme();
  // The theme the takes are drawn from, held while the sheet is open so Keep does not redraw the carousel under the
  // person; Shuffle draws afresh from the theme as it then is.
  const [draw, setDraw] = useState(() => ({ seed: newSeed(), base: site?.theme ?? null }));
  const [index, setIndex] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const base = draw.base ?? site?.theme ?? null;
  const takes = useMemo(
    () => (base ? remixCandidates(base, keep, draw.seed, COUNT) : []),
    [base, keep, draw.seed],
  );
  useEffect(() => {
    loadSiteFonts(googleFontsHref(takes.flatMap(themeFonts)));
  }, [takes]);
  if (!site) return null;
  const home = homePageOf(site.pages) ?? site.pages[0];

  const goTo = (i: number) => {
    const el = scroller.current;
    const next = Math.max(0, Math.min(takes.length - 1, i));
    setIndex(next);
    el?.scrollTo({
      left: next * (CARD_WIDTH + GAP),
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  };
  const reshuffle = () => {
    setDraw({ seed: newSeed(), base: site.theme });
    setIndex(0);
    scroller.current?.scrollTo({ left: 0 });
  };
  const keepTake = () => {
    const take = takes[index];
    if (!take) return;
    const name = takeName(take, index);
    apply(take, take.preset ? `${name} theme` : 'New look');
    track('Theme', 'Changed', 'SiteRemix');
  };

  return (
    <SitePanel
      name="Remix the Look"
      title="Remix the Look"
      help="changingTheme"
      side="left"
      width={340}
      onClose={() => setSiteEditor({ panel: null })}
    >
      <div className="py-3">
        <div className="relative">
          <div
            ref={scroller}
            role="region"
            aria-roledescription="carousel"
            aria-label="Takes"
            tabIndex={0}
            onScroll={(e) =>
              setIndex(cardInView(e.currentTarget.scrollLeft, CARD_WIDTH + GAP, takes.length))
            }
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                goTo(index - 1);
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                goTo(index + 1);
              }
            }}
            className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain outline-none [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600"
            style={{
              gap: GAP,
              paddingInline: `calc(50% - ${CARD_WIDTH / 2}px)`,
              scrollPaddingInline: `calc(50% - ${CARD_WIDTH / 2}px)`,
            }}
          >
            {home
              ? takes.map((take, i) => (
                  <TakeCard
                    key={`${draw.seed}-${i}`}
                    site={site}
                    pageId={home.id}
                    theme={take}
                    name={takeName(take, i)}
                    position={`${i + 1} of ${takes.length}`}
                    current={i === index}
                  />
                ))
              : null}
          </div>
          <div className="pointer-events-none absolute inset-x-1 top-[200px] flex -translate-y-1/2 justify-between">
            <CarouselArrow
              label="Previous Take"
              disabled={index === 0}
              onClick={() => goTo(index - 1)}
            >
              <Prev />
            </CarouselArrow>
            <CarouselArrow
              label="Next Take"
              disabled={index >= takes.length - 1}
              onClick={() => goTo(index + 1)}
            >
              <Next />
            </CarouselArrow>
          </div>
        </div>
        <div className="mt-3 flex gap-2 px-4">
          <Button
            variant="primary"
            size="md"
            className="min-h-11 flex-1 cursor-pointer"
            onClick={keepTake}
            disabled={!takes.length}
          >
            Keep {takes[index] ? takeName(takes[index], index) : ''}
          </Button>
          <HoverCard title="Shuffle" description="Draw six more takes">
            <Button
              variant="secondary"
              size="md"
              className="min-h-11 cursor-pointer"
              onClick={reshuffle}
            >
              <ShuffleIcon />
              Shuffle
            </Button>
          </HoverCard>
        </div>
        <div className="mt-3 px-4">
          <KeepChips />
        </div>
        <div className="mt-3 px-4 text-center">
          <button
            type="button"
            onClick={() => setSiteEditor({ panel: 'style', styleView: null })}
            className="min-h-11 cursor-pointer text-xs font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
          >
            Open Style
          </button>
        </div>
      </div>
    </SitePanel>
  );
}

function CarouselArrow({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      tabIndex={-1}
      disabled={disabled}
      onClick={onClick}
      className="pointer-events-auto flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-md disabled:invisible dark:bg-slate-800/90 dark:text-slate-100"
    >
      <span className="text-optical-centre">{children}</span>
    </button>
  );
}

/** One take: the home page at Phone width in that theme, drawn small and still. */
const TakeCard = memo(function TakeCard({
  site,
  pageId,
  theme,
  name,
  position,
  current,
}: {
  site: Site;
  pageId: string;
  theme: SiteTheme;
  name: string;
  position: string;
  current: boolean;
}) {
  const render = useMemo(() => renderEditorPage({ ...site, theme }, pageId), [site, theme, pageId]);
  return (
    <figure
      role="group"
      aria-roledescription="slide"
      aria-label={`${name}, ${position}`}
      aria-current={current ? 'true' : undefined}
      className="m-0 shrink-0 snap-center"
      style={{ width: CARD_WIDTH }}
    >
      <div
        aria-hidden
        inert
        className={`overflow-hidden rounded-xl border bg-white shadow-sm transition-shadow dark:bg-slate-950 ${
          current
            ? 'border-brand-600 shadow-md dark:border-brand-400'
            : 'border-slate-200 dark:border-slate-700'
        }`}
        style={{ width: CARD_WIDTH, height: CARD_HEIGHT }}
      >
        <div style={{ width: PHONE, transform: `scale(${SCALE})`, transformOrigin: 'top left' }}>
          <SiteFrame
            render={render}
            breakpoint="phone"
            width={PHONE}
            selectedSection={null}
            selectedNode={null}
            editingNode={null}
            interactive={false}
            onPick={noop}
          />
        </div>
      </div>
      <figcaption className="mt-1.5 text-center text-sm font-medium text-slate-800 dark:text-slate-100">
        {name}
      </figcaption>
    </figure>
  );
});
