import { ctaHref } from '@livesites/api-schema';
import { START_BLANK_HREF } from '@livesites/ui';
import {
  BAND_LEAD,
  BAND_SECTION,
  BAND_TITLE,
} from '@liveworkspace/marketing-site/lib/band-classes';
import { EYEBROW } from '@liveworkspace/marketing-site/lib/eyebrow';
import { TEMPLATES_PATH, templatePath } from '@liveworkspace/marketing-site/lib/template-pages';
import { ShowcaseTabs } from '@/components/ShowcaseTabs';
import { TemplateCard } from '@/components/TemplateCard';
import { galleryTemplates } from '@/lib/template-gallery';
import { templateShelves } from '@/lib/template-showcase';

// "Browse every template" (docs/specs/019-marketing/marketing-site.md "Template gallery"), anchored #templates for the
// hero's search: the site templates Start a Site offers, by category (lib/template-showcase.ts), each a card with the
// template's real home page that opens the template's page, where Use this template makes the site. Every card is in
// the page's HTML once, marked with the shelves it sits on (All holds the first few); the tabs (ShowcaseTabs) pick the
// shelf, and the rules below, written from the same data, hide the cards that are not on it.

const TEMPLATES = galleryTemplates();
const SHELVES = templateShelves(TEMPLATES);
const TABS = SHELVES.map(({ id, name, count }) => ({ id, name, count }));
// Each template's shelves, as a space-separated list for `~=` to match.
const ON_SHELVES = new Map(
  TEMPLATES.map((t) => [
    t.id,
    SHELVES.filter((s) => s.templates.some((x) => x.id === t.id))
      .map((s) => s.id)
      .join(' '),
  ]),
);
const SHELF_RULES = SHELVES.map(
  (s) => `[data-showcase="${s.id}"] [data-shelves]:not([data-shelves~="${s.id}"]){display:none}`,
).join('');

const LINK =
  'font-semibold text-brand-700 underline-offset-4 hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center dark:text-brand-300';

export function TemplateGallery() {
  return (
    <section
      id="templates"
      aria-labelledby="templates-title"
      className={`${BAND_SECTION} scroll-mt-[72px]`}
    >
      <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className={EYEBROW}>Templates</p>
          <h2 id="templates-title" className={BAND_TITLE}>
            Browse every template
          </h2>
          <p className={BAND_LEAD}>
            Each one is a whole website, with its own pages, words and look. Pick the kind of place
            you run, open one to see what it holds, then make it yours.
          </p>
        </div>
        <style>{SHELF_RULES}</style>
        <ShowcaseTabs tabs={TABS}>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TEMPLATES.map((t) => (
              <li key={t.id} data-shelves={ON_SHELVES.get(t.id)}>
                <TemplateCard template={t} href={templatePath(t.id)} />
              </li>
            ))}
          </ul>
        </ShowcaseTabs>
        <p className="mt-10 text-center text-sm text-slate-600 dark:text-slate-400">
          Rather start from nothing?{' '}
          <a href={ctaHref(START_BLANK_HREF, 'Home.Gallery')} className={LINK}>
            Start Blank
          </a>{' '}
          or see{' '}
          <a href={TEMPLATES_PATH} className={LINK}>
            all templates
          </a>
          .
        </p>
      </div>
    </section>
  );
}
