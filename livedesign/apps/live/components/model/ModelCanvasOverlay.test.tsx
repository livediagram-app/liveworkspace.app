// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { LaidOutPage } from '@livedesign/design';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { modelView } from './model-view-test-utils';

const canvas = vi.hoisted(() => ({ el: null as HTMLCanvasElement | null }));
vi.mock('@/lib/model-editor/live-canvas', async (real) => ({
  ...(await real<typeof import('@/lib/model-editor/live-canvas')>()),
  useLiveCanvas: () => canvas.el,
}));

const { ModelCanvasOverlay } = await import('./ModelCanvasOverlay');

afterEach(cleanup);

// docs/specs/032-model/model-pages.md "The viewport": a browser with no WebGL.
it('says the 3D view could not load where a viewport cannot be made, and never breaks the canvas', () => {
  canvas.el = document.createElement('canvas');
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { view } = modelView([]);
  const noWebGl = {
    ...view,
    builder: {},
    runtime: {
      ModelScene: class {
        constructor() {
          throw new Error('Error creating WebGL context.');
        }
      },
    },
  } as unknown as ModelEditorView;
  const page = {
    id: 'p1',
    kind: 'model',
    name: 'Model',
    rect: { x: 0, y: 0, width: 400, height: 300 },
  } as unknown as LaidOutPage;
  render(<ModelCanvasOverlay pages={[page]} model={noWebGl} zoom={1} spaceHeld={false} />);
  expect(view.fail).toHaveBeenCalled();
});
