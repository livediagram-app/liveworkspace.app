// @vitest-environment jsdom
// A section added or duplicated is selected and glided into view (site-editor.md "Sections").
import { act, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildSection } from '@livesites/templates/site';
import { defaultSiteTheme, type Site } from '@livesites/design/site';
import { setSiteEditor, siteEditorState } from './site-editor-store';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const glide = vi.fn();
let site: Site;
const commit = vi.fn((fn: (s: Site) => Site) => {
  site = fn(site);
});

vi.mock('./useSite', () => ({ useSite: () => ({ commit, site }) }));
vi.mock('./site-view', () => ({ useSiteView: () => ({ section: glide }) }));
vi.mock('@/hooks/ui/useToast', () => ({
  useToast: () => ({ info: vi.fn(), action: vi.fn() }),
}));
vi.mock('@/app/site/[id]/EditorContext', () => ({ useOptionalEditorContext: () => null }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const { useSectionActions } = await import('./useSectionActions');

const probe: { current: ReturnType<typeof useSectionActions> | null } = { current: null };
function Probe() {
  const actions = useSectionActions();
  useLayoutEffect(() => {
    probe.current = actions;
  });
  return null;
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 0;
  });
  site = {
    v: 1,
    settings: { name: 'Fieldwork' },
    theme: defaultSiteTheme(),
    pages: [{ id: 'p1', route: '/', title: 'Home' }],
    sections: [{ ...buildSection('features.grid'), pageId: 'p1' }],
  };
  setSiteEditor({ pageId: 'p1', selection: null });
  const host = document.createElement('div');
  document.body.append(host);
  act(() => createRoot(host).render(<Probe />));
});

afterEach(() => {
  vi.unstubAllGlobals();
  glide.mockClear();
  document.body.innerHTML = '';
});

describe('useSectionActions', () => {
  it('selects a duplicated section and glides to it, so its toolbar never vanishes out of sight', () => {
    const original = site.sections[0]!.id;
    act(() => probe.current!.duplicate(original));
    const copy = site.sections.find((s) => s.id !== original)!;
    expect(siteEditorState().selection).toEqual({ sectionId: copy.id });
    expect(glide).toHaveBeenCalledWith('p1', copy.id, siteEditorState().breakpoint, true);
  });

  it('glides to an inserted section too', () => {
    let id = '';
    act(() => {
      id = probe.current!.insert('faq.list', 'p1');
    });
    expect(glide).toHaveBeenCalledWith('p1', id, siteEditorState().breakpoint, true);
  });
});
