'use client';
// Add Eyebrow (docs/specs/004-interface-design/site-editor.md "Right panel", Add Eyebrow): an eyebrow, the small
// line over a section's heading, is optional, so a section without one offers it back, in the Design panel of the
// section or of its heading. One press sets it before the heading, drawn as the layout draws its own, and selects
// it (Enter or a double press edits its words); one undo step takes it away again.
import { lucidePlus } from '@liveworkspace/icons/lucide';
import { HoverCard, lucideGlyph } from '@livesites/ui';
import { siteNodeId, type Site } from '@livesites/design/site';
import { addSectionEyebrow, canAddEyebrow } from '@livesites/templates/site';
import { track } from '@/lib/telemetry';
import { setSiteEditor } from '../site-editor-store';
import { useSite } from '../useSite';

const Plus = lucideGlyph(lucidePlus, 14);

export function AddEyebrow({ site, sectionId }: { site: Site; sectionId: string }) {
  const { commit } = useSite();
  if (!canAddEyebrow(site, sectionId)) return null;
  const add = () => {
    const id = siteNodeId();
    commit((s) => addSectionEyebrow(s, sectionId, { id }).site);
    // Selected, as a new item is: Enter or a double press edits its words.
    setSiteEditor({ selection: { sectionId, nodeId: id }, editing: null, menu: null });
    track('Element', 'Added', 'SiteEyebrow');
  };
  return (
    <div className="mx-3 mt-3">
      <HoverCard
        block
        title="Add Eyebrow"
        description="A small line over the heading, for a date, a place or a category."
      >
        <button
          type="button"
          data-add-eyebrow
          onClick={add}
          className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 text-[13px] font-medium text-slate-700 transition-colors duration-micro hover:border-brand-500 hover:bg-brand-50 hover:text-brand-800 pointer-coarse:h-11 dark:border-slate-600 dark:text-slate-200 dark:hover:border-brand-400 dark:hover:bg-brand-400/10 dark:hover:text-brand-100"
        >
          <Plus />
          <span className="text-optical-line">Add Eyebrow</span>
        </button>
      </HoverCard>
    </div>
  );
}
