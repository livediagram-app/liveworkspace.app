import { ctaHref } from '@livesites/api-schema';
import { START_BLANK_HREF } from '@livesites/ui';
import {
  BAND_LEAD,
  BAND_SECTION,
  BAND_TITLE,
} from '@liveworkspace/marketing-site/lib/band-classes';
import { EYEBROW } from '@liveworkspace/marketing-site/lib/eyebrow';
import { TEMPLATES_PATH, templatePath } from '@liveworkspace/marketing-site/lib/template-pages';
import { TemplateCard } from '@/components/TemplateCard';
import { galleryTemplates } from '@/lib/template-gallery';

// "Browse every template" (docs/specs/019-marketing/marketing-site.md "Template gallery"), anchored #templates for the
// hero's search: every site template Start a Site offers, in its order, each a card with the template's real home page
// that opens the template's page, where Use this template makes the site. There are few enough to show at once, so it
// is one grid, no shelves. A server component with no script: the page's HTML holds every card.

const TEMPLATES = galleryTemplates();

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
            Each one is a whole website, with its own pages, words and look. Open one to see what it
            holds, then make it yours.
          </p>
        </div>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TEMPLATES.map((t) => (
            <li key={t.id}>
              <TemplateCard template={t} href={templatePath(t.id)} />
            </li>
          ))}
        </ul>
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
