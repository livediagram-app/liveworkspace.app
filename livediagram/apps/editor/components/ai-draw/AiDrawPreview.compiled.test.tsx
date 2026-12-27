// @vitest-environment jsdom
// A waiting draft's picture (docs/specs/024-agents/ai-drawing.md "The tool") as the editor's build runs it, through the
// React Compiler: icons take their placeholders' place when the glyph catalogues land after it is drawn.
import { render, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { AiDrawDraft } from '@livediagram/api-schema';
import { createShape, type Tab } from '@livediagram/document';

const { AiDrawPreview } = await vi.importActual<typeof import('./AiDrawPreview')>(
  './AiDrawPreview?compiled',
);

it('draws its icons once the catalogues are in', async () => {
  const draft = {
    preview: [{ ...createShape('icon', 0, 0), iconId: 'house' }],
    touched: [],
    counts: { added: 1, changed: 0, removed: 0 },
    lines: [],
  } as unknown as AiDrawDraft;
  const { container } = render(
    <AiDrawPreview
      tab={{ id: 't', name: 'Flow', elements: [] } as Tab}
      draft={draft}
      images={null}
      busy={false}
      onAccept={vi.fn()}
      onTryAgain={vi.fn()}
      onDiscard={vi.fn()}
    />,
  );
  const before = container.innerHTML;
  expect(before).toContain('<svg');
  await waitFor(() => expect(container.innerHTML).not.toBe(before));
});
