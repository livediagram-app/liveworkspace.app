// @vitest-environment jsdom
// A file dragged from the Explorer over a canvas (linked-files.md "Placing one"): the outline, and what the drop carries.
import { act, fireEvent, render } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FILE_DRAG_MIME } from '@liveworkspace/files/drag';
import { FileDropOutline } from './FileDropOutline';
import { droppedFile, overWithFile } from './linked-file-drag';

vi.mock('./linked-file-reads', () => ({ linkedFileReads: { read: vi.fn(async () => ({})) } }));

const transfer = (data: Record<string, string>) =>
  ({
    types: Object.keys(data),
    getData: (type: string) => data[type] ?? '',
  }) as unknown as DataTransfer;
const carried = (file: unknown) => transfer({ [FILE_DRAG_MIME]: JSON.stringify(file) });
const pdf = { id: 'f1', name: 'Contract.pdf', group: 'pdf' };

function Canvas({ placing = true }: { placing?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <>
      <main>
        <div ref={ref} data-testid="canvas" />
        <div data-floating-panel="" data-testid="panel" />
      </main>
      <FileDropOutline
        zoom={2}
        wrapperRef={ref}
        sizeAt={placing ? () => ({ width: 300, height: 380 }) : undefined}
      />
    </>
  );
}
const at = (el: Element, clientX = 400, clientY = 500) => {
  const over = new MouseEvent('dragover', { bubbles: true, clientX, clientY });
  act(() => void el.dispatchEvent(over));
};
const outline = () => document.querySelector<HTMLElement>('[data-file-drop-outline]');

describe('the drop outline', () => {
  it('follows the pointer at the size the file lands, and goes when the drag ends', () => {
    const { getByTestId } = render(<Canvas />);
    const canvas = getByTestId('canvas');
    at(canvas);
    expect(outline()).toBeNull();
    fireEvent.dragStart(canvas, { dataTransfer: carried(pdf) });
    expect(outline()).toBeNull();
    at(canvas);
    expect(outline()!.style.cssText).toContain(
      'left: 100px; top: 120px; width: 600px; height: 760px',
    );
    // Over a panel on the canvas, and off the canvas: nowhere to land.
    at(getByTestId('panel'));
    expect(outline()).toBeNull();
    at(canvas);
    expect(outline()).not.toBeNull();
    at(document.body);
    expect(outline()).toBeNull();
    at(canvas);
    fireEvent.dragEnd(canvas);
    expect(outline()).toBeNull();
  });

  it('is for a file of the Explorer’s, where one can be placed', () => {
    const { getByTestId, unmount } = render(<Canvas />);
    fireEvent.dragStart(getByTestId('canvas'), { dataTransfer: transfer({ Files: '' }) });
    at(getByTestId('canvas'));
    expect(outline()).toBeNull();
    unmount();
    const view = render(<Canvas placing={false} />);
    fireEvent.dragStart(view.getByTestId('canvas'), { dataTransfer: carried(pdf) });
    at(view.getByTestId('canvas'));
    expect(outline()).toBeNull();
  });
});

describe('a drop', () => {
  it('gives the file as an element keeps it', () => {
    const e = { dataTransfer: carried({ ...pdf, url: 'https://x.example/signed' }) };
    expect(overWithFile(e)).toBe(true);
    expect(droppedFile(e)).toEqual(pdf);
  });

  it('gives nothing for anything else, or a file no element could keep', () => {
    for (const dataTransfer of [
      transfer({ Files: '' }),
      transfer({ [FILE_DRAG_MIME]: '{' }),
      carried({ ...pdf, id: 'a/../b' }),
      carried(null),
    ])
      expect(droppedFile({ dataTransfer })).toBeNull();
    expect(overWithFile({ dataTransfer: transfer({ Files: '' }) })).toBe(false);
  });
});
