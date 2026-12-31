'use client';
// A section's Template (site-editor.md "Design panel"; on a phone, the sheet's Template row): its kind's variants as
// small live thumbnails, two across (the panel's grid of tiles), each drawn by the editor's own render in the site's
// theme with its name inside the tile, the one in use pressed. Choosing one is Swap Layout to that variant
// (useSectionActions.swap): everything kept, and what the new layout has no place for kept hidden, which its toast says.
import { lazy, Suspense } from 'react';
import type { Site, SiteSection } from '@livesites/design/site';
import { layoutsOf, shownVariant } from '@livesites/templates/site';
import { PanelSection } from '../site-ui';
import { useSectionActions } from '../useSectionActions';

// The gallery's own picture (cached per variant and theme), loaded with the first Template shown.
const SectionThumb = lazy(() => import('../bar/SectionThumb'));

/** Every tile's picture is this tall, the section's top in view, so a row of tiles is one height. */
export const TEMPLATE_THUMB_PX = 64;

export function SectionLooks({ site, section }: { site: Site; section: SiteSection }) {
  const actions = useSectionActions();
  const variants = layoutsOf(section);
  const shown = shownVariant(section);
  if (variants.length < 2 || section.componentId) return null;
  return (
    <PanelSection title="Template">
      <div className="grid grid-cols-2 gap-2" data-template-grid>
        {variants.map((v) => {
          const on = v.id === shown;
          return (
            <button
              key={v.id}
              type="button"
              aria-pressed={on}
              aria-label={v.label}
              data-template-tile={v.id}
              onClick={() => {
                if (!on) actions.swap(section.id, v.id);
              }}
              className={`group/tile flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-lg border text-left outline-none transition-colors duration-micro focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none ${
                on
                  ? 'border-cyan-600 ring-1 ring-cyan-600 dark:border-cyan-400 dark:ring-cyan-400'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-500'
              }`}
            >
              <span
                aria-hidden
                className="block w-full border-b border-slate-200/80 dark:border-slate-700/80"
                style={{ height: TEMPLATE_THUMB_PX, background: site.theme.palette.background }}
              >
                <Suspense fallback={null}>
                  <SectionThumb site={site} previewKey={v.id} plateHeight={TEMPLATE_THUMB_PX} />
                </Suspense>
              </span>
              <span
                className={`flex min-h-8 items-center justify-center px-1.5 py-1 ${
                  on
                    ? 'bg-cyan-50 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-100'
                    : 'bg-white text-slate-700 group-hover/tile:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:group-hover/tile:bg-slate-800'
                }`}
              >
                {/* Trimmed to its cap band, so the name sits optically centred in its band (optical-alignment.md). */}
                <span className="text-optical-line break-words text-center text-[11px] font-medium leading-4">
                  {v.label}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </PanelSection>
  );
}
