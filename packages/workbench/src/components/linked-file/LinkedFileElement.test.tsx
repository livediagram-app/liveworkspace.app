// @vitest-environment jsdom
// What is drawn of a linked file (linked-files.md "What is drawn"), for each reader.
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LinkedFile } from '@liveworkspace/element-model/linked-file';
import type { LinkedFileRead } from './linked-file-reads';
import { LinkedFileElement } from './LinkedFileElement';
import { linkedFileDesk } from './linked-file-desk';
import { tellLinkedFileName, useNamedByFile } from './linked-file-names';
import { linkedFileWords as words } from './linked-file-words';

const h = vi.hoisted(() => ({
  read: { status: 'loading' } as unknown,
  thumb: null as string | null,
  address: null as string | null,
  lookAgain: vi.fn(async () => {}),
  take: vi.fn(),
  ask: vi.fn(),
}));
vi.mock('./linked-file-reads', () => ({
  linkedFileReads: {
    get: () => h.read,
    watch: () => () => {},
    lookAgain: h.lookAgain,
  },
}));
vi.mock('./linked-file-pictures', () => ({
  takeLinkedThumb: (...args: unknown[]) => {
    h.take(...args);
    return { url: Promise.resolve(h.thumb), release: () => {} };
  },
  linkedFileAddress: async (id: string) => {
    h.ask(id);
    return h.address;
  },
}));

const photo: LinkedFile = { id: 'p', name: 'Roof.jpg', group: 'image', width: 4032, height: 3024 };
const pdf: LinkedFile = { id: 'c', name: 'Contract.pdf', group: 'pdf', pages: 14 };
const here = (file: object, title: string): LinkedFileRead =>
  ({ status: 'here', item: { title }, file: { size: 10, ...file } }) as unknown as LinkedFileRead;

const draw = (file: LinkedFile, more: object = {}) =>
  render(
    <LinkedFileElement
      element={{ id: 'el', width: 312, height: 380, linkedFile: file }}
      canChoose
      goneRow
      picture={(source, name) => (
        <div data-testid="picture" data-status={source.status} data-name={name}>
          {source.status === 'ready' ? source.src : ''}
        </div>
      )}
      {...more}
    />,
  );

beforeEach(() => {
  h.read = { status: 'loading' };
  h.thumb = null;
  h.address = null;
  vi.clearAllMocks();
});
afterEach(() => linkedFileDesk.close());

describe('what its element is read out as', () => {
  const called = () => renderHook(() => useNamedByFile({ type: 'image', linkedFile: pdf }));
  afterEach(() => act(() => tellLinkedFileName(pdf.id, null)));

  it('is the name of now, through a spell with no answer, and the stored one once it is gone', () => {
    const { result } = called();
    h.read = here({ group: 'pdf', pages: 14 }, 'Signed.pdf');
    draw(pdf).unmount();
    expect(result.current.linkedFile.name).toBe('Signed.pdf');
    h.read = { status: 'loading' };
    draw(pdf).unmount();
    expect(result.current.linkedFile.name).toBe('Signed.pdf');
    h.read = { status: 'gone' };
    draw(pdf);
    expect(result.current.linkedFile.name).toBe('Contract.pdf');
  });
});

