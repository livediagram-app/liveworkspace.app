// Two people on one site, for tests (docs/specs/004-interface-design/site-editor.md "Typing goes on while others change
// the page"): one is on the real canvas with the real undo history; the other's edits are made on the site as the room
// left it and come as the ops their editor would send, applied as the editor applies them.
import { act, render } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { vi } from 'vitest';
import type { Tab } from '@livesites/design';
import type { Site, SiteNode } from '@livesites/design/site';
import { ToastProvider } from '@liveworkspace/ui/toast';
import { EditorContext } from '@/app/site/[id]/EditorContext';
import { remoteRoomOp } from '@/app/site/[id]/room-op-apply';
import { tabBroadcastOps } from '@/app/site/[id]/tab-broadcast-ops';
import { useSiteHistory } from '@/hooks/canvas/useSiteHistory';
import { SiteCanvas } from '../SiteCanvas';
import { useSiteKeys } from '../useSiteKeys';
import { siteEditorState, setSiteEditor } from '../site-editor-store';

type Editor = ReturnType<typeof useSiteHistory>;

export const nodesOf = (n: SiteNode): SiteNode[] => [n, ...(n.children ?? []).flatMap(nodesOf)];

/** jsdom has no typing in place: an element told to be editable says so and takes the focus, as a browser's does, and
 *  the selection reaches into the page's shadow root, which jsdom's does not. */
export function editableInJsdom(): void {
  Object.defineProperties(HTMLElement.prototype, {
    contentEditable: {
      configurable: true,
      get(this: HTMLElement) {
        return this.getAttribute('contenteditable') ?? 'inherit';
      },
      set(this: HTMLElement, v: string) {
        this.setAttribute('contenteditable', v);
        if (v !== 'false') this.tabIndex = -1;
      },
    },
    isContentEditable: {
      configurable: true,
      get(this: HTMLElement) {
        return this.matches('[contenteditable]:not([contenteditable="false"])');
      },
    },
  });
  const sel = {
    anchorNode: null as Node | null,
    anchorOffset: 0,
    focusNode: null as Node | null,
    focusOffset: 0,
    removeAllRanges() {
      sel.anchorNode = sel.focusNode = null;
    },
    addRange: (r: Range) =>
      sel.setBaseAndExtent(r.startContainer, r.startOffset, r.endContainer, r.endOffset),
    setBaseAndExtent(a: Node, from: number, f: Node, to: number) {
      Object.assign(sel, { anchorNode: a, anchorOffset: from, focusNode: f, focusOffset: to });
    },
  };
  vi.spyOn(window, 'getSelection').mockReturnValue(sel as unknown as Selection);
}

export function twoPeople(site: Site) {
  const first: Tab = { id: 't', name: 'Site', elements: [], site };
  let editor!: Editor;
  function Keys() {
    useSiteKeys(true);
    return null;
  }
  function Typist() {
    const history = useSiteHistory([first]);
    useLayoutEffect(() => {
      editor = history;
    });
    const ctx = {
      activeTab: history.tabs[0],
      commitTabs: history.commit,
      undo: history.undo,
      can: { level: 'edit', takePart: true },
      isReadOnly: false,
      embedMode: false,
      sessionCommunity: null,
      selfParticipant: { id: 'me', name: 'Me', color: '#000000' },
    };
    return (
      <EditorContext.Provider value={ctx as never}>
        <Keys />
        <SiteCanvas zoom={1} />
      </EditorContext.Provider>
    );
  }
  render(
    <ToastProvider>
      <Typist />
    </ToastProvider>,
  );
  const frame = () => document.querySelector('[data-site-frame]')!.shadowRoot!;
  const now = () => editor.tabs[0]!.site!;
  return {
    frame,
    site: now,
    node: (id: string) => frame().querySelector<HTMLElement>(`[data-node="${id}"]`)!,
    section: (id: string) => frame().querySelector<HTMLElement>(`[data-section="${id}"]`)!,
    saved: (id: string) =>
      now()
        .sections.flatMap((s) => nodesOf(s.root))
        .find((n) => n.id === id)?.props,
    steps: () => editor.canUndo,
    undo: () => act(() => editor.undo()),
    /** The typist opens a node's words, the cursor over all of them, as Enter does. */
    open(sectionId: string, nodeId: string) {
      act(() =>
        setSiteEditor({
          selection: { sectionId, nodeId },
          editing: { sectionId, nodeId },
        }),
      );
      return frame().querySelector<HTMLElement>(`[data-node="${nodeId}"]`)!;
    },
    editing: () => siteEditorState().editing,
    /** The other person's edit arrives. */
    other(edit: (site: Site) => Site) {
      const before = editor.tabs[0]!;
      const ops = tabBroadcastOps(before, { ...before, site: edit(before.site!) });
      act(() => {
        for (const op of ops) editor.applyRemoteOp(remoteRoomOp(op, [before]));
      });
    },
  };
}
