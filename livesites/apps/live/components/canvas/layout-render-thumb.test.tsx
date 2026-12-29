// @vitest-environment jsdom

// A layout's tile is the layout itself, rendered (docs/specs/007-editor/pages-mode.md "Layouts"): what pressing it
// puts on the page.
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  layOutPages,
  newWireframePage,
  pageDeviceClass,
  type Element,
  type Tab,
} from '@livesites/design';
import { buildPageLayout, layoutCatalogueFor } from '@livesites/templates';
import { createStockColourProjector, plainPaper } from '@/lib/stock-colour-projector';
import { themeViewMap } from '@/lib/themes';
import { LayoutRenderThumb, layoutRenderSvg, PAGE_PAPER_DARK } from './layout-render-thumb';
import { LayoutThumb } from './layout-thumb';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

afterEach(() => cleanup());

// docs/specs/007-editor/pages-mode.md "The layout gallery": every wireframe layout's tile renders within
// budget, since the gallery can show them all.
describe('layout tiles', () => {
  const [screen] = layOutPages([newWireframePage('s')]);
  const flow = {
    id: 't',
    name: 'T',
    elements: [],
    pages: [newWireframePage('s')],
  } as unknown as Tab;
  const layouts = layoutCatalogueFor('wireframe', pageDeviceClass(screen!)).layouts;

  it('draw the layout as it lands, framed to the page', () => {
    const svg = layoutRenderSvg(flow, screen!, layouts[0]!.id);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain(`viewBox="${screen!.rect.x} ${screen!.rect.y}`);
  });

  it('render as markup sized to the tile', () => {
    const { container } = render(
      <LayoutRenderThumb layout={layouts[0]!.id} page={screen!} width={100} tab={flow} />,
    );
    const tile = container.querySelector<HTMLElement>('[data-layout-render-thumb]')!;
    expect(tile.style.width).toBe('100px');
    expect(tile.querySelector('svg')).not.toBeNull();
  });

  it('is drawn again when the tab takes another drawing style', () => {
    const tile = (finish?: Tab['finish']) => (
      <LayoutRenderThumb
        layout={layouts[0]!.id}
        page={screen!}
        width={100}
        tab={{ ...flow, ...(finish ? { finish } : {}) }}
      />
    );
    const { container, rerender } = render(tile());
    const clean = container.innerHTML;
    rerender(tile('sketch'));
    expect(container.innerHTML).not.toBe(clean);
  });

  it('fall back to the wireframe outside an editor', () => {
    const { container } = render(<LayoutThumb layout={layouts[0]!.id} page={screen!} />);
    expect(container.querySelector('[data-layout-render-thumb]')).toBeNull();
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('draw a plain page in dark chrome on the dark paper', () => {
    expect(layoutRenderSvg(flow, screen!, layouts[0]!.id, 'dark')).toContain(PAGE_PAPER_DARK);
  });

  it('render all of them quickly enough for the whole gallery', () => {
    const t = cpuNowMs();
    for (const l of layouts) layoutRenderSvg(flow, screen!, l.id);
    expect(cpuNowMs() - t).toBeLessThan(cpuBudgetMs(1000));
  });

  it('render all of them in dark chrome, with the paper walks, quickly enough for the whole gallery', () => {
    const t = cpuNowMs();
    for (const l of layouts) layoutRenderSvg(flow, screen!, l.id, 'dark');
    expect(cpuNowMs() - t).toBeLessThan(cpuBudgetMs(1000));
  });

  // docs/specs/011-theme/light-and-dark.md "Ink marks on the plain paper stay seen": a tile on the dark paper lifts
  // what the paper sinks as the canvas does, so a primary button is the canvas's mid slate, not slate on slate.
  it('draw a dark tile’s ink button as the canvas draws it', () => {
    const placed = buildPageLayout('wf-sign-in', screen!);
    const drawn = createStockColourProjector()(
      placed,
      'dark',
      themeViewMap(undefined, 'dark'),
      plainPaper('dark'),
    );
    const fills = (els: readonly Element[]) =>
      els.map((el) => (el as { fillColor?: string }).fillColor);
    const lifted = fills(drawn).filter(
      (fill, i) => fill !== fills(placed)[i] && fills(placed)[i] === PAGE_PAPER_DARK,
    );
    expect(lifted.length).toBeGreaterThan(0);
    const svg = layoutRenderSvg(flow, screen!, 'wf-sign-in', 'dark');
    for (const fill of lifted) expect(svg).toContain(fill);
    // In light chrome the button keeps its ink.
    expect(layoutRenderSvg(flow, screen!, 'wf-sign-in', 'light')).not.toContain(lifted[0]);
  });
});
