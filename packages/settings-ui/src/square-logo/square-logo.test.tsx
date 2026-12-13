// The square logo's crop step and its look (liveworkspace/docs/specs/003-accounts/accounts.md "The team's logo"): where
// the picture sits as it is dragged and zoomed, the square it becomes, the files it takes, and the logo at every size.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LogoError } from '../brand-kit/fit-logo';
import {
  canvasDraw,
  centredCrop,
  clampCrop,
  drawRect,
  encodeSquareLogo,
  logoFileProblem,
  MAX_ZOOM,
  minZoom,
  moveCrop,
  zoomCrop,
  type Crop,
} from './crop';
import { SquareLogo, SquareLogoOr } from './SquareLogo';
import { CROP_STAGE, CropPreview, SquareLogoCropper } from './SquareLogoCropper';

afterEach(cleanup);

const WIDE = { width: 400, height: 200 };
const SQUARE = { width: 300, height: 300 };

describe('the crop', () => {
  it('starts with the picture filling the square, centred', () => {
    expect(centredCrop(WIDE, 240)).toEqual({ zoom: 1, x: -120, y: 0 });
    expect(centredCrop(SQUARE, 240)).toEqual({ zoom: 1, x: 0, y: 0 });
  });

  it('keeps the picture covering the square, or centred within it when zoomed out past it', () => {
    expect(moveCrop(WIDE, 240, centredCrop(WIDE, 240), 500, 30)).toEqual({ zoom: 1, x: 0, y: 0 });
    expect(moveCrop(WIDE, 240, centredCrop(WIDE, 240), -500, -30)).toEqual({
      zoom: 1,
      x: -240,
      y: 0,
    });
    // Zoomed out to fit the whole wordmark: its height is less than the square's, so it may sit anywhere within it.
    expect(minZoom(WIDE)).toBe(0.5);
    const out = clampCrop(WIDE, 240, { zoom: 0.1, x: 0, y: 999 });
    expect(out).toEqual({ zoom: 0.5, x: 0, y: 120 });
    expect(clampCrop(WIDE, 240, { zoom: 99, x: 0, y: 0 }).zoom).toBe(MAX_ZOOM);
  });

  it('zooms about a point, which stays where it was', () => {
    const start = centredCrop(SQUARE, 240);
    const zoomed = zoomCrop(SQUARE, 240, start, 2);
    expect(zoomed).toEqual({ zoom: 2, x: -120, y: -120 });
    const atCorner = zoomCrop(SQUARE, 240, start, 2, { x: 0, y: 0 });
    expect(atCorner).toEqual({ zoom: 2, x: 0, y: 0 });
  });

  it('draws the crop at any size, in proportion to the stage', () => {
    const crop = { zoom: 2, x: -120, y: -60 };
    expect(drawRect(SQUARE, 240, crop, 240)).toEqual({ x: -120, y: -60, width: 480, height: 480 });
    const small = drawRect(SQUARE, 240, crop, 24);
    expect([small.x, small.y]).toEqual([-12, -6]);
    expect(small.width).toBeCloseTo(48);
    expect(small.height).toBeCloseTo(48);
  });
});

describe('encodeSquareLogo', () => {
  const fits = 'data:image/webp;base64,AAAA';
  const big = (type: string) => `data:${type};base64,${'A'.repeat(16_000)}`;

  it('keeps the first WebP that fits at 256 pixels', () => {
    const draw = vi.fn(() => fits);
    expect(encodeSquareLogo(draw)).toBe(fits);
    expect(draw).toHaveBeenCalledWith(256, 'image/webp', 0.92);
  });

  it('lowers the quality, then the side, until it fits', () => {
    const draw = vi.fn((side: number, type: string, quality: number) =>
      side === 192 && quality === 0.65 ? fits : big(type),
    );
    expect(encodeSquareLogo(draw)).toBe(fits);
    expect(draw.mock.calls.map((c) => `${c[0]}:${c[1]}:${c[2]}`)).toEqual([
      '256:image/webp:0.92',
      '256:image/webp:0.8',
      '256:image/webp:0.65',
      '256:image/webp:0.5',
      '256:image/png:1',
      '192:image/webp:0.92',
      '192:image/webp:0.8',
      '192:image/webp:0.65',
    ]);
  });

  it('tries the PNG once a side where the browser can’t write WebP, and says when nothing fits', () => {
    const draw = vi.fn((side: number) =>
      side === 128 ? 'data:image/png;base64,AAAA' : big('image/png'),
    );
    expect(encodeSquareLogo(draw)).toBe('data:image/png;base64,AAAA');
    expect(draw).toHaveBeenCalledTimes(5);
    expect(() => encodeSquareLogo(() => big('image/png'))).toThrow(LogoError);
  });
});

