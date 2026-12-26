import { BAND_CARD, BAND_CONTROL_HOVER } from '@liveworkspace/marketing-site/lib/band-classes';
import type { GalleryTemplate } from '@/lib/template-gallery';
import { TEMPLATE_SHOT_SIZE, templateShot, templateShotSrcSet } from '@/lib/template-shots';

// One site template as a card (docs/specs/019-marketing/marketing-site.md "Template gallery"): its real home page, a
// photograph of it in its own theme (lib/template-shots.ts) on a white plate in either appearance, then what it is for,
// its name, its one line and how many pages it makes. Shared by the landing gallery, where it opens the template's page
// (docs/specs/019-marketing/marketing-site.md "Template pages"), and each feature page's "Start from a template" band,
// where it makes the site straight away (/new?template=<id>, docs/specs/007-editor/new-design-route.md). `href` says
// which.
export function TemplateCard({
  template,
  href,
}: {
  template: Pick<GalleryTemplate, 'id' | 'name' | 'label' | 'blurb' | 'pages'>;
  href: string;
}) {
  // A link that makes the site is named "Use the <name> template" (WCAG 2.5.3: the visible name is part of it); one
  // that opens the template's page is named by its words.
  const creates = href.startsWith('/new');
  const pages = template.pages.length;
  return (
    <a href={href} className={`group flex h-full flex-col p-3 ${BAND_CARD} ${BAND_CONTROL_HOVER}`}>
      <span className="block aspect-[8/5] overflow-hidden rounded-xl bg-white ring-1 ring-slate-900/10 dark:ring-white/10">
        <img
          src={templateShot(template.id, 'desktop-720')}
          srcSet={templateShotSrcSet(template.id)}
          sizes="(min-width: 1024px) 22rem, (min-width: 640px) 50vw, 100vw"
          alt=""
          width={TEMPLATE_SHOT_SIZE.desktop.width}
          height={TEMPLATE_SHOT_SIZE.desktop.height}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-top transition-transform duration-150 ease-out group-hover:scale-[1.03] group-focus-visible:scale-[1.03] motion-reduce:transition-none"
        />
      </span>
      <span className="mt-4 flex items-center justify-between gap-3 px-1">
        <span className="truncate text-xs font-semibold tracking-wide text-brand-700 uppercase dark:text-brand-300">
          {template.label}
        </span>
        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">
          <span className="text-optical-line">{pages === 1 ? '1 page' : `${pages} pages`}</span>
        </span>
      </span>
      <span className="mt-1.5 block px-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
        {creates ? <span className="sr-only">Use the </span> : null}
        {template.name}
        {creates ? <span className="sr-only"> template</span> : null}
      </span>
      <span className="mt-1 block px-1 pb-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        {template.blurb}
      </span>
    </a>
  );
}
