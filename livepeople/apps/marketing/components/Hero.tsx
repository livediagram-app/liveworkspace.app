import { ctaHref } from '@livepeople/api-schema';
import { RAIL_CLEAR_PADDING } from '@/site';
import { MoodLine } from '@livepeople/ui/scene/mood-line';
import { HeroTimeline } from '@livepeople/ui/scene/timeline';

// The landing page's hero (livepeople/docs/specs/019-marketing/marketing-site.md "Look"): gold, a year of catchups
// running edge to edge across it, and a person's Timeline rising from its foot.

const BUTTON =
  'inline-flex h-12 items-center justify-center rounded-full px-6 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--hero-ink)';

export function Hero() {
  return (
    <section className="hero-band hero-tall relative overflow-x-clip bg-(--hero-bg) text-(--hero-ink) [--hero-tall-above:1] [--hero-tall-below:0.6]">
      <div aria-hidden className="hero-glow pointer-events-none absolute inset-0" />
      <div
        className={`hero-tall-copy relative z-10 mx-auto w-full max-w-6xl ${RAIL_CLEAR_PADDING} pt-14 text-center sm:pt-16`}
      >
        <div>
          <h1 className="mx-auto max-w-5xl text-balance text-[clamp(2.5rem,7vw,4.5rem)] font-semibold leading-[1.02] tracking-tight">
            Remember every conversation with your people
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-(--hero-muted) sm:text-xl">
            A private file for each person you manage or support. What you said last time, what you
            promised and how it has been going, in front of you when you next sit down together.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a
              href={ctaHref('/new', 'Home.Hero')}
              className={`${BUTTON} bg-(--hero-cta) text-(--hero-cta-ink) hover:bg-(--hero-cta-hover)`}
            >
              <span className="text-optical-line">Add Your First Person</span>
            </a>
            <a
              href="#timeline"
              className={`${BUTTON} border-2 border-(--hero-edge) hover:bg-(--hero-tint)`}
            >
              <span className="text-optical-line">See How It Works</span>
            </a>
          </div>
          <p className="mt-5 text-sm font-medium text-(--hero-muted)">
            Free with an account. Private until you share it.
          </p>
        </div>
      </div>
      <div className="relative mt-6 sm:mt-0">
        {/* The year, across the whole band and behind the window. */}
        <MoodLine
          tone="ink"
          draw
          faces={[2, 6, 11, 13, 16]}
          className="hero-line absolute inset-x-0 top-0 h-40 sm:h-52"
        />
        <div className={`relative mx-auto w-full max-w-6xl ${RAIL_CLEAR_PADDING} pt-32 sm:pt-44`}>
          <div className="relative h-[30rem] overflow-hidden rounded-t-2xl sm:h-[34rem]">
            <HeroTimeline />
          </div>
        </div>
        {/* The window runs on past the band, so its foot fades into the page. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-b from-transparent to-(--hero-foot)"
        />
      </div>
    </section>
  );
}
