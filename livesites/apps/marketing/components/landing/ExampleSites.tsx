import { BrowserWindow } from '@liveworkspace/marketing-site/components/BrowserWindow';
import {
  BAND_CARD,
  BAND_CONTROL_HOVER,
  BAND_LEAD,
  BAND_SECTION,
  BAND_TITLE,
} from '@liveworkspace/marketing-site/lib/band-classes';
import { EYEBROW } from '@liveworkspace/marketing-site/lib/eyebrow';
import { SiteFrame } from '../site-mock/SiteFrame';
import { EXAMPLE_SITES, examplePath } from '../site-mock/sites';

// Example sites (docs/specs/019-marketing/marketing-site.md "Example sites"): three home pages made to show the
// range one builder covers, a bakery, a software product and an architecture practice, each at Desktop with its
// Phone page beside it, its Theme and the sections it is made of. They are examples, said so in the lead, never
// customers. Each tile opens its site, a real one at the address it shows (hosting.md "Example sites"), by one plain
// link on that address which covers the whole tile: nothing of a site is fetched until it is followed. Each browser
// window is one picture to assistive tech, named by what it shows.
export function ExampleSites() {
  return (
    <section
      id="examples"
      aria-labelledby="examples-title"
      className={`scroll-mt-20 ${BAND_SECTION}`}
    >
      <div className="mx-auto max-w-6xl px-6 py-16 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className={EYEBROW}>Examples</p>
          <h2 id="examples-title" className={BAND_TITLE}>
            Three sites, one builder
          </h2>
          <p className={BAND_LEAD}>
            Example sites we made to show the range: the same pages, sections and Style, three looks
            that share nothing but how they were built.
          </p>
        </div>
        <ul className="mt-12 grid gap-8 lg:grid-cols-3">
          {EXAMPLE_SITES.map((site) => (
            <li
              key={site.id}
              className={`group relative flex flex-col overflow-hidden ${BAND_CARD} ${BAND_CONTROL_HOVER} has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-brand-500`}
            >
              <div className="relative bg-slate-50 p-4 pb-0 dark:bg-slate-950">
                <BrowserWindow
                  address={site.address}
                  label={`${site.name}, ${site.kind.toLowerCase()}’s example site, its home page at desktop size`}
                >
                  <SiteFrame
                    site={site}
                    bp="desktop"
                    crop={900}
                    className="block aspect-[8/5] w-full"
                  />
                </BrowserWindow>
                {/* Its Phone page, standing in front of the window's corner. */}
                <div
                  aria-hidden
                  className="absolute right-3 bottom-0 w-[22%] overflow-hidden rounded-t-lg border-4 border-b-0 border-slate-900 shadow-lg dark:border-slate-600"
                >
                  <SiteFrame
                    site={site}
                    bp="phone"
                    crop={640}
                    className="block aspect-[402/640] w-full"
                  />
                </div>
              </div>
              <div className="flex flex-1 flex-col gap-3 p-6">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {site.name}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {site.kind}, at{' '}
                    <a
                      href={examplePath(site)}
                      aria-label={`Open ${site.name}, an example site at ${site.address}`}
                      className="font-medium text-brand-700 underline decoration-brand-700/30 underline-offset-4 outline-none group-hover:decoration-current after:absolute after:inset-0 after:content-[''] dark:text-brand-300 dark:decoration-brand-300/40"
                    >
                      {site.address}
                    </a>
                  </p>
                </div>
                <dl className="mt-auto grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
                  <dt className="text-slate-500 dark:text-slate-400">Theme</dt>
                  <dd className="text-slate-800 dark:text-slate-200">{site.theme.name}</dd>
                  <dt className="text-slate-500 dark:text-slate-400">Sections</dt>
                  <dd className="text-slate-800 dark:text-slate-200">{site.sections.join(', ')}</dd>
                  <dt className="text-slate-500 dark:text-slate-400">Pages</dt>
                  <dd className="text-slate-800 dark:text-slate-200">
                    {site.routes.map((r) => r.route).join('  ')}
                  </dd>
                </dl>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
