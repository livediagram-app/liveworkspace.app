'use client';

// A PDF's pinch, trackpad pinch and double-tap (liveworkspace/docs/specs/006-media/file-viewer.md "How each file opens").
// One finger scrolls as the browser scrolls; two zoom about the point between them; a wheel with Control held, which is
// how a trackpad pinch arrives, zooms about the pointer.

import { useEffect, type RefObject } from 'react';
import { useLatest } from '../frame';

type Point = { x: number; y: number };

const DOUBLE_TAP_MS = 300;
const TAP_SLOP_PX = 24;
const WHEEL_RATE = 0.01;

export function usePinch(
  target: RefObject<HTMLElement | null>,
  options: {
    scale: number;
    onScale: (scale: number, about: Point) => void;
    onDoubleTap: (about: Point) => void;
  },
): void {
  const latest = useLatest(options);
  useEffect(() => {
    const el = target.current;
    if (!el) return;
    let pinch: { apart: number; scale: number } | null = null;
    let tap: { t: number; at: Point } | null = null;
    let moved = false;
    const from = (x: number, y: number): Point => {
      const box = el.getBoundingClientRect();
      return { x: x - box.left, y: y - box.top };
    };
    const two = (touches: TouchList) => {
      const [a, b] = [touches[0]!, touches[1]!];
      return {
        apart: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1,
        mid: from((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2),
      };
    };
    const onStart = (e: TouchEvent) => {
      moved = e.touches.length > 1;
      if (e.touches.length !== 2) return;
      e.preventDefault();
      pinch = { apart: two(e.touches).apart, scale: latest.current.scale };
    };
    const onMove = (e: TouchEvent) => {
      moved = true;
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const { apart, mid } = two(e.touches);
      latest.current.onScale((pinch.scale * apart) / pinch.apart, mid);
    };
    const onEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null;
      const touch = e.changedTouches[0];
      if (moved || e.touches.length > 0 || !touch) return;
      const at = from(touch.clientX, touch.clientY);
      if (
        tap &&
        e.timeStamp - tap.t < DOUBLE_TAP_MS &&
        Math.hypot(at.x - tap.at.x, at.y - tap.at.y) < TAP_SLOP_PX
      ) {
        tap = null;
        e.preventDefault();
        latest.current.onDoubleTap(at);
      } else tap = { t: e.timeStamp, at };
    };
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const { scale, onScale } = latest.current;
      onScale(scale * Math.exp(-e.deltaY * WHEEL_RATE), from(e.clientX, e.clientY));
    };
    const active = { passive: false } as const;
    el.addEventListener('touchstart', onStart, active);
    el.addEventListener('touchmove', onMove, active);
    el.addEventListener('touchend', onEnd, active);
    el.addEventListener('wheel', onWheel, active);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('wheel', onWheel);
    };
  }, [target, latest]);
}
