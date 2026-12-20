'use client';
// A section's Look (site-editor.md "Design panel"; on a phone, the sheet's Look row): its kind's variants as chips,
// the one in use pressed. Choosing one is Swap Layout to that variant: its words and pictures kept.
import { replaceSection } from '@livesite/design/site';
import type { SiteSection } from '@livesite/design/site';
import { swapLayout, variantsOf } from '@livesite/templates/site';
import { track } from '@/lib/telemetry';
import { PanelSection } from '../site-ui';
import { useSite } from '../useSite';

export function SectionLooks({ section }: { section: SiteSection }) {
  const { commit } = useSite();
  const variants = variantsOf(section.kind);
  if (variants.length < 2 || section.componentId) return null;
  return (
    <PanelSection title="Look">
      <div className="flex flex-wrap gap-1.5">
        {variants.map((v) => {
          const on = v.id === section.variant;
          return (
            <button
              key={v.id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                if (on) return;
                commit((s) => {
                  const cur = s.sections.find((x) => x.id === section.id);
                  const next = cur && swapLayout(cur, v.id);
                  return next ? replaceSection(s, section.id, next) : s;
                });
                track('Element', 'Changed', 'SiteSwapLayout');
              }}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-micro ${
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
