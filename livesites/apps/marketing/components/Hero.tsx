import { RAIL_CLEAR_PADDING } from '@livesites/ui';

import { HeroConnectors } from './HeroConnectors';
import { toHeroTemplate } from '@/lib/hero-starts';
import { galleryTemplates } from '@/lib/template-gallery';
import { HeroFan } from './HeroFan';
import { HeroKit } from './HeroKit';
import { HeroStartCard } from './HeroStartCard';
import { HeroSearch } from './HeroSearch';
import { SiteScene } from './site-scene/SiteScene';

// The landing page's hero (docs/specs/019-marketing/marketing-site.md "Hero"), intent-led: it asks what the visitor
// is building and takes them straight to a starting point. A band in the brand mark's colours (@livesites/ui
// hero-band.css, shared with the help centre): the promise badges, the question, the template search, then, below
// `lg`, the template fan along its foot, and from `lg` a real site being built: the editor laying out a bakery's
// home page at Desktop, Tablet and Phone, section by section, and publishing it (SiteScene), its foot running off
// the band.
// The site templates as the hero's search and fan need them: read here, on the server, and handed down as props, so
// neither client part's script carries the templates.
const HERO_TEMPLATES = galleryTemplates().map(toHeroTemplate);

const BADGE =
  'inline-flex items-center gap-2 rounded-full border border-(--hero-chip-border) bg-(--hero-chip-bg) px-3.5 py-1.5 text-sm font-medium text-(--hero-chip-text)';

export function Hero() {
  return (
    // From `sm` it fills the first screen under the header, up to a cap (hero-tall.css in
    // @liveworkspace/marketing-site), the extra shared above and below the copy; on a phone it fills the
    // screen under the header, the fan along its foot. The band clips its sides (overflow-x), so neither the fan
    // nor the scene ever makes a page scroll sideways; the fan clips only its own foot (HeroFan.tsx).
    <section className="hero-band hero-tall relative overflow-x-clip bg-(--hero-bg) text-(--hero-ink) max-sm:flex max-sm:min-h-[calc(100svh-72px)] max-sm:flex-col lg:[--hero-tall-above:1] lg:[--hero-tall-below:0.35]">
      <div aria-hidden className="hero-band-dots pointer-events-none absolute inset-0" />
      {/* From `xl`, pieces of a site laid on the band either side of the copy. */}
      <HeroKit />
      <div
        className={`hero-tall-copy relative z-10 mx-auto flex w-full max-w-6xl flex-col ${RAIL_CLEAR_PADDING} max-sm:flex-1 max-sm:justify-center pt-16 text-center sm:pt-36 lg:pt-16 lg:pb-10`}
      >
        <div className="relative flex flex-col">
          {/* An arrow drawn on load from the end of the question down onto the search. */}
          <HeroConnectors />
          {/* Two promises, each its own badge and each true today (free, MIT, no account needed to build). A
            phone keeps the first only, so the row stays one line. */}
          <ul aria-label="Our promises" className="flex justify-center gap-2.5">
            <li className={BADGE}>
              <span aria-hidden className="h-2 w-2 rounded-full bg-emerald-500" />
              Free and open source
            </li>
            <li className={`${BADGE} max-sm:hidden`}>
              <span aria-hidden className="h-2 w-2 rounded-full bg-brand-500" />
              No sign-up to start
            </li>
          </ul>
          <h1
            data-hero-anchor="title"
            className="mx-auto mt-7 max-w-4xl text-balance sm:mt-8 text-[clamp(2.5rem,7vw,5rem)] font-semibold leading-[1.02] tracking-tight"
          >
            What are you building today?
          </h1>
          <p
            data-hero-anchor="lead"
            className="mx-auto mt-6 sm:mt-7 max-w-2xl text-pretty text-lg leading-relaxed text-(--hero-muted) sm:text-xl"
          >
            Lay out every page of your website at desktop, tablet and phone, give it a look that is
            yours, fill it from the work your team already keeps, and publish it at a free address.
          </p>
          <HeroSearch templates={HERO_TEMPLATES} />
        </div>
      </div>
      {/* Below `lg`, the template fan; hidden, it never swaps (it holds off screen). */}
      <div className="lg:hidden">
        <HeroFan start={<HeroStartCard />} templates={HERO_TEMPLATES} />
      </div>
      {/* From `lg`, the site being built, its top half showing and the rest running off the band. */}
      <div
        className={`relative z-0 mx-auto hidden w-full max-w-6xl lg:block ${RAIL_CLEAR_PADDING} 2xl:max-w-7xl`}
      >
        <div className="relative h-[clamp(20rem,36vw,32rem)] overflow-hidden rounded-t-2xl">
          <SiteScene scene="hero" play="load" />
          {/* The window runs off the band: its foot fades into the page below rather than stopping on a cut. */}
          <div
            aria-hidden
            className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 h-20 bg-linear-to-b from-transparent to-slate-50 dark:to-slate-950`}
          />
        </div>
      </div>
    </section>
  );
}
