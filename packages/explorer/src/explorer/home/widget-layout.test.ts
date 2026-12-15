// Where a dragged widget lands, Home's and the editors' panel's alike (one-explorer.md "Edit layout", "The editors'
// panel: a mini dashboard"), and each widget's name.
import { afterEach, describe, expect, it } from 'vitest';
import { dropPlace, widgetName } from './widget-layout';

// Two columns side by side, 100 px wide; each widget 100 px tall, stacked from the top.
function grid(main: string[], side: string[]) {
  const root = document.createElement('div');
  const column = (name: 'main' | 'side', ids: string[], left: number) => {
    const el = document.createElement('div');
    el.dataset.homeColumn = name;
    el.getBoundingClientRect = () => new DOMRect(left, 0, 100, Math.max(100, ids.length * 100));
    ids.forEach((id, i) => {
      const w = document.createElement('div');
      w.dataset.widget = id;
      if (id.startsWith('dragging:')) w.dataset.dragging = '';
      w.getBoundingClientRect = () => new DOMRect(left, i * 100, 100, 100);
      el.append(w);
    });
    root.append(el);
  };
  column('main', main, 0);
  column('side', side, 200);
  document.body.append(root);
  return root;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('dropPlace', () => {
  it('is nothing without a grid or a column', () => {
    expect(dropPlace(null, { x: 0, y: 0 })).toBeNull();
    expect(dropPlace(document.createElement('div'), { x: 0, y: 0 })).toBeNull();
  });

  it('lands before the first widget whose middle is under the pointer, in the nearest column', () => {
    const root = grid(['a', 'b'], ['c']);
    expect(dropPlace(root, { x: 50, y: 20 })).toEqual({ column: 'main', index: 0 });
    expect(dropPlace(root, { x: 50, y: 160 })).toEqual({ column: 'main', index: 2 });
    expect(dropPlace(root, { x: 50, y: 120 })).toEqual({ column: 'main', index: 1 });
    // Between the columns, nearer the right one.
    expect(dropPlace(root, { x: 190, y: 10 })).toEqual({ column: 'side', index: 0 });
    // Past the right one's end.
    expect(dropPlace(root, { x: 400, y: 400 })).toEqual({ column: 'side', index: 1 });
  });

  it('leaves the widget being dragged out of the count', () => {
    const root = grid(['dragging:a', 'b'], []);
    expect(dropPlace(root, { x: 50, y: 400 })).toEqual({ column: 'main', index: 1 });
  });
});

describe('widgetName', () => {
  it("names Home's widgets, and a folder's by its folder", () => {
    expect(widgetName('recent')).toBe('Recent');
    expect(widgetName('cards')).toBe('My Cards');
    expect(widgetName('folder:f1', (id) => (id === 'f1' ? 'Launch' : null))).toBe('Launch');
    expect(widgetName('folder:f2', () => null)).toBe('Folder');
  });
});
