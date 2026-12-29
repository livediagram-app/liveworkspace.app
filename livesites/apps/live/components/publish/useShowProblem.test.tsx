// @vitest-environment jsdom
// Show Me (publishing.md "The Publish panel" 5): it opens the problem's page, selects its element and glides its
// section into view on that page, the glide adding a section uses.
import { act, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Site } from '@livesites/design/site';
import { setSiteEditor, siteEditorState } from '@/components/site/site-editor-store';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const glide = vi.fn();
const node = (id: string, children: unknown[] = []) => ({ id, type: 'stack', props: {}, children });
const site = {
  v: 1,
  settings: { name: 'Bakery' },
  theme: {},
  pages: [
    { id: 'home', route: '/', title: 'Home' },
    { id: 'menu', route: '/menu', title: 'Menu' },
  ],
  sections: [{ id: 's2', pageId: 'menu', kind: 'list', root: node('s2-root', [node('pic')]) }],
} as unknown as Site;

vi.mock('@/components/site/useSite', () => ({ useSite: () => ({ site }) }));
vi.mock('@/components/site/site-view', () => ({ useSiteView: () => ({ section: glide }) }));

const { useShowProblem } = await import('./useShowProblem');

const probe: { current: ReturnType<typeof useShowProblem> | null } = { current: null };
function Probe() {
  const show = useShowProblem();
  useLayoutEffect(() => {
    probe.current = show;
  });
  return null;
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 0;
  });
  setSiteEditor({ pageId: 'home', selection: null });
  const host = document.createElement('div');
  document.body.append(host);
  act(() => createRoot(host).render(<Probe />));
});

afterEach(() => {
  vi.unstubAllGlobals();
  glide.mockClear();
  document.body.innerHTML = '';
});

describe('Show Me', () => {
  it('opens the page, selects the element and glides its section into view', () => {
    const go = probe.current?.({
      code: 'x',
      route: '/menu',
      nodeId: 'pic',
      message: '',
      blocking: false,
    });
    act(() => go?.());
    expect(siteEditorState().pageId).toBe('menu');
    expect(siteEditorState().selection).toEqual({ sectionId: 's2', nodeId: 'pic' });
    expect(glide).toHaveBeenCalledWith('menu', 's2', siteEditorState().breakpoint, true);
  });
});
