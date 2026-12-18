'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createListeners } from '../../lib/listeners';

// Learn's data (liveworkspace/docs/specs/011-workbench/learn.md "Levels and done-state are data"): each app's lessons,
// published by the hosts that run them, and whether Learn is open. The modal reads only this, so grading a lesson
// (Work Tracker 1940) or ticking one the open file already shows (Work Tracker 1939) is a change to a host's data.
// A module store, like tour-offer.ts: one editor per page.

export type LearnLevel = 'beginner' | 'intermediate' | 'advanced';

/** The levels in order, as the rail lists them and the 1, 2 and 3 keys pick them. */
export const LEARN_LEVELS: readonly LearnLevel[] = ['beginner', 'intermediate', 'advanced'];

export const LEARN_LEVEL_NAMES: Record<LearnLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

/** A lesson with no level yet is Beginner, until Work Tracker 1940 grades it. */
export const DEFAULT_LEARN_LEVEL: LearnLevel = 'beginner';

/** How far a lesson left part-way got: a share of it, and the words for it ("6 s of 10 s watched"). */
export type LearnProgress = { value: number; label: string };

export type LearnLesson = {
  id: string;
  title: string;
  /** What it teaches, in one line. */
  line: string;
  level?: LearnLevel;
  /** "20 s", "3 missions", "6 steps". */
  length?: string;
  /** Its length when it must be worked out (it may load): asked only as Learn opens. */
  measureLength?: () => string | undefined | Promise<string | undefined>;
  /** The verb on its button and its meta line: a replay is watched, anything else started. */
  kind?: 'watch' | 'tour';
  /** Its glyph, drawn on its card's illustration. */
  icon?: ReactNode;
  /** Taken, by the app's own record. */
  done?: boolean;
  /** Started and left part-way. */
  progress?: LearnProgress;
  /** The open file already shows what it teaches (Work Tracker 1939). */
  doneInFile?: boolean;
  onUntick?: () => void;
  /** Why it can't start here ("Plays in a Draw tab"); absent, it can. */
  unavailable?: string;
  start: () => void;
};

/** A lesson as Learn holds it: keyed by its source, so two hosts' ids never meet. */
export type LearnEntry = LearnLesson & { key: string; source: string };

type Source = { lessons: readonly LearnEntry[]; loading: boolean };

const sources = new Map<string, Source>();
let all: readonly LearnEntry[] = [];
let loading = false;
const listeners = createListeners();

function rebuild(): void {
  all = [...sources.values()].flatMap((s) => s.lessons);
  loading = [...sources.values()].some((s) => s.loading);
  listeners.notify();
}

export const learnKey = (source: string, id: string) => `${source}:${id}`;

/** Publishes `source`'s lessons, or takes them back (null). */
export function publishLearnLessons(
  source: string,
  lessons: readonly LearnLesson[] | null,
  options: { loading?: boolean } = {},
): void {
  if (lessons === null) {
    if (!sources.delete(source)) return;
  } else {
    sources.set(source, {
      lessons: lessons.map((l) => ({ ...l, key: learnKey(source, l.id), source })),
      loading: options.loading === true,
    });
  }
  rebuild();
}

const allLessons = () => all;
const isLoading = () => loading;
const EMPTY: readonly LearnEntry[] = [];

/** Every published lesson now, read outside render (a host's test, a driver). */
export function learnLessons(): readonly LearnEntry[] {
  return all;
}

/** Every published lesson, in the order their sources first published. */
export function useLearnLessonsPublished(): readonly LearnEntry[] {
  return useSyncExternalStore(listeners.subscribe, allLessons, () => EMPTY);
}

/** Whether any source is still reading the person's progress. */
export function useLearnLoading(): boolean {
  return useSyncExternalStore(listeners.subscribe, isLoading, () => false);
}

// What a lesson shows, as one string: a source republishes only when it changes.
function signature(lessons: readonly LearnLesson[] | null, loadingNow: boolean): string {
  if (!lessons) return 'none';
  return JSON.stringify([
    loadingNow,
    lessons.map((l) => [
      l.id,
      l.title,
      l.line,
      l.level,
      l.length,
      l.kind,
      l.done,
      l.progress?.value,
      l.progress?.label,
      l.doneInFile,
      !!l.onUntick,
      !!l.measureLength,
      l.unavailable,
    ]),
  ]);
}

/**
 * A host's lessons in Learn while `lessons` is non-null, taken back when null or on unmount. Republished only when what
 * they show changes; `start`, `onUntick` and `measureLength` are read from the latest render when used, so a host may
 * pass fresh closures every render. A glyph is taken as published: pass a module constant.
 */
export function useLearnLessons(
  source: string,
  lessons: readonly LearnLesson[] | null,
  options: { loading?: boolean } = {},
): void {
  const latest = useRef(lessons);
  useEffect(() => {
    latest.current = lessons;
  });
  const loadingNow = options.loading === true;
  const sig = signature(lessons, loadingNow);
  useEffect(() => {
    const now = latest.current;
    if (!now) {
      publishLearnLessons(source, null);
      return;
    }
    const find = (id: string) => latest.current?.find((l) => l.id === id);
    publishLearnLessons(
      source,
      now.map((l) => ({
        ...l,
        start: () => find(l.id)?.start(),
        ...(l.onUntick ? { onUntick: () => find(l.id)?.onUntick?.() } : {}),
        ...(l.measureLength ? { measureLength: () => find(l.id)?.measureLength?.() } : {}),
      })),
      { loading: loadingNow },
    );
    // oxlint-disable-next-line react/exhaustive-deps -- `sig` stands for the lessons' data; the closures are read through `latest`
  }, [source, sig]);
  useEffect(() => () => publishLearnLessons(source, null), [source]);
}

// Whether Learn is open.
let open = false;
const openListeners = createListeners();
const isOpen = () => open;

function setOpen(next: boolean): void {
  if (open === next) return;
  open = next;
  openListeners.notify();
}

/** Opens Learn (the Learn button, a Settings rerun, a lesson's end). */
export function openLearn(): void {
  setOpen(true);
}

export function closeLearn(): void {
  setOpen(false);
}

export function toggleLearn(): void {
  setOpen(!open);
}

export function learnIsOpen(): boolean {
  return open;
}

export function useLearnOpen(): boolean {
  return useSyncExternalStore(openListeners.subscribe, isOpen, () => false);
}

// The hosts mounted (one per Learn button on the page): only the first draws Learn, so two bars never draw two.
let hosts: readonly symbol[] = [];
const hostListeners = createListeners();
const firstHost = () => hosts[0] ?? null;

/** Whether this host is the one that draws Learn. */
export function useLearnHostClaim(): boolean {
  const [me] = useState(() => Symbol('learn-host'));
  useEffect(() => {
    hosts = [...hosts, me];
    hostListeners.notify();
    return () => {
      hosts = hosts.filter((h) => h !== me);
      hostListeners.notify();
    };
  }, [me]);
  return useSyncExternalStore(hostListeners.subscribe, firstHost, () => null) === me;
}

/** Every source withdrawn and Learn closed, for tests. */
export function resetLearnForTests(): void {
  sources.clear();
  all = [];
  loading = false;
  open = false;
  listeners.notify();
  openListeners.notify();
}
