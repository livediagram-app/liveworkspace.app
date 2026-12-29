// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { createPreviewLook } from './preview-look';

// The active tab's look for a Diagrams (Concepts) gallery's previews (Work Trackers 1922 and 1955): given by the canvas
// host, only its own fields, kept while they are unchanged.

afterEach(cleanup);

type Look = { theme?: string; backgroundColor?: string; defaultTextSize?: number };
const { PreviewLookProvider, usePreviewLook } = createPreviewLook<Look>([
  'theme',
  'backgroundColor',
  'defaultTextSize',
]);

const seen: Look[] = [];
function Probe() {
  seen.push(usePreviewLook());
  return null;
}
type Tab = Look & { elements: unknown[]; name: string };
const tab = (over: Partial<Tab> = {}): Tab => ({
  elements: [],
  name: 'Tab',
  theme: 'ocean',
  defaultTextSize: 16,
  ...over,
});

describe('a preview look', () => {
  it('is empty outside an editor', () => {
    seen.length = 0;
    render(<Probe />);
    expect(seen[0]).toEqual({});
  });

  it('is the tab’s look fields alone, kept while they are unchanged', () => {
    seen.length = 0;
    const { rerender } = render(
      <PreviewLookProvider tab={tab()}>
        <Probe />
      </PreviewLookProvider>,
    );
    expect(seen[0]).toEqual({ theme: 'ocean', defaultTextSize: 16 });
    rerender(
      <PreviewLookProvider tab={tab({ elements: [1], name: 'Renamed' })}>
        <Probe />
      </PreviewLookProvider>,
    );
    expect(seen.at(-1)).toBe(seen[0]);
    rerender(
      <PreviewLookProvider tab={tab({ theme: 'forest' })}>
        <Probe />
      </PreviewLookProvider>,
    );
    expect(seen.at(-1)).toEqual({ theme: 'forest', defaultTextSize: 16 });
  });
});
