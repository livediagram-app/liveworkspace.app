'use client';

// The image viewer's presses over its stage (liveworkspace/docs/specs/006-media/image-viewer.md "Zoom and pan",
// "Moving through the pictures", "Closing"): a zoomed picture is dragged to pan; two fingers pinch; a double-press
// zooms in or back to fit; on a touch screen a fitted picture swipes left or right to move and down to close, the
// picture following the finger down; a Control-wheel (a trackpad pinch) zooms and a plain wheel pans a zoomed picture;
// a press outside the picture closes. Points are from the room's centre (zoom.ts).
import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import {
  DOUBLE_PRESS_MS,
  DOUBLE_PRESS_SLOP_PX,
  FIT,
  PRESS_SLOP_PX,
  WHEEL_ZOOM_RATE,
  ZOOM_DOUBLE,
  clampPan,
  onPicture,
  swipeOf,
  zoomAbout,
  type Point,
  type Size,
  type View,
} from './zoom';

type Gestures = {
  room: RefObject<HTMLElement | null>;
  box: Size;
  roomSize: Size;
  view: View;
  setView: (next: View) => void;
  onMove: (dir: 1 | -1) => void;
  onClose: () => void;
};

// How long after the last wheel event the picture eases again.
const WHEEL_REST_MS = 150;

type Press = { x: number; y: number; t: number; touch: boolean; view: View };
type Pinch = { dist: number; mid: Point; view: View };

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export function useViewerGestures({
  room,
  box,
  roomSize,
  view,
  setView,
  onMove,
  onClose,
}: Gestures) {
  const pointers = useRef(new Map<number, Point>());
  const press = useRef<Press | null>(null);
  const pinch = useRef<Pinch | null>(null);
  const lastPress = useRef<{ t: number; x: number; y: number } | null>(null);
  // How far a fitted picture has been pulled down by a finger, drawn as it follows.
  const [pull, setPull] = useState(0);
  // Whether a finger, the mouse or the wheel is moving the picture now: it follows them directly, while a change made
  // any other way (a button, a key, a double-press, a pull let go) eases (the stage's transition).
  const [following, setFollowing] = useState(false);
  const wheelRest = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The latest values, read by the wheel's own listener.
  const latest = useRef({ box, roomSize, view, setView });
  useEffect(() => {
    latest.current = { box, roomSize, view, setView };
  });

  const pointOf = (clientX: number, clientY: number): Point => {
    const r = room.current?.getBoundingClientRect();
    if (!r) return { x: 0, y: 0 };
    return { x: clientX - (r.left + r.width / 2), y: clientY - (r.top + r.height / 2) };
  };

  useEffect(() => {
    const el = room.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const { box: b, roomSize: s, view: v, setView: set } = latest.current;
      const follow = () => {
        setFollowing(true);
        if (wheelRest.current) clearTimeout(wheelRest.current);
        wheelRest.current = setTimeout(() => setFollowing(false), WHEEL_REST_MS);
      };
      if (e.ctrlKey) {
        e.preventDefault();
        follow();
        const r = el.getBoundingClientRect();
        const at = { x: e.clientX - (r.left + r.width / 2), y: e.clientY - (r.top + r.height / 2) };
        set(zoomAbout(v, v.scale * Math.exp(-e.deltaY * WHEEL_ZOOM_RATE), at, b, s));
        return;
      }
      if (v.scale <= 1) return;
      e.preventDefault();
      follow();
      set(clampPan({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }, b, s));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      if (wheelRest.current) clearTimeout(wheelRest.current);
    };
  }, [room]);

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const at = pointOf(e.clientX, e.clientY);
    pointers.current.set(e.pointerId, at);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setFollowing(true);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [Point, Point];
      pinch.current = { dist: distance(a, b), mid: midpoint(a, b), view };
      press.current = null;
      setPull(0);
      return;
    }
    if (pointers.current.size === 1)
      press.current = { ...at, t: e.timeStamp, touch: e.pointerType !== 'mouse', view };
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    const at = pointOf(e.clientX, e.clientY);
    pointers.current.set(e.pointerId, at);
    const p = pinch.current;
    if (p && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()] as [Point, Point];
      const zoomed = zoomAbout(
        p.view,
        (p.view.scale * distance(a, b)) / (p.dist || 1),
        p.mid,
        box,
        roomSize,
      );
      const mid = midpoint(a, b);
      setView(
        clampPan(
          { ...zoomed, x: zoomed.x + mid.x - p.mid.x, y: zoomed.y + mid.y - p.mid.y },
          box,
          roomSize,
        ),
      );
      return;
    }
    const s = press.current;
    if (!s) return;
    if (s.view.scale > 1) {
      setView(
        clampPan({ ...s.view, x: s.view.x + at.x - s.x, y: s.view.y + at.y - s.y }, box, roomSize),
      );
      return;
    }
    // A fitted picture follows a finger pulling it down.
    const dy = at.y - s.y;
    if (s.touch && dy > 0 && dy > Math.abs(at.x - s.x)) setPull(dy);
    else if (pull) setPull(0);
  };

  const end = (e: PointerEvent<HTMLElement>, cancelled: boolean) => {
    if (!pointers.current.has(e.pointerId)) return;
    const at = pointOf(e.clientX, e.clientY);
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) setFollowing(false);
    if (pinch.current) {
      if (pointers.current.size === 0) pinch.current = null;
      return;
    }
    const s = press.current;
    press.current = null;
    setPull(0);
    if (!s || cancelled) return;
    const dx = at.x - s.x;
    const dy = at.y - s.y;
    if (s.touch && s.view.scale <= 1) {
      const swipe = swipeOf(dx, dy, e.timeStamp - s.t);
      if (swipe === 'close') return onClose();
      if (swipe) return onMove(swipe === 'next' ? 1 : -1);
    }
    if (Math.hypot(dx, dy) >= PRESS_SLOP_PX) return;
    // A press: outside the picture closes; a second on it soon after zooms in, or back to fit.
    if (!onPicture(at, s.view, box)) {
      lastPress.current = null;
      return onClose();
    }
    const last = lastPress.current;
    if (
      last &&
      e.timeStamp - last.t <= DOUBLE_PRESS_MS &&
      Math.hypot(at.x - last.x, at.y - last.y) <= DOUBLE_PRESS_SLOP_PX
    ) {
      lastPress.current = null;
      setView(view.scale > 1 ? FIT : zoomAbout(view, ZOOM_DOUBLE, at, box, roomSize));
      return;
    }
    lastPress.current = { t: e.timeStamp, x: at.x, y: at.y };
  };

  return {
    pull,
    following,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: PointerEvent<HTMLElement>) => end(e, false),
      onPointerCancel: (e: PointerEvent<HTMLElement>) => end(e, true),
    },
  };
}
