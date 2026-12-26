// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BoxedElement, Tab } from '@livedocuments/document';
import { useElementPicture } from './useElementPicture';

// docs/specs/008-canvas/element-menu-quick-bar.md "Resources": the picture over the list is the element itself, its
// kind and style as the canvas draws them, never a stand-in shape.
const view = vi.hoisted(() => ({
  tab: { id: 't', name: 'Tab', elements: [] } as unknown as Tab,
  appearance: 'light' as 'light' | 'dark',
  blob: { status: 'loading' } as { status: 'loading' } | { status: 'ready'; src: string },
}));
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useEditorContext: () => ({
    activeTab: view.tab,
    imageContext: { ownerId: 'o', documentId: 'd', shareCode: null },
  }),
}));
vi.mock('@/hooks/ui/useAppearance', () => ({
  useAppearance: () => ({ appearance: view.appearance }),
}));
vi.mock('@/hooks/persistence/useImageBlobUrl', () => ({ useImageBlobUrl: () => view.blob }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIconCatalogs', () => ({
  useIconCatalogs: () => true,
}));

const shape = (over: Record<string, unknown>) =>
  ({ id: 's', type: 'shape', x: 0, y: 0, width: 160, height: 80, ...over }) as BoxedElement;

const picture = (el: BoxedElement) => renderHook(() => useElementPicture(el)).result.current!;

const BLANK = { id: 't', name: 'Tab', elements: [] } as unknown as Tab;

beforeEach(() => {
  view.tab = BLANK;
  view.appearance = 'light';
  view.blob = { status: 'loading' };
});

describe('useElementPicture', () => {
  it("draws the element's own kind and style, not a fixed shape", () => {
    const ellipse = picture(
      shape({ shape: 'circle', fillColor: '#fee2e2', strokeColor: '#dc2626', label: 'Start' }),
    );
    expect(ellipse.markup).toContain('<ellipse');
    expect(ellipse.markup).toContain('#fee2e2');
    expect(ellipse.markup).toContain('#dc2626');
    expect(ellipse.markup).toContain('Start');
    const diamond = picture(shape({ shape: 'diamond', fillColor: '#dbeafe', label: 'Decide' }));
    expect(diamond.markup).not.toContain('<ellipse');
    expect(diamond.markup).toContain('#dbeafe');
    expect(diamond.markup).toContain('Decide');
    expect(diamond.markup).not.toBe(ellipse.markup);
  });

  it('draws a tagged card in its colour', () => {
    view.tab = { ...BLANK, tagColours: [{ tag: 'urgent', color: '#e11d48' }] };
    const card = picture(shape({ shape: 'card', label: 'Pay', tags: ['Urgent'] }));
    expect(card.markup).toContain('#e11d48');
  });

  it('frames the element where it sits, at its proportions', () => {
    const p = picture(shape({ shape: 'square', x: 300, y: 200, width: 200, height: 100 }));
    expect(p.viewBox).toBe('292 192 216 116');
    expect(p.width / p.height).toBeCloseTo(216 / 116, 1);
  });

  it("sits on this viewer's canvas: light paper in light, dark in dark", () => {
    const light = picture(shape({ shape: 'square' }));
    view.appearance = 'dark';
    const dark = picture(shape({ shape: 'square' }));
    expect(light.paper).not.toBe(dark.paper);
  });

  it("draws a picture's bytes once the canvas's blob URL is ready", () => {
    const img = { id: 'i', type: 'image', x: 0, y: 0, width: 120, height: 90, imageId: 'img-1' };
    expect(picture(img as BoxedElement).markup).not.toContain('blob:pic');
    view.blob = { status: 'ready', src: 'blob:pic' };
    expect(picture(img as BoxedElement).markup).toContain('blob:pic');
  });

  it("sits on the filled page it is on, in that page's colour, and on plain paper on a plain page", () => {
    const el = shape({ shape: 'square', x: 40, y: 40, width: 120, height: 60 });
    const page = { id: 'p', orientation: 'landscape' };
    view.tab = { ...BLANK, pages: [page] } as unknown as Tab;
    expect(picture(el).paper).toBe('#ffffff');
    view.tab = {
      ...BLANK,
      pages: [{ ...page, background: { fill: { kind: 'solid', color: '#0f172a' } } }],
    } as unknown as Tab;
    expect(picture(el).paper.toLowerCase()).toBe('#0f172a');
  });
});
