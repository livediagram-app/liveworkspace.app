// @vitest-environment jsdom
// The crop of a favicon or social picture in hand (docs/specs/040-publishing/publishing.md "Site Pictures"): dragged,
// zoomed and kept, and the file it becomes.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CropRect } from '@liveworkspace/workbench/lib/image-crop-math';
import { PictureCrop } from './PictureCrop';
import { cropPictureFile, measurePicture } from './picture-file';

const WIDE = { name: 'shop.jpg', url: 'blob:shop', width: 1600, height: 900, target: null };

function show(kind: 'favicon' | 'social', picture = WIDE) {
  const used: CropRect[] = [];
  render(
    <PictureCrop
      kind={kind}
      picture={picture}
      busy={false}
      onUse={(part) => used.push(part)}
      onCancel={() => {}}
    />,
  );
  const stage = screen.getByRole('group', { name: `Crop ${picture.name}` });
  Object.defineProperty(stage, 'clientWidth', { value: 200 });
  const use = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Use This Crop' }));
    return used.at(-1)!;
  };
  return { stage, use };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the crop', () => {
  it('follows the pointer that pressed it, and stops when it lets go', () => {
    const { stage, use } = show('favicon');
    fireEvent.pointerDown(stage, { pointerId: 1, button: 0, clientX: 100, clientY: 50 });
    fireEvent.pointerMove(stage, { pointerId: 2, clientX: 0, clientY: 50 });
    expect(use().x).toBeCloseTo(350);
    // 20 of the frame's 200 pixels: a tenth of the 900 shown.
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 120, clientY: 50 });
    expect(use().x).toBeCloseTo(260);
    fireEvent.pointerUp(stage, { pointerId: 1 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 180, clientY: 50 });
    expect(use().x).toBeCloseTo(260);
  });

  it('zooms with the slider, the keys and the wheel, never past the size needed', () => {
    const { stage, use } = show('favicon');
    fireEvent.change(screen.getByRole('slider', { name: 'Zoom' }), { target: { value: '2' } });
    expect(use().width).toBeCloseTo(450);
    fireEvent.keyDown(stage, { key: '-' });
    expect(use().width).toBeGreaterThan(450);
    for (let i = 0; i < 60; i++) fireEvent.wheel(stage, { deltaY: -1 });
    expect(use().width).toBeCloseTo(225);
    for (let i = 0; i < 60; i++) fireEvent.wheel(stage, { deltaY: 1 });
    expect(use().width).toBeCloseTo(900);
  });

  it('has no zoom to give a picture only just large enough', () => {
    show('social', { ...WIDE, width: 600, height: 600 });
    expect(screen.getByRole<HTMLInputElement>('slider', { name: 'Zoom' }).disabled).toBe(true);
  });
});

describe('the file a crop becomes', () => {
  const drawn = { fillRect: vi.fn(), drawImage: vi.fn(), fillStyle: '', imageSmoothingQuality: '' };
  /** An image the browser reads (or not) as soon as it is asked for. */
  const stubImage = (reads: boolean) =>
    vi.stubGlobal(
      'Image',
      class {
        onload = () => {};
        onerror = () => {};
        naturalWidth = 1600;
        naturalHeight = 900;
        set src(_: string) {
          queueMicrotask(() => (reads ? this.onload() : this.onerror()));
        }
      },
    );
  const stubCanvas = (toBlob: HTMLCanvasElement['toBlob']) => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(drawn as never);
    HTMLCanvasElement.prototype.toBlob = toBlob;
  };
  const part = { x: 10, y: 0, width: 900, height: 900 };

  it('is a PNG favicon, or a JPEG social picture on white', async () => {
    stubImage(true);
    stubCanvas((done, type) => done(new Blob(['x'], { type })));
    expect(await measurePicture('blob:a')).toEqual({ width: 1600, height: 900 });
    const icon = await cropPictureFile('blob:a', part, 'favicon', 'shop.jpg');
    expect([icon!.name, icon!.type]).toEqual(['shop-favicon.png', 'image/png']);
    expect(drawn.fillRect).not.toHaveBeenCalled();
    expect(drawn.drawImage.mock.calls[0]!.slice(1)).toEqual([10, 0, 900, 900, 0, 0, 512, 512]);
    const card = await cropPictureFile('blob:a', part, 'social', 'shop.jpg');
    expect([card!.name, card!.type]).toEqual(['shop-social.jpg', 'image/jpeg']);
    expect(drawn.fillRect).toHaveBeenCalledOnce();
  });

  it('is none when the browser can’t read the picture, or its website won’t let it be', async () => {
    stubImage(false);
    expect(await measurePicture('blob:a')).toBeNull();
    expect(await cropPictureFile('https://x.example/a.png', part, 'favicon', 'a')).toBeNull();
    stubImage(true);
    stubCanvas(() => {
      throw new DOMException('tainted', 'SecurityError');
    });
    expect(await cropPictureFile('https://x.example/a.png', part, 'favicon', 'a')).toBeNull();
  });
});
