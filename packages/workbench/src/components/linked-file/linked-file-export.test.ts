// @vitest-environment jsdom
// The files of an export (linked-files.md "Exports and everywhere else"): what can be read is drawn, nothing else is, and
// the export never fails or waits long.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { linkedFileExports } from './linked-file-export';

const h = vi.hoisted(() => ({
  read: vi.fn(),
  address: vi.fn<(id: string) => Promise<{ url: string }>>(),
  thumb: vi.fn(),
}));
vi.mock('./linked-file-reads', () => ({
  linkedFileReads: { get: () => ({ status: 'loading' }), read: h.read },
}));
vi.mock('./linked-file-pictures', () => ({ fetchLinkedThumb: h.thumb }));
vi.mock('../../lib/files-client', () => ({ filesClient: { address: h.address } }));

const el = (id: string, group = 'image') => ({
  id: `el-${id}`,
  type: 'image',
  linkedFile: { id, name: `${id}.x`, group },
});
const here = (file: object) => ({
  status: 'here',
  item: { title: 'x' },
  file: { size: 1, ...file },
});
const photo = here({ group: 'image', width: 9600, height: 4800 });

let drawnAt: number[][];
beforeEach(() => {
  drawnAt = [];
  h.read.mockReset().mockResolvedValue(photo);
  h.thumb.mockReset().mockResolvedValue(new Blob(['page'], { type: 'image/webp' }));
  h.address
    .mockReset()
    .mockImplementation(async (id: string) => ({ url: `https://m.example/${id}?sig=1` }));
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, blob: async () => new Blob(['x'], { type: 'image/jpeg' }) })),
  );
  vi.stubGlobal(
    'Image',
    class {
      naturalWidth = 9600;
      naturalHeight = 4800;
      onload = () => {};
      onerror = () => {};
      set src(src: string) {
        queueMicrotask(() => (src.includes('broken') ? this.onerror() : this.onload()));
      }
    },
  );
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: (_: unknown, ...at: number[]) => drawnAt.push(at),
  } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(
    (type) => `data:${type};base64,AA`,
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('an export’s files', () => {
  it('are their own bytes for a photo, no larger than needed, and never an address', async () => {
    const [one, ...rest] = await linkedFileExports([el('p'), { id: 'plain' }, el('p')]);
    expect(rest).toEqual([]);
    expect(one).toMatchObject({ key: 'file:p', href: 'data:image/jpeg;base64,AA' });
    expect(drawnAt).toEqual([[0, 0, 2400, 1200]]);
    expect(h.thumb).not.toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
  });

  it('are the first page of any other, and nothing for one with no thumbnail', async () => {
    h.read.mockImplementation(async (id: string) =>
      here({ group: 'pdf', ...(id === 'c' ? { thumb: 3 } : {}) }),
    );
    const files = await linkedFileExports([el('c', 'pdf'), el('z', 'pdf')]);
    expect(files.map((f) => f.key)).toEqual(['file:c']);
    expect(files[0]!.href).toBe('data:image/png;base64,AA');
    expect(h.address).not.toHaveBeenCalled();
  });

  it('leave out what this person cannot read, and what fails, with the rest still drawn', async () => {
    h.read.mockImplementation(async (id: string) => {
      if (id === 'gone') return { status: 'gone' };
      if (id === 'offline') throw new Error('offline');
      return photo;
    });
    const files = await linkedFileExports([el('gone'), el('offline'), el('p')]);
    expect(files.map((f) => f.key)).toEqual(['file:p']);
    expect(h.address.mock.calls.map(([id]) => id)).toEqual(['p']);
  });

  it('go without a file that never answers', async () => {
    h.read.mockImplementation((id: string) =>
      id === 'slow' ? new Promise(() => {}) : Promise.resolve(photo),
    );
    const files = await linkedFileExports([el('slow'), el('p')], 40);
    expect(files.map((f) => f.key)).toEqual(['file:p']);
  });
});
