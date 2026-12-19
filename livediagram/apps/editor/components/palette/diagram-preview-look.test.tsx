// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import type { Tab } from '@livediagram/document';
import { DiagramPreviewLookProvider, useDiagramPreviewLook } from './diagram-preview-look';
import type { PreviewLook } from '@/lib/diagram-previews';

// docs/specs/010-palette/palette-top-level-categories.md "Diagrams": the previews are drawn in the active tab's look,
// given by the canvas host, and an edit to the tab's elements never reaches the palette.

afterEach(cleanup);

const seen: PreviewLook[] = [];
function Probe() {
  seen.push(useDiagramPreviewLook());
  return null;
}
const tab = (over: Partial<Tab> = {}): Tab => ({
  id: 't',
  name: 'Tab',
  elements: [],
  theme: 'ocean',
  backgroundColor: '#ffffff',
  ...over,
});

describe('the Diagrams previews’ look', () => {
  it('is a Default tab outside an editor', () => {
    seen.length = 0;
    render(<Probe />);
    expect(seen[0]).toEqual({});
  });

  it('is the tab’s look, kept while it is unchanged', () => {
    seen.length = 0;
    const { rerender } = render(
      <DiagramPreviewLookProvider tab={tab()}>
        <Probe />
      </DiagramPreviewLookProvider>,
    );
    expect(seen[0]).toMatchObject({ theme: 'ocean', backgroundColor: '#ffffff' });
    expect(seen[0]).not.toHaveProperty('elements');
    rerender(
      <DiagramPreviewLookProvider tab={tab({ elements: [], name: 'Renamed' })}>
        <Probe />
      </DiagramPreviewLookProvider>,
    );
    expect(seen.at(-1)).toBe(seen[0]);
    rerender(
      <DiagramPreviewLookProvider tab={tab({ theme: 'forest' })}>
        <Probe />
      </DiagramPreviewLookProvider>,
    );
    expect(seen.at(-1)).toMatchObject({ theme: 'forest' });
  });
});
