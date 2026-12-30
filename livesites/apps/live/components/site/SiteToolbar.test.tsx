// @vitest-environment jsdom
// A site tab's toolbar (docs/specs/004-interface-design/site-editor.md "The category bar"): its galleries add sections
// where the library puts them, a flyout can be asked for from outside, Preview Dark, and what a Viewer and a phone get.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useLayoutEffect, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livesites/design';
import { insertSection, type Site } from '@livesites/design/site';
import { blankSite, buildSection } from '@livesites/templates/site';
import { EditorContext } from '@/app/site/[id]/EditorContext';
import { VARIANT_DRAG_TYPE } from './library/library-model';
import {
  requestBarFlyout,
  resetSiteEditorForTests,
  setSiteEditor,
  siteEditorState,
} from './site-editor-store';

const env = { phone: false, describe: false, guest: false };
const asked = vi.fn();
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => env.phone,
}));
vi.mock('./site-view', async (orig) => {
  const view = { fit: vi.fn(), section: vi.fn() };
  return { ...(await orig<object>()), useSiteView: () => view };
});
vi.mock('@/hooks/ui/useToast', () => ({
  useToast: () => ({ info: vi.fn(), action: vi.fn(), error: vi.fn() }),
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('./library/describe-client', async (orig) => ({
  ...(await orig<object>()),
  useDescribeSender: () => (env.describe ? vi.fn() : null),
}));
vi.mock('./library/DescribeSignInGate', async (orig) => ({
  ...(await orig<object>()),
  useDescribeSignIn: () => ({
    ask: () => {
      asked();
      return env.guest;
    },
  }),
}));
vi.mock('./library/DescribeNewOne', () => ({
  DescribeNewOne: ({ onSection }: { onSection: (s: object) => void }) => (
    <button type="button" onClick={() => onSection({ variant: 'cta.centred', kind: 'cta' })}>
      Write It
    </button>
  ),
}));

const { SiteToolbar } = await import('./SiteToolbar');

let tab: Tab;
function Harness({ level = 'edit', takePart = true }: { level?: string; takePart?: boolean }) {
  const [tabs, setTabs] = useState<Tab[]>([tab]);
  useLayoutEffect(() => {
    tab = tabs[0]!;
  }, [tabs]);
  const ctx = {
    activeTab: tabs[0],
    commitTabs: (fn: (ts: Tab[]) => Tab[]) => setTabs(fn),
    can: { level, takePart },
    isReadOnly: level !== 'edit',
    embedMode: false,
    sessionCommunity: null,
    hydrated: true,
  };
  return (
    <EditorContext.Provider value={ctx as never}>
      <SiteToolbar hidden={false} />
    </EditorContext.Provider>
  );
}
const kindsOnPage = () =>
  tab.site!.sections.filter((s) => s.pageId === tab.site!.pages[0]!.id).map((s) => s.kind);
const cards = () => [...document.querySelectorAll<HTMLElement>('[data-section-card]')];
const card = (id: string) =>
  cards()
    .filter((c) => c.dataset.sectionCard === id)
    .at(-1)!;
const button = (name: string | RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
  resetSiteEditorForTests();
  vi.clearAllMocks();
  Object.assign(env, { phone: false, describe: false, guest: false });
  const base = blankSite('Shop');
  const site: Site = insertSection(
    { ...base, sections: base.sections.filter((s) => s.pageId !== base.pages[0]!.id) },
    base.pages[0]!.id,
    buildSection('features.grid'),
  );
  tab = { id: 't', name: 'Site', elements: [], site };
});
afterEach(cleanup);

describe('adding a section from the bar', () => {
  it('opens on the kind asked for from outside, and a press adds it at the aimed place', async () => {
    const pageId = tab.site!.pages[0]!.id;
    render(<Harness />);
    act(() => {
      setSiteEditor({ insertAt: { pageId, index: 0 } });
      requestBarFlyout('hero');
    });
    await waitFor(() => expect(card('hero.centred')).toBeTruthy());
    expect(siteEditorState().barRequest).toBeNull();
    fireEvent.click(card('hero.centred'));
    expect(kindsOnPage()).toEqual(['hero', 'features']);
  });

  it('drops the aimed place when its flyout closes with nothing added', async () => {
    const pageId = tab.site!.pages[0]!.id;
    render(<Harness />);
    act(() => {
      setSiteEditor({ insertAt: { pageId, index: 0 } });
      requestBarFlyout('hero');
    });
    await waitFor(() => expect(card('hero.centred')).toBeTruthy());
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await waitFor(() => expect(siteEditorState().insertAt).toBeNull());
    expect(kindsOnPage()).toEqual(['features']);
  });

  it('gives a dragged card its layout for the page to drop', async () => {
    render(<Harness />);
    act(() => requestBarFlyout('hero'));
    await waitFor(() => expect(card('hero.centred')).toBeTruthy());
    const setData = vi.fn();
    fireEvent.dragStart(card('hero.centred'), { dataTransfer: { setData } });
    expect(setData).toHaveBeenCalledWith(VARIANT_DRAG_TYPE, 'hero.centred');
  });

  it('gives a Viewer the devices and Preview Dark, and nothing to add', () => {
    render(<Harness level="view" takePart={false} />);
    act(() => requestBarFlyout('hero'));
    expect(cards()).toHaveLength(0);
    expect(button('Preview Dark')).toBeTruthy();
  });

  it('draws nothing without a site', () => {
    tab = { id: 't', name: 'Site', elements: [] };
    expect(render(<Harness />).container.firstChild).toBeNull();
  });
});

describe('Describe', () => {
  it('writes a section and adds it', async () => {
    env.describe = true;
    render(<Harness />);
    fireEvent.click(button('Describe'));
    expect(button('Describe').getAttribute('aria-expanded')).toBe('true');
    fireEvent.click((await screen.findAllByRole('button', { name: 'Write It' })).at(-1)!);
    expect(kindsOnPage()).toEqual(['features', 'cta']);
  });

  it('asks a guest to sign in instead of opening', () => {
    env.describe = true;
    env.guest = true;
    render(<Harness />);
    fireEvent.click(button('Describe'));
    expect(asked).toHaveBeenCalled();
    expect(button('Describe').getAttribute('aria-expanded')).toBe('false');
  });
});

describe('Preview Dark', () => {
  it('draws the page dark and back, changing nothing on the site', () => {
    const before = tab.site;
    render(<Harness />);
    fireEvent.click(button('Preview Dark'));
    expect(siteEditorState().scheme).toBe('dark');
    fireEvent.click(button('Preview Dark'));
    expect(siteEditorState().scheme).toBe('light');
    expect(tab.site).toBe(before);
  });

  it('is left out for a site that is always dark', () => {
    const site = tab.site!;
    tab = { ...tab, site: { ...site, theme: { ...site.theme, darkMode: 'always' } } };
    render(<Harness />);
    expect(screen.queryByRole('button', { name: 'Preview Dark' })).toBeNull();
  });
});

describe('on a phone', () => {
  it('opens Pages, and Design only while something is selected', () => {
    env.phone = true;
    render(<Harness />);
    fireEvent.click(button('Pages'));
    expect(siteEditorState().panel).toBe('pages');
    fireEvent.click(button('Pages'));
    expect(siteEditorState().panel).toBeNull();
    expect(screen.queryByRole('button', { name: 'Design' })).toBeNull();
    act(() => setSiteEditor({ selection: { sectionId: tab.site!.sections[0]!.id } }));
    fireEvent.click(button('Design'));
    expect(siteEditorState().panel).toBe('design');
    expect(screen.queryByRole('button', { name: 'Preview Dark' })).toBeNull();
  });
});
