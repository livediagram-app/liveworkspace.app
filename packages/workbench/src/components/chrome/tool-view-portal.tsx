'use client';

// A tool drawn by its editor inside Tools (liveworkspace/docs/specs/004-index/footer-tools-menu.md "A tool drawn by its
// editor"): livediagram's Layers and Tidy Up, the session tools' Timer, Vote and Poll. Their bodies live with the canvas
// (its state, its callbacks), far from the footer, so the tool's `view` is an empty slot (`ToolViewSlot`) and the editor
// draws the body into it through a portal (`ToolViewPortal`). They meet in a module store, as the Tools door does.
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLatest } from '../../hooks/ui/useLatest';
import type { ChromeToolsItem, ToolViewContext } from './ChromeToolsMenu';

type OpenView = { node: HTMLElement; ctx: ToolViewContext };

let views: ReadonlyMap<string, OpenView> = new Map();
const listeners = new Set<() => void>();

function emit(next: ReadonlyMap<string, OpenView>) {
  views = next;
  for (const l of listeners) l();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** The empty view Tools draws for a tool whose editor draws its body (`toolViewSlot`). */
export function ToolViewSlot({ id, ctx }: { id: string; ctx: ToolViewContext }) {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  // Tools hands a fresh context each render: the editor gets one that stays, reading the latest when called, so a
  // body that nests a level never renders Tools again in a loop.
  const latest = useLatest(ctx);
  const { sheet } = ctx;
  const stable = useMemo<ToolViewContext>(
    () => ({
      back: () => latest.current.back(),
      close: () => latest.current.close(),
      nest: (step) => latest.current.nest(step),
      sheet,
    }),
    [latest, sheet],
  );
  useEffect(() => {
    if (!node) return;
    emit(new Map(views).set(id, { node, ctx: stable }));
    return () => {
      if (views.get(id)?.node !== node) return;
      const next = new Map(views);
      next.delete(id);
      emit(next);
    };
  }, [id, node, stable]);
  return <div ref={setNode} data-tool-view-slot={id} className="flex min-h-0 flex-1 flex-col" />;
}

/** A tool's `view` for Tools: the slot its editor's `ToolViewPortal` draws into. */
export const toolViewSlot =
  (id: string): NonNullable<ChromeToolsItem['view']> =>
  (ctx) => <ToolViewSlot id={id} ctx={ctx} />;

/** The open view of tool `id` (its slot and Tools' context), or null while Tools is not at it. */
export function useToolView(id: string): OpenView | null {
  return useSyncExternalStore(
    subscribe,
    () => views.get(id) ?? null,
    () => null,
  );
}

/** Whether Tools is open at tool `id`: its pinned button shows pressed. */
export function useToolViewOpen(id: string): boolean {
  return useToolView(id) !== null;
}

/** Draws tool `id`'s body into its view while Tools is open at it; `onOpen` runs each time it opens (its telemetry). */
export function ToolViewPortal({
  id,
  onOpen,
  children,
}: {
  id: string;
  onOpen?: () => void;
  children: (ctx: ToolViewContext) => ReactNode;
}) {
  const view = useToolView(id);
  const opened = useLatest(onOpen);
  const node = view?.node ?? null;
  useEffect(() => {
    if (node) opened.current?.();
  }, [node, opened]);
  return view ? createPortal(children(view.ctx), view.node) : null;
}

/** For tests: forgets every open view. */
export function __resetToolViews(): void {
  emit(new Map());
}
