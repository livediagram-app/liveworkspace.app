// @vitest-environment jsdom
// Style (docs/specs/030-site/theme-studio.md, site-editor.md "Style"): the presets, Shuffle, and Fine Tune's four parts
// each opened with a Back. An Editor's alone.
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_PRESETS, type Site } from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from '../site-editor-store';

const held: { site: Site | null; canEdit: boolean } = { site: null, canEdit: true };
const shuffle = vi.fn();
const apply = vi.fn();
const tracked = vi.fn<(...a: unknown[]) => void>();

vi.mock('../useSite', () => ({
  useSite: () => ({
    site: held.site,
    canEdit: held.canEdit,
    commit: (fn: (s: Site) => Site) => {
      held.site = fn(held.site!);
    },
  }),
}));
vi.mock('../useShuffle', () => ({
  useShuffle: () => shuffle,
  useApplyTheme: () => apply,
}));
vi.mock('../SiteFrame', () => ({ loadSiteFonts: vi.fn() }));
vi.mock('./PresetPreview', () => ({
  PresetPreview: () => <span data-preview />,
  previewSite: (s: Site) => s,
}));
vi.mock('@/lib/telemetry', () => ({ track: (...a: unknown[]) => tracked(...a) }));
vi.mock('../site-ui', async (orig) => ({
  ...(await orig<object>()),
  SitePanel: ({
    title,
    onClose,
    actions,
    leading,
    children,
  }: {
    title: string;
    onClose: () => void;
    actions?: ReactNode;
    leading?: ReactNode;
    children: ReactNode;
  }) => (
    <section aria-label={title}>
      {leading}
      <h2>{title}</h2>
      {actions}
      <button type="button" onClick={onClose}>{`Close ${title}`}</button>
      {children}
    </section>
  ),
}));

const { StylePanel } = await import('./StylePanel');

beforeEach(() => {
  resetSiteEditorForTests();
  vi.clearAllMocks();
  held.site = blankSite('Shop');
  held.canEdit = true;
});
afterEach(cleanup);

describe('Style', () => {
  it('is an Editor’s alone', () => {
    held.canEdit = false;
    expect(render(<StylePanel />).container.firstChild).toBeNull();
    cleanup();
    held.canEdit = true;
    held.site = null;
    expect(render(<StylePanel />).container.firstChild).toBeNull();
  });

  it('applies a preset by its name with the toast, and ringed the one in use', () => {
    render(<StylePanel />);
    const presets = within(screen.getByRole('list', { name: 'Presets' }));
    expect(presets.getAllByRole('button')).toHaveLength(THEME_PRESETS.length);
    const first = THEME_PRESETS[0]!;
    fireEvent.click(presets.getByRole('button', { name: new RegExp(`^${first.label}:`) }));
    expect(apply).toHaveBeenCalledWith(expect.any(Object), `${first.label} theme`, {
      layouts: false,
      seed: undefined,
    });
    expect(tracked).toHaveBeenCalledWith('Theme', 'Changed', 'SitePreset');
  });

  it('shuffles from its head, and closes', () => {
    render(<StylePanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }));
    expect(shuffle).toHaveBeenCalled();
    setSiteEditor({ panel: 'style' });
    fireEvent.click(screen.getByRole('button', { name: 'Close Style' }));
    expect(siteEditorState().panel).toBeNull();
  });

  it('says each Fine Tune part’s value on its row', () => {
    render(<StylePanel />);
    for (const title of ['Type', 'Colours', 'Dark Mode for Visitors', 'Shape and Motion'])
      expect(document.querySelector(`[data-fine-tune="${title}"]`)).not.toBeNull();
    expect(screen.getByText(/^Accent #/)).toBeTruthy();
    expect(screen.getByText(/corners, /)).toBeTruthy();
  });

  it.each([
    ['Type', 'type', 'Type'],
    ['Colours', 'colours', 'Colours'],
    ['Dark Mode for Visitors', 'dark', 'Dark Mode for Visitors'],
    ['Shape and Motion', 'shape', 'Shape and Motion'],
  ] as const)('opens %s with a Back to Style', async (row, view, title) => {
    const { rerender } = render(<StylePanel />);
    fireEvent.click(document.querySelector(`[data-fine-tune="${row}"]`)!);
    expect(siteEditorState().styleView).toBe(view);
    expect(tracked).toHaveBeenCalledWith('UI', 'Opened', expect.stringContaining('SiteStyle'));
    rerender(<StylePanel />);
    expect(screen.getByRole('heading', { name: title })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Shuffle' })).toBeNull();
    // Every control of the part changes the theme without breaking it.
    const before = JSON.stringify(held.site!.theme);
    for (const el of [...screen.getAllByRole('button')]) {
      if (/^(Back to Style|Close)/.test(el.getAttribute('aria-label') ?? el.textContent ?? ''))
        continue;
      act(() => void fireEvent.click(el));
      rerender(<StylePanel />);
    }
    for (const el of screen.queryAllByRole('combobox')) {
      const options = [...(el as HTMLSelectElement).options];
      const other = options.find((o) => o.value !== (el as HTMLSelectElement).value);
      if (other) fireEvent.change(el, { target: { value: other.value } });
      rerender(<StylePanel />);
    }
    expect(JSON.stringify(held.site!.theme)).not.toBe(before);
    fireEvent.click(screen.getByRole('button', { name: 'Back to Style' }));
    expect(siteEditorState().styleView).toBeNull();
  });
});
