'use client';

// What is wrong in a form, said on the field it is about, and the way to the first one
// (livemanage/docs/specs/004-interface-design/person-page.md "Something Wrong in a Form").
import { prefersReducedMotion, readVisualViewportBand } from '@liveworkspace/ui';
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import * as Icon from './icons';
import { scrollerOf } from './list-place';

/** What a field says of itself to a screen reader. Its red border follows from it (`FIELD`, bits.tsx). */
export type Told = { 'aria-invalid'?: true; 'aria-describedby'?: string };

/** Round several controls that are one answer, such as a rating. `data-wrong` marks it, and its first control is gone to. */
export const WRONG_BOX = 'rounded-xl outline-2 outline-offset-4 outline-wrong';

const lineOf = (id: string) => `${id}-wrong`;
export const told = (id: string, wrong: string | undefined): Told =>
  wrong ? { 'aria-invalid': true, 'aria-describedby': lineOf(id) } : {};

/** A mark and the words, so that it is never red alone. */
export const WrongWords = ({ children }: { children: ReactNode }) => (
  <>
    <Icon.Alert aria-hidden className="mt-0.5 shrink-0" />
    <span className="min-w-0">{children}</span>
  </>
);
export const WRONG_LINE = 'flex items-start gap-1.5 text-sm leading-snug font-medium text-wrong';

/** The line under field `id`. It isn't an alert: the field is gone to, and this is read with it. */
export const FieldError = ({ id, children }: { id: string; children: string | undefined }) =>
  children ? (
    <p id={lineOf(id)} data-field-error="" className={WRONG_LINE}>
      <WrongWords>{children}</WrongWords>
    </p>
  ) : null;

const EDGE = 16;
/** A phone's keyboard takes about half of what is seen, so a field is only clear of it in the upper part. */
const CLEAR = 0.45;
/** How long a keyboard may take to come up after the field has the cursor. */
const KEYBOARD_MS = 1_000;

const GLIDE_MS = 250;
let gliding = 0;

/** A smooth scroll of our own: a phone's browser moves to a field as it takes the cursor, which ends its own smooth scroll
 *  part way. A finger or a wheel stops it. */
function glide(scroller: HTMLElement, to: number) {
  cancelAnimationFrame(gliding);
  const end = Math.max(0, Math.min(to, scroller.scrollHeight - scroller.clientHeight));
  if (prefersReducedMotion()) {
    scroller.scrollTop = end;
    return;
  }
  const from = scroller.scrollTop;
  const began = performance.now();
  const stop = () => {
    cancelAnimationFrame(gliding);
    scroller.removeEventListener('pointerdown', stop);
    scroller.removeEventListener('wheel', stop);
  };
  scroller.addEventListener('pointerdown', stop);
  scroller.addEventListener('wheel', stop, { passive: true });
  const step = (now: number) => {
    const t = Math.min(1, Math.max(0, now - began) / GLIDE_MS);
    scroller.scrollTop = from + (end - from) * (1 - (1 - t) ** 3);
    if (t < 1) gliding = requestAnimationFrame(step);
    else stop();
  };
  gliding = requestAnimationFrame(step);
}

/** Scrolls so that `block` (a field with its label and line) is clear of every bar, and of the keyboard on a phone. */
function bring(block: HTMLElement) {
  const scroller = scrollerOf(block);
  if (!scroller) return;
  const box = scroller.getBoundingClientRect();
  const band = readVisualViewportBand();
  const top = Math.max(box.top, band?.top ?? 0);
  const bottom = Math.min(box.bottom, band ? band.top + band.height : Infinity);
  const at = block.getBoundingClientRect();
  const touch = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const clear = touch && !band ? top + (bottom - top) * CLEAR : bottom - EDGE;
  if (at.top >= top + EDGE && at.bottom <= clear) return;
  const over = touch ? EDGE : Math.max(EDGE, (bottom - top - at.height) / 2);
  glide(scroller, scroller.scrollTop + at.top - top - over);
}

const CONTROL = 'input, textarea, select, button';

/** Puts the cursor in the first field at fault inside `root`, and scrolls to it. */
function goToFirst(root: HTMLElement) {
  const first = root.querySelector<HTMLElement>('[aria-invalid="true"], [data-wrong]');
  if (!first) return;
  const control = first.matches(CONTROL) ? first : first.querySelector<HTMLElement>(CONTROL);
  const block = first.closest<HTMLElement>('[data-field]') ?? first;
  control?.focus({ preventScroll: true });
  bring(block);
  const view = window.visualViewport;
  if (!view) return;
  // Once more as the keyboard comes up, after the dialog has moved itself clear of it.
  const again = () => requestAnimationFrame(() => bring(block));
  view.addEventListener('resize', again);
  window.setTimeout(() => view.removeEventListener('resize', again), KEYBOARD_MS);
}

/** Brings what stopped a save into sight, such as the note with Try Again at the top of a long form. */
export function showAlert(root: HTMLElement | null) {
  // A frame on, once it is drawn.
  requestAnimationFrame(() => {
    const note = root?.querySelector<HTMLElement>('[role="alert"]');
    if (note) bring(note);
  });
}

/** Said of an email in every form that asks for one. */
export const WHOLE_EMAIL = 'Type the whole email address.';

const NONE: ReadonlySet<string> = new Set();

export type Problems<K extends string = string, E extends HTMLElement = HTMLElement> = {
  /** Goes on what holds the form's fields. */
  root: RefObject<E | null>;
  /** What to say on a field. Nothing before the first try, and nothing once it is right. */
  of: (key: K) => string | undefined;
  /** Called to save: true where something is in the way, which is then shown and gone to. */
  stop: () => boolean;
  /** Marks one the server turned away, and goes to it. `now` has to say what is wrong by then. */
  show: (key: K) => void;
};

/** `now` is what is wrong at this moment, by field, in words. */
export function useProblems<K extends string, E extends HTMLElement = HTMLFormElement>(
  now: Readonly<Record<K, string | false>>,
): Problems<K, E> {
  const root = useRef<E>(null);
  const [marked, setMarked] = useState(NONE);
  const [tries, setTries] = useState(0);
  const wrong = (Object.keys(now) as K[]).filter((key) => now[key]);
  const still = wrong.filter((key) => marked.has(key));
  // Put right, it is forgotten, so it doesn't come back while the field is being typed in again.
  if (still.length < marked.size) setMarked(new Set(still));
  useLayoutEffect(() => {
    if (tries > 0 && root.current) goToFirst(root.current);
  }, [tries]);
  const mark = (keys: readonly K[]) => {
    setMarked(new Set(keys));
    setTries((n) => n + 1);
  };
  const words = (key: K) => {
    const said: string | false = now[key];
    return marked.has(key) && said ? said : undefined;
  };
  return {
    root,
    of: words,
    stop: () => {
      if (wrong.length === 0) return false;
      mark(wrong);
      return true;
    },
    show: (key) => mark([key]),
  };
}
