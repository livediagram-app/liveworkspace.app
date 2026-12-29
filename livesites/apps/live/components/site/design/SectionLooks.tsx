'use client';
// A section's Template (site-editor.md "Design panel"; on a phone, the sheet's Template row): its kind's variants as chips,
// the one in use pressed. Choosing one is Swap Layout to that variant (useSectionActions.swap): everything kept, and
// what the new layout has no place for kept hidden, which its toast says.
import type { SiteSection } from '@livesites/design/site';
import { variantsOf } from '@livesites/templates/site';
import { PanelSection } from '../site-ui';
import { useSectionActions } from '../useSectionActions';

export function SectionLooks({ section }: { section: SiteSection }) {
  const actions = useSectionActions();
  const variants = variantsOf(section.kind);
  if (variants.length < 2 || section.componentId) return null;
  return (
    <PanelSection title="Template">
      <div className="grid grid-cols-2 gap-1.5">
        {variants.map((v) => {
          const on = v.id === section.variant;
          return (
            <button
              key={v.id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                if (!on) actions.swap(section.id, v.id);
              }}
              className={`flex h-8 cursor-pointer items-center justify-center truncate rounded-md border px-2 text-xs font-medium transition-colors duration-micro ${
                on
                  ? 'border-cyan-600 bg-cyan-50 text-cyan-800 dark:border-cyan-400 dark:bg-cyan-500/15 dark:text-cyan-200'
                  : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <span className="text-optical-line">{v.label}</span>
            </button>
          );
        })}
      </div>
    </PanelSection>
  );
}
