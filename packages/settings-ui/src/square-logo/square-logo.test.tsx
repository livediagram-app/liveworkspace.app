// The square logo's crop step and its look (liveworkspace/docs/specs/003-accounts/accounts.md "The team's logo"): where
// the picture sits as it is dragged and zoomed, the square it becomes, the files it takes, and the logo at every size.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LogoError } from '../brand-kit/fit-logo';
import {
  canvasDraw,
  centredCrop,
  clampCrop,
  drawRect,
  encodeSquareLogo,
  fitZoom,
  logoFileProblem,
  MAX_ZOOM,
  minZoom,
  moveCrop,
  paddedCrop,
  paddingOf,
  zoomCrop,
  type Crop,
  type LogoFill,
} from './crop';
import { PLAIN_LOOK, type LogoLook } from './look';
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
    // Zoomed out to fit the whole wordmark, and past it to half the square: smaller than the square on a side, it may
    // sit anywhere within it.
    expect(fitZoom(WIDE)).toBe(0.5);
    expect(minZoom(WIDE)).toBe(0.25);
    expect(clampCrop(WIDE, 240, { zoom: 0.5, x: 0, y: 999 })).toEqual({ zoom: 0.5, x: 0, y: 120 });
    const out = clampCrop(WIDE, 240, { zoom: 0.1, x: 999, y: 999 });
    expect(out).toEqual({ zoom: 0.25, x: 120, y: 180 });
    expect(clampCrop(WIDE, 240, { zoom: 99, x: 0, y: 0 }).zoom).toBe(MAX_ZOOM);
  });

  it('zooms out below edge to edge, to the whole picture at half the square, and drags within the square', () => {
    const start = centredCrop(SQUARE, 240);
    const out = zoomCrop(SQUARE, 240, start, 0.1);
    // The least: a square logo at half the square, centred, a quarter clear on each side.
    expect(out).toEqual({ zoom: 0.5, x: 60, y: 60 });
    expect(drawRect(SQUARE, 240, out, 256)).toEqual({ x: 64, y: 64, width: 128, height: 128 });
    // Dragged, it stays inside the square: never past an edge.
    expect(moveCrop(SQUARE, 240, out, 500, -500)).toEqual({ zoom: 0.5, x: 120, y: 0 });
  });

  it('pads the whole picture by a step, centred, and tells the step the zoom is at', () => {
    expect(paddedCrop(SQUARE, 240, 'none')).toEqual({ zoom: 1, x: 0, y: 0 });
    const medium = paddedCrop(SQUARE, 240, 'medium');
    expect(medium.zoom).toBeCloseTo(0.7);
    expect(medium.x).toBeCloseTo(36);
    expect(medium.y).toBeCloseTo(36);
    // A wide wordmark: its width fills less the padding, its height centred.
    const wide = paddedCrop(WIDE, 240, 'large');
    expect(wide.zoom).toBeCloseTo(0.28);
    const rect = drawRect(WIDE, 240, wide, 240);
    expect(rect.width).toBeCloseTo(240 * 0.56);
    expect(rect.x).toBeCloseTo(240 * 0.22);
    expect(rect.y + rect.height / 2).toBeCloseTo(120);
    // An unknown step is no padding.
    expect(paddedCrop(SQUARE, 240, 'other' as 'none').zoom).toBe(1);
    expect(paddingOf(SQUARE, medium)).toBe('medium');
    expect(paddingOf(SQUARE, paddedCrop(SQUARE, 240, 'small'))).toBe('small');
    expect(paddingOf(WIDE, wide)).toBe('large');
    expect(paddingOf(WIDE, centredCrop(WIDE, 240))).toBeNull();
    expect(paddingOf(SQUARE, { zoom: 0.8, x: 0, y: 0 })).toBeNull();
    // The step follows the zoom wherever the picture is dragged.
    expect(paddingOf(SQUARE, { ...medium, x: 0 })).toBe('medium');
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

  it('keeps the square clear for Transparent, so its alpha is kept, and paints White or a colour under the picture', () => {
    const calls: string[] = [];
    const ctx = {
      fillStyle: '',
      imageSmoothingQuality: 'low',
      fillRect: vi.fn(() => calls.push(`fill ${ctx.fillStyle}`)),
      drawImage: vi.fn(() => calls.push('picture')),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      ctx as unknown as CanvasRenderingContext2D,
    );
    const toDataURL = vi
      .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
      .mockReturnValue('data:image/webp;base64,AAAA');
    const image = Object.assign(document.createElement('img'), { width: 300, height: 300 });
    const padded = { zoom: 0.5, x: 60, y: 60 };
    encodeSquareLogo(canvasDraw(image, 240, padded));
    expect(calls).toEqual(['picture']);
    // WebP, or PNG: both keep alpha (never a JPEG).
    expect(
      toDataURL.mock.calls.every(([type]) => type === 'image/webp' || type === 'image/png'),
    ).toBe(true);
    calls.length = 0;
    canvasDraw(image, 240, padded, '#ffffff')(256, 'image/webp', 0.92);
    expect(calls).toEqual(['fill #ffffff', 'picture']);
    expect(ctx.fillRect).toHaveBeenLastCalledWith(0, 0, 256, 256);
    calls.length = 0;
    canvasDraw(image, 240, padded, '#1e3a8a')(128, 'image/webp', 0.8);
    expect(calls).toEqual(['fill #1e3a8a', 'picture']);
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
    // No white ground of its own: a transparent logo shows the surface behind it.
    expect(img.className).not.toContain('bg-white');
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
  const setup = (
    crop = centredCrop(SQUARE, CROP_STAGE),
    {
      fill = null,
      look = PLAIN_LOOK,
      picture = SQUARE,
    }: { fill?: LogoFill; look?: LogoLook; picture?: typeof SQUARE } = {},
  ) => {
    const onCrop = vi.fn<(next: Crop) => void>();
    const onFill = vi.fn<(next: LogoFill) => void>();
    const view = render(
      <SquareLogoCropper
        src="blob:x"
        picture={picture}
        crop={crop}
        onCrop={onCrop}
        fill={fill}
        onFill={onFill}
        look={look}
        label="Crop it"
      />,
    );
    return { onCrop, onFill, view, stage: screen.getByRole('group', { name: 'Crop it' }) };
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
    // Past edge to edge: the wheel zooms out below the fit, as far as the slider goes.
    expect(onCrop.mock.lastCall![0].zoom).toBeCloseTo(1 / 1.08);
    // A sideways swipe leaves the zoom alone, and still never scrolls the page behind.
    const calls = onCrop.mock.calls.length;
    expect(fireEvent.wheel(stage, { deltaX: 40, deltaY: 0, clientX: 0, clientY: 0 })).toBe(false);
    expect(onCrop).toHaveBeenCalledTimes(calls);
    const slider = screen.getByRole<HTMLInputElement>('slider', { name: 'Zoom' });
    expect(slider.min).toBe('0.5');
    fireEvent.change(slider, { target: { value: '3' } });
    expect(onCrop.mock.lastCall![0].zoom).toBe(3);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Zoom Out' }).disabled).toBe(
      false,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Zoom In' }));
    expect(onCrop.mock.lastCall![0].zoom).toBeCloseTo(1.1);
  });

  it('turns Zoom Out off at the least: the logo at half the square', () => {
    setup({ zoom: 0.5, x: 60, y: 60 });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Zoom Out' }).disabled).toBe(true);
  });

  it('pads with one press, the step shown pressed in step with the zoom', async () => {
    const { onCrop, view } = setup();
    const padding = screen.getByRole('group', { name: 'Padding' });
    const step = (name: string) => within(padding).getByRole('button', { name });
    // A square picture starts edge to edge: None.
    expect(step('None').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(step('Medium'));
    expect(onCrop.mock.lastCall![0].zoom).toBeCloseTo(0.7);
    expect(onCrop.mock.lastCall![0].x).toBeCloseTo(36);
    // The parent keeps the crop: drawn at Medium, Medium is pressed.
    view.rerender(
      <SquareLogoCropper
        src="blob:x"
        picture={SQUARE}
        crop={onCrop.mock.lastCall![0]}
        onCrop={onCrop}
        fill={null}
        onFill={vi.fn()}
        look={PLAIN_LOOK}
        label="Crop it"
      />,
    );
    expect(
      (await screen.findByRole('button', { name: 'Medium' })).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(step('None').getAttribute('aria-pressed')).toBe('false');
    // Pressing the pressed step again changes nothing.
    onCrop.mockClear();
    fireEvent.click(step('Medium'));
    expect(onCrop).not.toHaveBeenCalled();
  });

  it('shows no step pressed between steps or cropped in', () => {
    setup({ zoom: 2, x: -120, y: -120 });
    const padding = screen.getByRole('group', { name: 'Padding' });
    for (const b of within(padding).getAllByRole('button')) {
      expect(b.getAttribute('aria-pressed')).toBe('false');
    }
  });

  it('chooses the background, the stage a checkerboard where transparent', () => {
    const look: LogoLook = { transparent: true, edge: null, onLight: true, onDark: true };
    const { onFill, stage } = setup(undefined, { look });
    expect(stage.getAttribute('data-logo-fill')).toBe('transparent');
    expect(stage.className).toContain('repeating-conic-gradient');
    const background = screen.getByRole('group', { name: 'Background' });
    expect(
      within(background).getByRole('button', { name: 'Transparent' }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(screen.queryByLabelText('Background Colour')).toBeNull();
    fireEvent.click(within(background).getByRole('button', { name: 'White' }));
    expect(onFill).toHaveBeenLastCalledWith('#ffffff');
    // Colour: the sampled colour (slate 900 with no opaque edge).
    fireEvent.click(within(background).getByRole('button', { name: 'Colour' }));
    expect(onFill).toHaveBeenLastCalledWith('#0f172a');
  });

  it('fills the stage with White or a colour, a well to pick it, and back to Transparent', () => {
    const look: LogoLook = { transparent: false, edge: '#1e3a8a', onLight: true, onDark: true };
    const { onFill, stage, view } = setup(undefined, { fill: '#1e3a8a', look });
    expect(stage.style.backgroundColor).toBe('rgb(30, 58, 138)');
    expect(stage.className).not.toContain('repeating-conic-gradient');
    const well = screen.getByLabelText<HTMLInputElement>('Background Colour');
    expect(well.value).toBe('#1e3a8a');
    fireEvent.change(well, { target: { value: '#ff0000' } });
    expect(onFill).toHaveBeenLastCalledWith('#ff0000');
    fireEvent.click(screen.getByRole('button', { name: 'Transparent' }));
    expect(onFill).toHaveBeenLastCalledWith(null);
    // White chosen, the picked colour is kept for the Colour step.
    view.rerender(
      <SquareLogoCropper
        src="blob:x"
        picture={SQUARE}
        crop={centredCrop(SQUARE, CROP_STAGE)}
        onCrop={vi.fn()}
        fill="#ffffff"
        onFill={onFill}
        look={look}
        label="Crop it"
      />,
    );
    expect(screen.getByRole('button', { name: 'White' }).getAttribute('aria-pressed')).toBe('true');
    expect(stage.style.backgroundColor).toBe('rgb(255, 255, 255)');
    fireEvent.click(screen.getByRole('button', { name: 'Colour' }));
    expect(onFill).toHaveBeenLastCalledWith('#ff0000');
  });

  it('says when a transparent mark is hard to see in a theme, with one press to fix it', () => {
    const dark: LogoLook = { transparent: true, edge: null, onLight: true, onDark: false };
    const { onFill, view } = setup(undefined, { look: dark });
    expect(screen.getByRole('status').textContent).toContain(
      'This logo is dark, so it will be hard to see in dark mode.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Use White' }));
    expect(onFill).toHaveBeenLastCalledWith('#ffffff');
    view.unmount();
    const light: LogoLook = { transparent: true, edge: null, onLight: false, onDark: true };
    const next = setup(undefined, { look: light });
    expect(screen.getByRole('status').textContent).toContain(
      'This logo is light, so it will be hard to see in light mode.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Use Dark' }));
    expect(next.onFill).toHaveBeenLastCalledWith('#0f172a');
    next.view.unmount();
    // With a fill behind it, nothing to say.
    setup(undefined, { look: dark, fill: '#ffffff' });
    expect(screen.queryByRole('status')).toBeNull();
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
    // No fill: the surface shows through, as on the saved logo.
    expect(
      container.querySelector<HTMLElement>('[data-logo-preview="24"]')!.style.backgroundColor,
    ).toBe('');
    expect(container.querySelector('[data-logo-preview="24"]')!.className).not.toContain(
      'bg-white',
    );
  });

  it('previews the background behind the crop', () => {
    const { container } = render(
      <CropPreview
        src="blob:x"
        picture={SQUARE}
        crop={{ zoom: 0.5, x: 60, y: 60 }}
        fill="#ffffff"
        size={56}
      />,
    );
    const box = container.querySelector<HTMLElement>('[data-logo-preview="56"]')!;
    expect(box.style.backgroundColor).toBe('rgb(255, 255, 255)');
    expect(box.querySelector('img')!.style.left).toBe('14px');
  });
});
