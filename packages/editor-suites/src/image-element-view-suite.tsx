import type { ComponentType } from 'react';
import type { RenderResult } from '@testing-library/react';
import type { ThemeDefinition } from '@liveworkspace/element-model/themes';
import type { Bound, ItemNoun, TestElement } from './bindings';
import { workbench } from '@liveworkspace/workbench/bindings';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PLACEHOLDER_LABEL_MAX_PX,
  PLACEHOLDER_LABEL_MIN_PX,
  imageEmptyLayout,
  imagePlaceholderMetrics,
} from '@liveworkspace/workbench/components/canvas/image-placeholder-look';

type TestImage = TestElement & { type: 'image'; imageId: string | null };
type ImageViewProps = {
  element: TestImage;
  ownerId: string;
  shareCode: string | null;
  onOpenPicker?: (id: string) => void;
};

export type ImageElementViewBindings = ItemNoun & {
  THEMES: readonly ThemeDefinition[];
  ImageElementView: ComponentType<never>;
  IMAGE_PLACEHOLDER_TONE: { light: { ink: string } };
  blob: { state: { status: string } };
  draw: Bound<[element: TestImage, props?: object], RenderResult>;
};

/** A product's image on the canvas (docs/specs/009-elements/images.md): its empty face, its loading and failed states, and the white behind a contained picture. */
export function describeImageElementView({
  noun,
  THEMES,
  ImageElementView: ProductImage,
  IMAGE_PLACEHOLDER_TONE,
  blob,
  draw,
}: ImageElementViewBindings): void {
  // Its item id goes in under the product's own name for it, so its props are checked where the product draws it.
  const ImageElementView = ProductImage as ComponentType<ImageViewProps>;
  const track = vi.spyOn(workbench, 'track');

  const image = (over: Partial<TestImage> = {}): TestImage => ({
    id: 'img',
    type: 'image',
    x: 0,
    y: 0,
    width: 600,
    height: 300,
    imageId: null,
    ...over,
  });

  const box = (c: HTMLElement) => c.firstElementChild as HTMLElement;

  beforeEach(() => {
    blob.state = { status: 'idle' };
  });

  afterEach(() => {
    cleanup();
    document.documentElement.classList.remove('dark');
  });

  // The white in a contained picture's bands, from the square-cornered layer under the picture ('none' when it has
  // none); the frame itself never takes a shadow.
  const bandsOf = (frame: HTMLElement): string => {
    expect(frame.style.boxShadow).toBe('');
    const layer = frame.querySelector<HTMLElement>(':scope > [aria-hidden]');
    if (!layer) return 'none';
    expect(layer.style.borderRadius).toBe('');
    expect(layer.className).toMatch(/\binset-0\b/);
    return layer.style.boxShadow;
  };

  describe('image placeholder ink', () => {
    it('shows the face with no button and no hover tint to someone who cannot pick one', () => {
      const { container, getByText, queryByRole } = draw(image(), { canPick: false });
      expect(getByText('No image yet')).toBeTruthy();
      expect(queryByRole('button')).toBeNull();
      expect(box(container).className).not.toContain('hover:');
    });
    it('shows Image unavailable when the bytes arrive but will not decode', () => {
      blob.state = { status: 'ready', src: 'data:image/png;base64,AAAA' } as typeof blob.state;
      const { container, getByText, queryByText } = draw(
        image({ imageId: 'data:image/png;base64,AAAA' }),
      );
      expect(queryByText('Image unavailable')).toBeNull();
      fireEvent.error(container.querySelector('img')!);
      expect(getByText('Image unavailable')).toBeTruthy();
      expect(container.querySelector('img')).toBeNull();
    });
    it('reads as an empty state, with a Select Image button that opens the picker', () => {
      const open = vi.fn();
      const { getByText, getByRole } = draw(image(), { onOpenPicker: open });
      expect(getByText('No image yet')).toBeTruthy();
      expect(getByText('Upload one, or pick from your gallery.')).toBeTruthy();
      fireEvent.click(getByRole('button', { name: 'Select Image' }));
      expect(open).toHaveBeenCalledWith('img');
      expect(track).toHaveBeenCalledWith('Element', 'Used', 'ImagePlaceholder');
    });
    it('keeps a press on the button from reaching the canvas (no drag, no double-click)', () => {
      const outer = { down: vi.fn(), dbl: vi.fn() };
      const { getByRole } = render(
        <div onPointerDown={outer.down} onDoubleClick={outer.dbl}>
          <ImageElementView
            element={image()}
            ownerId="o"
            {...{ [`${noun}Id`]: 'd' }}
            shareCode={null}
            onOpenPicker={() => {}}
          />
        </div>,
      );
      const button = getByRole('button', { name: 'Select Image' });
      fireEvent.pointerDown(button);
      fireEvent.doubleClick(button);
      expect(outer.down).not.toHaveBeenCalled();
      expect(outer.dbl).not.toHaveBeenCalled();
    });
    it('scales the face up with a big box', () => {
      const { getByText } = draw(image({ width: 900, height: 600 }));
      expect(parseFloat(getByText('No image yet').style.fontSize)).toBeGreaterThan(20);
    });
    it('makes the badge the button on a small avatar', () => {
      const open = vi.fn();
      const { container, getByRole, queryByText } = draw(
        image({ width: 64, height: 64, borderRadius: 'full' }),
        { onOpenPicker: open },
      );
      expect(box(container).dataset.imageEmpty).toBe('badge');
      expect(queryByText('No image yet')).toBeNull();
      fireEvent.click(getByRole('button', { name: 'Select Image' }));
      expect(open).toHaveBeenCalledWith('img');
    });
    it('names a lone badge for assistive tech when there is no button', () => {
      const { container } = draw(image({ width: 40, height: 40 }), { canPick: false });
      expect(box(container).getAttribute('aria-label')).toBe('No image yet');
    });
    // images.md "Placeholder rendering": a layout that lays words over part of a frame (a slide's scrim panel, a
    // caption strip) names the part left clear, and the face sits there, so the words never hide its button.
    it('sits the face in the part a layout left clear, sized to that part, its button still pressable', () => {
      const open = vi.fn();
      const area = { x: 0.6, y: 0.1, width: 0.4, height: 0.5 };
      const { container } = draw(image({ width: 1000, height: 500, emptyFaceArea: area }), {
        onOpenPicker: open,
      });
      const part = container.querySelector<HTMLElement>('[data-image-empty-area]')!;
      expect([part.style.left, part.style.top, part.style.width, part.style.height]).toEqual([
        '60%',
        '10%',
        '40%',
        '50%',
      ]);
      // The body and the dashed outline still fill the whole box.
      expect(box(container).dataset.imageEmpty).toBe('face');
      const inPart = parseFloat(
        part.querySelector<HTMLElement>('span.font-semibold')!.style.fontSize,
      );
      cleanup();
      const whole = draw(image({ width: 1000, height: 500 }));
      const all = whole.container.querySelector<HTMLElement>('[data-image-empty-area]')!;
      expect([all.style.left, all.style.top, all.style.width, all.style.height]).toEqual([
        '0%',
        '0%',
        '100%',
        '100%',
      ]);
      expect(inPart).toBeLessThan(
        parseFloat(all.querySelector<HTMLElement>('span.font-semibold')!.style.fontSize),
      );
      cleanup();
      const again = draw(image({ width: 1000, height: 500, emptyFaceArea: area }), {
        onOpenPicker: open,
      });
      fireEvent.click(again.getByRole('button', { name: 'Select Image' }));
      expect(open).toHaveBeenCalledWith('img');
    });
  });

  describe('imageEmptyLayout', () => {
    const pick = { canPick: true, round: false };
    it('shows the whole face where it fits, at no less than its own size', () => {
      expect(imageEmptyLayout(300, 220, pick)).toEqual({
        kind: 'face',
        scale: 1,
        parts: { title: true, line: true, button: true },
      });
    });

    it('drops the line, then the heading, as the box shrinks', () => {
      expect(imageEmptyLayout(160, 150, pick)).toMatchObject({
        parts: { title: true, line: false, button: true },
      });
      expect(imageEmptyLayout(140, 120, pick)).toMatchObject({
        parts: { title: false, line: false, button: true },
      });
      expect(imageEmptyLayout(60, 60, pick)).toMatchObject({ kind: 'badge' });
    });

    it('fits a round box in its inscribed square', () => {
      expect(imageEmptyLayout(200, 200, pick)).toMatchObject({ parts: { line: true } });
      expect(imageEmptyLayout(200, 200, { canPick: true, round: true })).toMatchObject({
        parts: { line: false },
      });
    });

    it('grows with the box, within its cap', () => {
      const big = imageEmptyLayout(1200, 800, pick);
      expect(big.kind === 'face' && big.scale).toBeGreaterThan(2);
      const huge = imageEmptyLayout(10000, 10000, pick);
      expect(huge.kind === 'face' && huge.scale).toBe(3);
    });

    it('shows only the heading to someone who cannot pick', () => {
      expect(imageEmptyLayout(300, 220, { canPick: false, round: false })).toMatchObject({
        parts: { title: true, line: false, button: false },
      });
    });

    it('treats a degenerate box as a small badge, never NaN', () => {
      expect(imageEmptyLayout(-5, 0, pick)).toEqual({ kind: 'badge', badgePx: 12 });
    });
  });

  const theme = (id: string) => THEMES.find((t) => t.id === id)!;

  const vars = (el: HTMLElement) => ({
    body: el.style.getPropertyValue('--ph-body'),
    border: el.style.getPropertyValue('--ph-border'),
    ink: el.style.getPropertyValue('--ph-ink'),
  });

  describe('image placeholder theme', () => {
    it("wears the tab theme's own fill, accent and text on paper they suit", () => {
      // Forest: a pale green fill, a green stroke and a deep green text, on light paper.
      const { container } = draw(image(), { theme: theme('forest') });
      expect(vars(box(container))).toEqual({ body: '#dcfce7', border: '#15803d', ink: '#14532d' });
    });
    it('stays neutral slate on the Default theme, which colours no element', () => {
      const { container } = draw(image(), { theme: theme('brand') });
      expect(vars(box(container)).ink).toBe(IMAGE_PLACEHOLDER_TONE.light.ink);
    });
    it("sets the label in the element's font", () => {
      const { container } = draw(image(), { fontFamily: '"Kalam", cursive' });
      expect(box(container).style.fontFamily).toBe('Kalam, cursive');
    });
    it('leaves the broken state rose whatever the theme', () => {
      blob.state = { status: 'broken' };
      const { container } = draw(image({ imageId: 'gone' }), { theme: theme('forest') });
      expect(box(container).style.color).toBe('rgb(190, 18, 60)');
    });
  });

  describe('imagePlaceholderMetrics', () => {
    it('grows the label with the shorter side, within its bounds', () => {
      expect(imagePlaceholderMetrics(120, 120).labelPx).toBe(12);
      expect(imagePlaceholderMetrics(960, 300).labelPx).toBe(30);
      expect(imagePlaceholderMetrics(4000, 4000).labelPx).toBe(PLACEHOLDER_LABEL_MAX_PX);
      expect(imagePlaceholderMetrics(60, 60).labelPx).toBe(PLACEHOLDER_LABEL_MIN_PX);
    });

    it('draws the icon at twice the label, never past 40% of the shorter side', () => {
      expect(imagePlaceholderMetrics(960, 300).iconPx).toBe(60);
      expect(imagePlaceholderMetrics(50, 50).iconPx).toBe(20);
    });

    it('drops the label only when the box cannot hold it under the icon', () => {
      expect(imagePlaceholderMetrics(120, 120).showLabel).toBe(true);
      expect(imagePlaceholderMetrics(40, 40).showLabel).toBe(false);
      expect(imagePlaceholderMetrics(400, 40).showLabel).toBe(false);
    });

    it('treats a degenerate box as empty, never NaN', () => {
      const m = imagePlaceholderMetrics(-5, 0);
      expect(m).toEqual({
        labelPx: PLACEHOLDER_LABEL_MIN_PX,
        iconPx: 16,
        gapPx: 4,
        showLabel: false,
      });
    });
  });

  // docs/specs/009-elements/images.md "The white under a picture": white under a transparent picture and a contain
  // picture's bands, stopping short of the box's edge so a fractional zoom never shows it as a light hairline.
  describe('the white under a picture', () => {
    it("learns the size of a new picture afresh, never keeping the last one's bands", () => {
      const load = (img: HTMLImageElement, width: number, height: number) => {
        Object.defineProperty(img, 'naturalWidth', { value: width, configurable: true });
        Object.defineProperty(img, 'naturalHeight', { value: height, configurable: true });
        fireEvent.load(img);
      };
      const view = (imageId: string, src: string) => {
        blob.state = { status: 'ready', src } as never;
        return (
          <ImageElementView
            element={image({ imageId })}
            ownerId="o"
            {...{ [`${noun}Id`]: 'd' }}
            shareCode={null}
          />
        );
      };
      const { container, rerender } = render(view('x', 'blob:x'));
      load(container.querySelector('img')!, 300, 300);
      expect(bandsOf(box(container))).not.toBe('none');
      rerender(view('y', 'blob:y'));
      load(container.querySelector('img')!, 600, 300);
      expect(bandsOf(box(container))).toBe('none');
    });
  });
}
