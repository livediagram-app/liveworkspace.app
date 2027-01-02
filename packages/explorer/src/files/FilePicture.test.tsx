import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { makeItem } from '../test/fakeItems';
import { FilePicture } from './FilePicture';
import { pictured } from './pictured';
import { glyphOfFile, ItemMark } from './FileSign';

const file = (title: string, facts: Record<string, unknown> = {}) =>
  makeItem(1, {
    app: 'liveworkspace',
    kind: 'file',
    title,
    summary: { file: { size: 10, group: 'other', ...facts } },
  });
const host = vi.fn(() => <img src="/x" alt="" />);
const draw = (item: ReturnType<typeof file>) =>
  render(<FilePicture item={item} size="card" host={host} />).container;

describe('a file’s picture', () => {
  it('asks for a thumbnail by its own version, and never for a file without one', () => {
    expect(pictured(file('a.zip'))).toBeNull();
    expect(pictured(file('a.jpg', { group: 'image', thumb: 42 }))!.updatedAt).toBe(42);
    const plan = makeItem(2);
    expect(pictured(plan)).toBe(plan);
    draw(file('a.zip'));
    expect(host).not.toHaveBeenCalled();
  });

  it('draws the sign and the extension of a file with no picture', () => {
    const box = draw(file('Site.zip'));
    expect(box.querySelector('[data-file-drawn]')).toBeNull();
    expect(box.textContent).toBe('zip');
  });

  it('draws a sound as waves', () => {
    const box = draw(file('Memo.mp3', { group: 'audio' }));
    expect(box.querySelector('[data-file-picture="audio"]')).toBeTruthy();
    expect(box.querySelector('[data-file-sign]')).toBeNull();
  });

  it('draws a film’s frame with how long it runs', () => {
    const box = draw(file('Walk.mp4', { group: 'video', thumb: 1, durationMs: 65_000 }));
    expect(box.querySelector('img')).toBeTruthy();
    expect(box.textContent).toBe('1:05');
    const untimed = draw(file('Walk.mp4', { group: 'video', thumb: 1 }));
    expect(untimed.textContent).toBe('');
  });

  it('stands a PDF’s first page at its own shape', () => {
    const box = draw(file('Plan.pdf', { group: 'pdf', thumb: 1, width: 200, height: 100 }));
    expect(box.querySelector<HTMLElement>('[style]')!.style.aspectRatio).toMatch(/^2/);
  });

  it('falls back to the sign where the host draws nothing', () => {
    host.mockReturnValueOnce(null as never);
    const box = draw(file('a.jpg', { group: 'image', thumb: 1 }));
    expect(box.querySelector('[data-file-sign="image"]')).toBeTruthy();
  });

  it('is nothing for an app’s item', () => {
    const box = render(<FilePicture item={makeItem(2)} size="row" host={host} />).container;
    expect(box.innerHTML).toBe('');
  });
});

describe('an item’s mark', () => {
  it('is a file’s sign, by its name where nothing else is known, and an app’s logo', () => {
    expect(glyphOfFile({ title: 'Plan.pdf' })).toBe('pdf');
    const sign = render(<ItemMark item={file('Plan.pdf', { group: 'pdf' })} />).container;
    expect(
      sign.querySelector('[data-app-mark="liveworkspace"] [data-file-sign="pdf"]'),
    ).toBeTruthy();
    const logo = render(<ItemMark item={makeItem(2)} />).container;
    expect(logo.querySelector('[data-app-mark="liveworkspace"]')).toBeNull();
  });
});