describe('canvasDraw', () => {
  it('draws the picture where the crop puts it on a canvas of the side, and answers its data URL', () => {
    const drawImage = vi.fn();
    const ctx = { drawImage, imageSmoothingQuality: 'low' };
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    const toDataURL = vi
      .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
      .mockReturnValue('data:image/webp;base64,AAAA');
    const image = Object.assign(document.createElement('img'), { width: 300, height: 300 });
    const draw = canvasDraw(image, 240, { zoom: 2, x: -120, y: -60 });
    expect(draw(128, 'image/webp', 0.8)).toBe('data:image/webp;base64,AAAA');
    expect(toDataURL).toHaveBeenCalledWith('image/webp', 0.8);
    expect(ctx.imageSmoothingQuality).toBe('high');
    const [, x, y, w] = drawImage.mock.calls[0]!;
    expect([x, y]).toEqual([-64, -32]);
    expect(w).toBeCloseTo(256);
    // A browser with no 2D context still answers what its canvas holds.
    getContext.mockReturnValue(null);
    expect(draw(64, 'image/png', 1)).toBe('data:image/webp;base64,AAAA');
    vi.restoreAllMocks();
  });
});

describe('logoFileProblem', () => {
  it('takes a PNG, JPEG, WebP or SVG up to 5 MB, by its type or else its name', () => {
    expect(logoFileProblem({ type: 'image/png', size: 1000 })).toBeNull();
    expect(logoFileProblem({ type: 'image/svg+xml', size: 1000 })).toBeNull();
    expect(logoFileProblem({ type: '', size: 1000, name: 'Logo.SVG' })).toBeNull();
    expect(logoFileProblem({ type: 'image/gif', size: 1000, name: 'a.gif' })).toBe(
      'Choose a PNG, JPEG, WebP or SVG picture.',
    );
    expect(logoFileProblem({ type: '', size: 10, name: 'notes' })).toBe(
      'Choose a PNG, JPEG, WebP or SVG picture.',
    );
    expect(logoFileProblem({ type: 'image/jpeg', size: 7.2 * 1024 * 1024 })).toBe(
      'That picture is 7.2 MB. Choose one under 5 MB.',
    );
  });
});

describe('<SquareLogo>', () => {
  it('draws the picture filling its rounded square at each size, decorative', () => {
    const { container, rerender } = render(<SquareLogo src="data:x" size={24} />);
    const img = container.querySelector('img')!;
    expect(img.getAttribute('alt')).toBe('');
    expect(img.className).toContain('size-6 rounded-lg');
    expect(img.className).toContain('object-cover');
    rerender(<SquareLogo src="data:x" size={56} className="extra" />);
    expect(container.querySelector('img')!.className).toContain(
      'size-14 rounded-2xl max-sm:size-12',
    );
    expect(container.querySelector('img')!.className).toContain('extra');
    rerender(<SquareLogo src="data:x" size={20} />);
    expect(container.querySelector('img')!.className).toContain('size-5');
  });

  it('draws the fallback with no logo, and the logo with one', () => {
    const { container, rerender } = render(
      <SquareLogoOr src={null} size={40} fallback={<span>NW</span>} />,
    );
    expect(screen.getByText('NW')).toBeTruthy();
    rerender(<SquareLogoOr src="data:x" size={40} fallback={<span>NW</span>} />);
    expect(container.querySelector('img')!.className).toContain('size-10 rounded-xl');
  });
});

