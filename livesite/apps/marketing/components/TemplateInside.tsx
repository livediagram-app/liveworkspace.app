import { BAND_LEAD, BAND_TITLE } from '@liveworkspace/marketing-site/lib/band-classes';
import { EYEBROW } from '@liveworkspace/marketing-site/lib/eyebrow';
import { templateInside } from '@/lib/template-inside';

// A template page's What's inside (docs/specs/019-marketing/marketing-site.md "Template pages"), after About: the
// site's theme, then every page Use this template makes, in order, each with its address and its sections in words.
// Read from the template itself (lib/template-inside.ts), so it can never promise a page the site does not have.
export function TemplateInside({ kind }: { kind: string }) {
  const inside = templateInside(kind);
  if (!inside) return null;
  const count = inside.pages.length;
  return (
    <section
      aria-labelledby="template-inside-title"
      className="mx-auto max-w-6xl px-6 pb-16 sm:pb-20"
    >
      <p className={EYEBROW}>What’s inside</p>
      <h2 id="template-inside-title" className={BAND_TITLE}>
        Every page of {inside.name}
      </h2>
      <p className={`${BAND_LEAD} max-w-2xl`}>
        {count === 1 ? 'One page' : `${count} pages`} in the {inside.theme} theme, each laid out at
        Desktop, Tablet and Phone, with words written for the site rather than placeholder text.
        Every page, section and word is yours to change.
      </p>
      <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {inside.pages.map((page) => (
          <li
            key={page.route}
            className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {page.title}
              </h3>
              <span className="truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                {page.route}
              </span>
            </div>
            <ul aria-label={`Sections on ${page.title}`} className="flex flex-wrap gap-1.5">
              {page.sections.map((section, i) => (
                <li
                  key={`${section}-${i}`}
                  className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {section}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
