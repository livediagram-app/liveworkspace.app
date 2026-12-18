// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ImageViewer } from './ImageViewer';

// liveworkspace/docs/specs/006-media/image-viewer.md "Zoom and pan": the presses over a measured stage. The room is a
// 1000 x 600 box at the page's top left, and the picture 2000 x 1200, so it fits the room exactly.

const ROOM = { width: 1000, height: 600 };
const restore: Array<() => void> = [];

beforeAll(() => {
  const proto = HTMLElement.prototype;
  for (const [prop, value] of [
    ['clientWidth', ROOM.width],
    ['clientHeight', ROOM.height],
  ] as const) {
    const before = Object.getOwnPropertyDescriptor(proto, prop);
    Object.defineProperty(proto, prop, { configurable: true, get: () => value });
    restore.push(() => before && Object.defineProperty(proto, prop, before));
  }
  const rect = proto.getBoundingClientRect;
  proto.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      width: ROOM.width,
      height: ROOM.height,
      right: ROOM.width,
      bottom: ROOM.height,
    }) as DOMRect;
  restore.push(() => (proto.getBoundingClientRect = rect));
});
afterAll(() => restore.forEach((r) => r()));
afterEach(cleanup);

function open() {
  render(
    <ImageViewer
      images={[
        { key: 'a', name: 'Wide', src: 'blob:a' },
        { key: 'b', name: 'Next', src: 'blob:b' },
      ]}
      start={0}
      onClose={() => {}}
    />,
  );
  const img = screen.getByRole<HTMLImageElement>('img', { name: 'Wide' });
  Object.defineProperty(img, 'naturalWidth', { value: 2000 });
  Object.defineProperty(img, 'naturalHeight', { value: 1200 });
  fireEvent.load(img);
  const room = document.querySelector('[data-viewer-room]') as HTMLElement;
  const zoom = () => screen.getByRole('button', { name: 'Fit to Screen' }).textContent;
  return { img, room, zoom };
}

const press = (el: HTMLElement, x: number, y: number, id = 1, pointerType = 'mouse') => {
  fireEvent.pointerDown(el, { pointerId: id, pointerType, button: 0, clientX: x, clientY: y });
  fireEvent.pointerUp(el, { pointerId: id, pointerType, button: 0, clientX: x, clientY: y });
};

describe('viewer gestures', () => {
  it('fits the picture to the room', () => {
    const { img } = open();
    expect(img.style.width).toBe('1000px');
    expect(img.style.height).toBe('600px');
  });

  it('zooms in on a double-press and back to fit on another', () => {
    const { room, zoom } = open();
    press(room, 500, 300);
    press(room, 500, 300);
    expect(zoom()).toBe('250%');
    press(room, 500, 300);
    press(room, 500, 300);
    expect(zoom()).toBe('100%');
  });

  it('pans a zoomed picture by a drag, held inside the stage', () => {
    const { img, room } = open();
    fireEvent.keyDown(document, { key: '+' });
    fireEvent.pointerDown(room, {
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      clientX: 500,
      clientY: 300,
    });
    fireEvent.pointerMove(room, { pointerId: 1, pointerType: 'mouse', clientX: 400, clientY: 300 });
    expect(img.style.transform).toBe('translate(-100px) scale(1.5)');
    // 1500 x 900 in 1000 x 600: at most 250 either way.
    fireEvent.pointerMove(room, {
      pointerId: 1,
      pointerType: 'mouse',
      clientX: -500,
      clientY: 900,
    });
    expect(img.style.transform).toBe('translate(-250px, 150px) scale(1.5)');
    fireEvent.pointerUp(room, { pointerId: 1, pointerType: 'mouse', clientX: -500, clientY: 900 });
  });

  it('pinches with two fingers about their midpoint', () => {
    const { room, zoom } = open();
    fireEvent.pointerDown(room, { pointerId: 1, pointerType: 'touch', clientX: 400, clientY: 300 });
    fireEvent.pointerDown(room, { pointerId: 2, pointerType: 'touch', clientX: 600, clientY: 300 });
    fireEvent.pointerMove(room, { pointerId: 2, pointerType: 'touch', clientX: 800, clientY: 300 });
    expect(zoom()).toBe('200%');
    fireEvent.pointerUp(room, { pointerId: 2, pointerType: 'touch', clientX: 800, clientY: 300 });
    fireEvent.pointerUp(room, { pointerId: 1, pointerType: 'touch', clientX: 400, clientY: 300 });
    // Zoomed, a swipe pans rather than moving to the next picture.
    fireEvent.pointerDown(room, { pointerId: 3, pointerType: 'touch', clientX: 500, clientY: 300 });
    fireEvent.pointerUp(room, { pointerId: 3, pointerType: 'touch', clientX: 300, clientY: 300 });
    expect(screen.getByRole('dialog', { name: 'Wide' })).toBeTruthy();
  });

  it('zooms on a Control-wheel (a trackpad pinch) and pans a zoomed picture on a plain one', () => {
    const { img, room, zoom } = open();
    fireEvent.wheel(room, { deltaY: 40, deltaX: 0, clientX: 500, clientY: 300 });
    expect(img.style.transform).toBe('translate(0px) scale(1)');
    fireEvent.wheel(room, { ctrlKey: true, deltaY: -100, clientX: 500, clientY: 300 });
    expect(zoom()).toBe('272%');
    fireEvent.wheel(room, { deltaY: 40, deltaX: 30, clientX: 500, clientY: 300 });
    expect(img.style.transform).toMatch(/^translate\(-30px, -40px\)/);
  });

  it('springs a short pull down back, and lets a cancelled press go', () => {
    const { room } = open();
    fireEvent.pointerDown(room, { pointerId: 1, pointerType: 'touch', clientX: 500, clientY: 300 });
    fireEvent.pointerMove(room, { pointerId: 1, pointerType: 'touch', clientX: 500, clientY: 340 });
    fireEvent.pointerMove(room, { pointerId: 1, pointerType: 'touch', clientX: 560, clientY: 300 });
    fireEvent.pointerCancel(room, {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 560,
      clientY: 300,
    });
    expect(screen.getByRole('dialog', { name: 'Wide' })).toBeTruthy();
    expect((document.querySelector('[data-viewer-ground]') as HTMLElement).style.opacity).toBe('');
  });
});
