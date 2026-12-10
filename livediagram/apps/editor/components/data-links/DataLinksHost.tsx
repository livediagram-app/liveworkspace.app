'use client';

// Data-linked shapes in the editor (docs/specs/009-elements/data-links.md): the reads kept in step (useDataLinks), the
// store every linked shape's canvas parts read, and the two dialogs, loaded on demand. Link writes every link in one
// undo step, then opens Data Rules; Save writes the rules (on every shape a key link joined) and the matched look in
// one step; Unlink keeps each shape exactly as it looks now.
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  evaluateDataLink,
  indexRecords,
  withMatchedLook,
  type DataRecordIndex,
  type Element,
  type ShapeDataLink,
} from '@livediagram/document';
import { useOptionalSelectionStore } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { track } from '@/lib/telemetry';
import { DataLinkStore, DataLinkStoreContext } from './data-link-store';
import { isLinkedShape, seenWithLook, sourceKey } from './data-link-view';
import { summaryOf, useDataLinks, type DataLinkGrantOf } from './useDataLinks';
import type { LinkResult } from './LinkDataDialog';
import type { RulesPatch } from './DataRulesDialog';
import { setActiveDataLinks } from './data-link-menu-item';

const LinkDataDialog = lazy(() =>
  import('./LinkDataDialog').then((m) => ({ default: m.LinkDataDialog })),
);
const DataRulesDialog = lazy(() =>
  import('./DataRulesDialog').then((m) => ({ default: m.DataRulesDialog })),
);

type Open = { kind: 'link' | 'rules'; id: string } | null;

// The shapes a key link joined: the same plan, Sheet and key column.
const sameKeySet = (a: ShapeDataLink, b: ShapeDataLink) =>
  a.source.kind === 'key' &&
  b.source.kind === 'key' &&
  a.plan === b.plan &&
  a.source.sheetId === b.source.sheetId &&
  a.source.column === b.source.column;

