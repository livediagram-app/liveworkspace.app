// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { LaidOutPage } from '@livedesign/design';
import { ExportPagePicker } from './ExportPagePicker';

// The Export dialog's page picker (docs/specs/007-editor/pages-mode.md "Export"): on a phone's sheet it wraps onto
// its own line rather than shrinking beside the segmented control until its label is a clipped "Previe".

const page = (index: number) =>
  ({ id: `p${index}`, index, name: `Page ${index + 1}` }) as unknown as LaidOutPage;

afterEach(cleanup);

describe('ExportPagePicker', () => {
  it('keeps the page picker wide enough to read, so it wraps instead of shrinking', () => {
    const pages = [page(0), page(1)];
    render(
      <ExportPagePicker
        pages={pages}
        page={pages[0]!}
        scope="all"
        format="pdf"
        onScope={() => {}}
        onPick={() => {}}
      />,
    );
    const wrapper = screen.getByRole('combobox', { name: 'Page to preview' }).parentElement!;
    expect(wrapper.className).toContain('min-w-40');
    expect(wrapper.className).not.toContain('min-w-0');
  });
});
