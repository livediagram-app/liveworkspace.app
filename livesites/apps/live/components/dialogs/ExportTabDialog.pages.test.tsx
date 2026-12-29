// @vitest-environment jsdom

// Pages mode's Export dialog (docs/specs/007-editor/pages-mode.md "Export"): a page's PDF, PNG and SVG and the
// tab's JSON, and there is no "Hidden layers" option, as the mode has no Layers (docs/specs/006-design/layers.md "Retired: the Layers panel").

import { setCurrentPageKind } from '@/lib/current-page-kind';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, layOutPages, newWireframePage, pagesOf, type Tab } from '@livesites/design';
import { ExportTabDialog } from './ExportTabDialog';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@liveworkspace/workbench/lib/icon-registry', async (orig) => ({
  ...(await orig<typeof import('@liveworkspace/workbench/lib/icon-registry')>()),
  ensureIconCatalogs: vi.fn(async () => {}),
}));

afterEach(cleanup);

const box = { ...createShape('square', 0, 0), id: 'box', layerId: 'hidden' };
const tab = {
  id: 't',
  name: 'Brand',
  elements: [box],
  layers: [
    { id: 'default', name: 'Layer 1' },
    { id: 'hidden', name: 'Hidden', visible: false },
  ],
  pages: [newWireframePage('home'), { ...newWireframePage('about'), name: 'About' }],
} as unknown as Tab;
const pages = layOutPages(pagesOf(tab));

const open = (withPages = true) =>
  render(
    <ExportTabDialog
      tab={tab}
      designName="Doc"
      onClose={vi.fn()}
      {...(withPages ? { pages } : {})}
    />,
  );

const preview = () => screen.findByTestId('export-preview');

describe('ExportTabDialog, Pages', () => {
  it('offers the page formats and JSON alone', () => {
    open();
    for (const name of [/^PDF/, /^PNG/, /^SVG/, /^JSON/])
      expect(screen.getByRole('button', { name })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Logo Kit|Photo|3D Print/ })).toBeNull();
  });

  // Bare, the preview SVG was named by every word on the page (a screen reader read the whole page out).
  it('names its preview as one picture, of the page or the tab', async () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: /^PNG/ }));
    const page = await preview();
    expect(page.getAttribute('role')).toBe('img');
    expect(page.getAttribute('aria-label')).toBe('The page as it will download');
    cleanup();
    open(false);
    fireEvent.click(screen.getByRole('button', { name: /^PNG/ }));
    const whole = await preview();
    expect(whole.getAttribute('role')).toBe('img');
    expect(whole.getAttribute('aria-label')).toBe('The tab as it will download');
  });

  it('offers no Hidden layers option', async () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: /^SVG/ }));
    await preview();
    expect(screen.queryByText('Hidden layers')).toBeNull();
  });

  it('offers no Hidden layers option outside Pages either, with a layer hidden', async () => {
    open(false);
    fireEvent.click(screen.getByRole('button', { name: /^SVG/ }));
    await preview();
    expect(screen.queryByText('Hidden layers')).toBeNull();
  });
});

describe('ExportTabDialog, One page', () => {
  // One page starts on the page in view, not the first (pages-mode.md "Export").
  it('starts One page on the page in view', () => {
    setCurrentPageKind('wireframe', 'about');
    open();
    fireEvent.click(screen.getByRole('button', { name: /^PNG/ }));
    expect(screen.getByLabelText<HTMLSelectElement>('Page to export').value).toBe('1');
    setCurrentPageKind(null);
    cleanup();
    open();
    fireEvent.click(screen.getByRole('button', { name: /^PNG/ }));
    expect(screen.getByLabelText<HTMLSelectElement>('Page to export').value).toBe('0');
  });
});