describe('a photo', () => {
  it('is a picture with no frame, its thumbnail first', async () => {
    h.read = here({ group: 'image', thumb: 7, width: 4032, height: 3024 }, 'Roof West.jpg');
    h.thumb = 'blob:thumb';
    draw(photo);
    expect(await screen.findByText('blob:thumb')).toBeTruthy();
    // The name it has now, not the one it was placed with.
    expect(screen.getByTestId('picture').dataset.name).toBe('Roof West.jpg');
    expect(document.querySelector('[data-linked-file-name]')).toBeNull();
    expect(h.ask).not.toHaveBeenCalled();
  });

  it('is drawn from the file itself where the thumbnail is too small, or there is none', async () => {
    h.read = here({ group: 'image', thumb: 7, width: 4032, height: 3024 }, 'Roof.jpg');
    h.thumb = 'blob:thumb';
    h.address = '/content';
    draw(photo, { element: { id: 'el', width: 2000, height: 1500, linkedFile: photo } });
    expect(await screen.findByText('/content')).toBeTruthy();
  });

  it('waits as any picture does', () => {
    draw(photo);
    expect(screen.getByTestId('picture').dataset.status).toBe('loading');
  });

  it('that no browser draws is shown as any file is, and looked at again', async () => {
    h.read = here({ group: 'image' }, 'Scan.tiff');
    draw({ ...photo, name: 'Scan.tiff' });
    expect(await screen.findByText('Scan.tiff')).toBeTruthy();
    expect(screen.getByText('tiff')).toBeTruthy();
    expect(h.lookAgain).toHaveBeenCalledWith('p');
  });
});

describe('any other file', () => {
  it('is a frame with its name and one fact over its first page', async () => {
    h.read = here({ group: 'pdf', pages: 14, thumb: 3 }, 'Contract Signed.pdf');
    h.thumb = 'blob:page';
    draw(pdf);
    expect(screen.getByText('Contract Signed.pdf')).toBeTruthy();
    expect(screen.getByText('14 pages')).toBeTruthy();
    await vi.waitFor(() =>
      expect(document.querySelector('img')?.getAttribute('src')).toBe('blob:page'),
    );
  });

  it('with no thumbnail shows its sign and extension, and asks for none', () => {
    h.read = here({ group: 'other', size: 88_064 }, 'Costs.xlsx');
    draw({ id: 'x', name: 'Costs.xlsx', group: 'other' });
    expect(screen.getByText('xlsx')).toBeTruthy();
    expect(screen.getByText('86 KB')).toBeTruthy();
    expect(h.take).not.toHaveBeenCalled();
  });

  it('not answered yet keeps its frame, named as it was last seen', () => {
    draw(pdf);
    expect(screen.getByText('Contract.pdf')).toBeTruthy();
    expect(screen.getByRole('status', { name: words.loading('Contract.pdf') })).toBeTruthy();
  });
});

describe('gone', () => {
  beforeEach(() => {
    h.read = { status: 'gone' };
  });

  it.each([photo, pdf])('says so and asks for nothing of it ($name)', (file) => {
    draw(file);
    expect(screen.getByText(words.gone)).toBeTruthy();
    expect(screen.getByText(words.goneLine)).toBeTruthy();
    expect(screen.getByText(file.name)).toBeTruthy();
    expect(document.querySelector('img')).toBeNull();
    expect(h.take).not.toHaveBeenCalled();
    expect(h.ask).not.toHaveBeenCalled();
  });

  it('offers another to whoever may choose one, and to nobody else', () => {
    const { rerender } = draw(pdf);
    fireEvent.click(screen.getByRole('button', { name: words.chooseAnother }));
    expect(linkedFileDesk.get()).toEqual({ kind: 'choose', elementId: 'el' });
    rerender(
      <LinkedFileElement
        element={{ id: 'el', width: 312, height: 380, linkedFile: pdf }}
        canChoose={false}
        goneRow
        picture={() => null}
      />,
    );
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('leaves a document’s photo without a name row', () => {
    draw(photo, { goneRow: false });
    expect(screen.queryByText('Roof.jpg')).toBeNull();
    expect(screen.getByText(words.gone)).toBeTruthy();
  });

  it('says less in a small box, and still says it to a screen reader', () => {
    draw(pdf, { element: { id: 'el', width: 60, height: 60, linkedFile: pdf } });
    expect(screen.queryByText(words.gone)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('status').getAttribute('aria-label')).toContain(words.gone);
  });
});

it('draws a hostile name as words', () => {
  h.read = { status: 'gone' };
  const name = 'javascript:alert(1)<img src=x onerror=alert(1)>';
  draw({ ...pdf, name });
  expect(screen.getByText(name)).toBeTruthy();
  expect(document.querySelector('img')).toBeNull();
});