describe('<SquareLogoCropper>', () => {
  const setup = (crop = centredCrop(SQUARE, CROP_STAGE)) => {
    const onCrop = vi.fn<(next: Crop) => void>();
    render(
      <SquareLogoCropper
        src="blob:x"
        picture={SQUARE}
        crop={crop}
        onCrop={onCrop}
        label="Crop it"
      />,
    );
    return { onCrop, stage: screen.getByRole('group', { name: 'Crop it' }) };
  };

  it('moves the picture with the arrow keys and zooms with + and −', () => {
    const { onCrop, stage } = setup({ zoom: 2, x: -120, y: -120 });
    fireEvent.keyDown(stage, { key: 'ArrowLeft' });
    expect(onCrop).toHaveBeenLastCalledWith({ zoom: 2, x: -116, y: -120 });
    fireEvent.keyDown(stage, { key: 'ArrowDown', shiftKey: true });
    expect(onCrop).toHaveBeenLastCalledWith({ zoom: 2, x: -120, y: -136 });
    fireEvent.keyDown(stage, { key: 'ArrowRight' });
    fireEvent.keyDown(stage, { key: 'ArrowUp' });
    fireEvent.keyDown(stage, { key: '+' });
    expect(onCrop.mock.lastCall![0].zoom).toBeCloseTo(2.1);
    fireEvent.keyDown(stage, { key: '-' });
    expect(onCrop.mock.lastCall![0].zoom).toBeCloseTo(1.9);
    onCrop.mockClear();
    fireEvent.keyDown(stage, { key: 'a' });
    expect(onCrop).not.toHaveBeenCalled();
  });

  it('moves the picture with a drag, and only the pointer that started it', () => {
    const { onCrop, stage } = setup({ zoom: 2, x: -120, y: -120 });
    fireEvent.pointerDown(stage, { pointerId: 1, button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(stage, { pointerId: 2, clientX: 50, clientY: 50 });
    expect(onCrop).not.toHaveBeenCalled();
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 30, clientY: 15 });
    expect(onCrop).toHaveBeenLastCalledWith({ zoom: 2, x: -100, y: -115 });
    fireEvent.pointerUp(stage, { pointerId: 1 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 90, clientY: 90 });
    expect(onCrop).toHaveBeenCalledTimes(1);
    fireEvent.pointerDown(stage, { pointerId: 3, button: 2, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(stage, { pointerId: 3, clientX: 9, clientY: 9 });
    expect(onCrop).toHaveBeenCalledTimes(1);
  });

  it('zooms with the wheel, the slider and its buttons, each off at its end', () => {
    const { onCrop, stage } = setup();
    // The wheel only zooms: the page behind the dialog doesn't scroll with it.
    expect(fireEvent.wheel(stage, { deltaY: -100, clientX: 0, clientY: 0 })).toBe(false);
    expect(onCrop.mock.lastCall![0].zoom).toBeCloseTo(1.08);
    fireEvent.wheel(stage, { deltaY: 100, clientX: 0, clientY: 0 });
    expect(onCrop.mock.lastCall![0].zoom).toBe(1);
    fireEvent.change(screen.getByRole('slider', { name: 'Zoom' }), { target: { value: '3' } });
    expect(onCrop.mock.lastCall![0].zoom).toBe(3);
    // A square picture is at its least at 1: Zoom Out is off.
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Zoom Out' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Zoom In' }));
    expect(onCrop.mock.lastCall![0].zoom).toBeCloseTo(1.1);
  });

  it('turns Zoom In off at the most, and Zoom Out zooms out', () => {
    const { onCrop } = setup({ zoom: MAX_ZOOM, x: -720, y: -720 });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Zoom In' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Zoom Out' }));
    expect(onCrop.mock.lastCall![0].zoom).toBeCloseTo(MAX_ZOOM - 0.1);
  });

  it('previews the crop at a size, live', () => {
    const { container } = render(
      <CropPreview src="blob:x" picture={SQUARE} crop={{ zoom: 2, x: -120, y: -60 }} size={24} />,
    );
    const img = container.querySelector('img')!;
    expect(img.style.left).toBe('-12px');
    expect(parseFloat(img.style.width)).toBeCloseTo(48);
    expect(container.querySelector('[data-logo-preview="24"]')!.className).toContain('size-6');
  });
});
