'use client';
// Picking a part of the page (docs/specs/040-publishing/timed-changes.md "Picking a part"): the bar over the page, the
// same parts as a list, and the window of the page alone that the builder and a template's question open.
import { useId, useMemo, useState } from 'react';
import { PanelField, PanelSelect } from '@liveworkspace/automations-ui/step-panels/panel-parts';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import {
  isCollectionRoute,
  pickableParts,
  type PartPick,
  type PickedPart,
  type Site,
} from '@livesites/design/site';
import { useSiteEditor } from '../site/site-editor-store';
import { HINT } from './PartFields';
import { PickPage } from './PickPage';

/** A part as a step names it. */
export type Picked = {
  section: string;
  node: string;
  name: string;
  field: PickedPart['fields'][number];
};

/** The same parts as a list, for a keyboard or a screen reader. */
export function PickFromList({
  site,
  pageId,
  onPick,
}: {
  site: Site;
  pageId: string;
  onPick: (part: PickedPart) => void;
}) {
  const parts = useMemo(() => pickableParts(site, pageId), [site, pageId]);
  return (
    <PanelField label="Pick From a List">
      {(id) => (
        <PanelSelect
          id={id}
          value=""
          onChange={(e) => {
            const part = parts[Number(e.target.value)];
            if (part) onPick(part);
          }}
        >
          <option value="">{parts.length ? 'Pick a part' : 'Nothing to pick here'}</option>
          {parts.map((p, i) => (
            <option key={`${p.sectionId}/${p.nodeId}`} value={i}>
              {p.name}
            </option>
          ))}
        </PanelSelect>
      )}
    </PanelField>
  );
}

/** The builder's Press It on the Page: the page alone, to press; the builder comes back with the pick in place. */
export function PickWindow({ site, done }: { site: Site; done: (picked: Picked | null) => void }) {
  const titleId = useId();
  const pages = useMemo(() => site.pages.filter((p) => !isCollectionRoute(p.route)), [site]);
  const current = useSiteEditor((s) => s.pageId);
  const [pageId, setPageId] = useState(
    () => pages.find((p) => p.id === current)?.id ?? pages[0]?.id ?? '',
  );
  const [refused, setRefused] = useState<string | null>(null);
  const take = (pick: PartPick) => {
    if (!pick.ok) return setRefused(pick.why);
    const { sectionId, nodeId, name, fields } = pick.part;
    done({ section: sectionId, node: nodeId, name, field: fields[0] ?? 'text' });
  };
  const none = useMemo(() => [], []);
  return (
    <Dialog
      open
      modal
      size="3xl"
      phoneSheet={false}
      titleId={titleId}
      onClose={() => done(null)}
      className="h-[min(46rem,calc(100dvh-2rem))] max-h-none overflow-hidden"
    >
      <h2 id={titleId} className="sr-only">
        Pick a Part of the Page
      </h2>
      <PageBar
        pages={pages}
        pageId={pageId}
        onPage={setPageId}
        picking
        onCancel={() => done(null)}
      />
      <div className="min-h-0 flex-1">
        <PickPage
          site={site}
          pageId={pageId}
          parts={none}
          picking
          onPick={take}
          onStop={() => done(null)}
          label="Press the part this rule should change"
        />
      </div>
      <footer className="flex shrink-0 flex-wrap items-end gap-3 border-t border-slate-200 px-4 py-3 dark:border-slate-800">
        <p role="status" className={`${HINT} min-w-0 flex-1 basis-48`}>
          {refused ?? 'Tab moves from part to part, Enter picks one.'}
        </p>
        <div className="w-64 max-w-full">
          <PickFromList site={site} pageId={pageId} onPick={(part) => take({ ok: true, part })} />
        </div>
      </footer>
    </Dialog>
  );
}

/** The page's own bar: which page, or, while a part is being picked, what to press and how to stop. */
export function PageBar({
  pages,
  pageId,
  onPage,
  picking,
  onCancel,
}: {
  pages: readonly { id: string; title: string; route: string }[];
  pageId: string;
  onPage: (id: string) => void;
  picking: boolean;
  onCancel: () => void;
}) {
  return (
    <div
      className={`flex min-h-12 shrink-0 items-center gap-3 border-b px-4 py-1.5 ${picking ? 'border-brand-700 bg-brand-700 text-white dark:border-brand-800 dark:bg-brand-800' : 'border-slate-200 dark:border-slate-800'}`}
    >
      {pages.length > 1 ? (
        // The select fills what holds it, so its width is said here: the bar's words keep the rest.
        <div className="w-36 shrink-0">
          <PanelSelect aria-label="Page" value={pageId} onChange={(e) => onPage(e.target.value)}>
            {pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title || p.route}
              </option>
            ))}
          </PanelSelect>
        </div>
      ) : null}
      {picking ? (
        <>
          <p role="status" className="min-w-0 flex-1 text-xs font-medium text-pretty">
            Press the words, picture or button this rule should change
            <span className="max-sm:hidden"> · Esc to stop</span>
          </p>
          <button
            type="button"
            onClick={onCancel}
            className="touch-target relative shrink-0 cursor-pointer rounded px-1 text-xs font-semibold underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Cancel
          </button>
        </>
      ) : null}
    </div>
  );
}