export function DataLinksHost({
  elements,
  itemId,
  canEdit,
  signedIn,
  commit,
  tick,
  grantOf,
  ready,
  offered,
  contextMenuOpen = false,
  children,
}: {
  elements: readonly Element[];
  itemId: string | null;
  canEdit: boolean;
  signedIn: boolean;
  commit: (map: (els: Element[]) => Element[]) => void;
  tick: (map: (els: Element[]) => Element[]) => void;
  grantOf: DataLinkGrantOf;
  ready: boolean;
  // This session may link: signed in, online, not an embed or a Community post (with `canEdit`).
  offered: boolean;
  // The element or selection context menu is open: the row card steps aside so it never covers the menu's rows.
  contextMenuOpen?: boolean;
  children: ReactNode;
}) {
  const [store] = useState(() => new DataLinkStore());
  const { views, statusOf, seed } = useDataLinks({
    elements,
    itemId,
    ready,
    canSave: canEdit,
    tick,
    grantOf,
    store,
  });
  const [open, setOpen] = useState<Open>(null);
  const selection = useOptionalSelectionStore();

  const summary = useMemo(() => summaryOf(views.values(), statusOf), [views, statusOf]);
  useLayoutEffect(() => {
    store.setMeta(
      {
        canEdit,
        signedIn,
        openLink: (id) => setOpen({ kind: 'link', id }),
        openRules: (id) => setOpen({ kind: 'rules', id }),
        openCard: (id) => {
          selection?.setSelection({ selectedId: id, multiSelectedIds: new Set() });
          store.setCardFor(id);
        },
      },
      summary,
    );
  }, [store, canEdit, signedIn, summary, selection]);
  // The row card steps aside while either dialog or a context menu is open, so it never covers their buttons or rows.
  useLayoutEffect(
    () => store.setDialogOpen(open !== null || contextMenuOpen),
    [store, open, contextMenuOpen],
  );

  useEffect(() => {
    setActiveDataLinks({ store, offered });
    return () => setActiveDataLinks(null);
  }, [store, offered]);

  const target = open ? elements.find((e) => e.id === open.id) : undefined;
  const shape = target?.type === 'shape' ? target : undefined;

  const link = ({ links, read }: LinkResult) => {
    const index = indexRecords(read);
    commit((els) =>
      els.map((e) => {
        const next = links.get(e.id);
        if (!next || e.type !== 'shape') return e;
        // Its look from the read at once, so the shape is styled in the same step.
        return withMatchedLook({ ...e, dataLink: next }, matchedOf(next, index));
      }),
    );
    const first = [...links.values()][0];
    if (first) seed(first, { state: 'live', read, index });
    track('Element', 'Linked', 'DataLink');
    const id = links.has(open?.id ?? '') ? open!.id : [...links.keys()][0];
    setOpen(id ? { kind: 'rules', id } : null);
  };

  const save = (patch: RulesPatch) => {
    if (!shape || !isLinkedShape(shape)) return;
    const mine = shape.dataLink;
    const status = statusOf(sourceKey(mine));
    commit((els) =>
      els.map((e) => {
        if (!isLinkedShape(e)) return e;
        if (e.id !== shape.id && !sameKeySet(e.dataLink, mine)) return e;
        const dataLink: ShapeDataLink = { ...e.dataLink, rules: patch.rules };
        delete dataLink.label;
        delete dataLink.badge;
        delete dataLink.shown;
        if (patch.label) dataLink.label = patch.label;
        if (patch.badge) dataLink.badge = patch.badge;
        // The look written anew from the read under the new rules (its base first, then the rule that matches). With
        // no record to read it keeps how it looks.
        const result = status?.state === 'live' ? evaluateDataLink(dataLink, status.index) : null;
        if (!result?.record) return { ...e, dataLink };
        const reset = withMatchedLook(
          { ...e, dataLink: { ...dataLink, shown: e.dataLink.shown } },
          -1,
        );
        return withMatchedLook({ ...reset, dataLink }, result.matched);
      }),
    );
    track('Element', 'Changed', 'DataRules');
    setOpen(null);
  };

  const unlink = (all: boolean) => {
    if (!shape || !isLinkedShape(shape)) return;
    const mine = shape.dataLink;
    const views = new Map(
      elements.filter(isLinkedShape).map((e) => [e.id, store.view(e.id)] as const),
    );
    commit((els) =>
      els.map((e) => {
        if (!isLinkedShape(e)) return e;
        if (e.id !== shape.id && !(all && sameKeySet(e.dataLink, mine))) return e;
        // Exactly as it looks now: the live look this reader sees, kept as its own.
        const { dataLink: _gone, ...seen } = seenWithLook(e, views.get(e.id));
        return seen;
      }),
    );
    track('Element', 'Cleared', 'DataLink');
    setOpen(null);
  };

  const followers =
    shape && isLinkedShape(shape)
      ? elements.filter(
          (e) => isLinkedShape(e) && (e.id === shape.id || sameKeySet(e.dataLink, shape.dataLink)),
        ).length
      : 0;

  return (
    <DataLinkStoreContext.Provider value={store}>
      {children}
      {open?.kind === 'link' && shape ? (
        <Suspense fallback={null}>
          <LinkDataDialog
            element={shape}
            tabElements={elements}
            onLink={link}
            onClose={() => setOpen(null)}
          />
        </Suspense>
      ) : null}
      {open?.kind === 'rules' && shape && isLinkedShape(shape) ? (
        <Suspense fallback={null}>
          <DataRulesDialog
            element={shape}
            view={store.view(shape.id)}
            followers={followers}
            canEdit={canEdit}
            onSave={save}
            onUnlink={unlink}
            onClose={() => setOpen(null)}
          />
        </Suspense>
      ) : null}
    </DataLinkStoreContext.Provider>
  );
}

// The first rule that matches the link's record, or -1.
const matchedOf = (link: ShapeDataLink, index: DataRecordIndex): number =>
  evaluateDataLink(link, index).matched;
