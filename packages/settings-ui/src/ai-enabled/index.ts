'use client';

// No AI in the page (liveworkspace/docs/specs/003-accounts/ai-keys.md "No AI"): the one flag every AI entry point in
// every app reads, so turning AI off hides them all and turning it back on brings them all back at once. One per page,
// so a module value with its listeners (as the editors' AI source scope is), not a provider around the tree; the host
// starts it with its account door (`watchAiEnabled`) and every entry point reads `useAiEnabled()`.
//
// Read once as the host starts, again whenever Settings › AI says it changed something on this page, and again when
// the page comes back into view, so a change made in another app's tab applies as soon as this one is looked at. The
// last answer is kept in the browser (a boolean, nothing of the account), so a reload with No AI on never flashes the
// AI features before the read lands. A guest, a signed-out page or a self-hosted editor has no account choice: AI is
// on.
import { createElement, Fragment, useSyncExternalStore, type ReactNode } from 'react';
import { AI_KEY_CHANGED_EVENT } from '../ai-source/ai-key-changed';
import type { SettingsRequest } from '../request';

/** Where the choice is read and set, under the account routes (`/api/account/ai-off`). */
export const AI_OFF_PATH = '/ai-off';

/** The browser's copy of the last answer, so a reload starts where the account was. */
export const AI_OFF_STORAGE_KEY = 'liveworkspace:ai-off';

// A focus or a return to the tab reads again at most this often: a quick switch back and forth asks once.
const REREAD_GAP_MS = 2_000;

function storedOff(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(AI_OFF_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

let off: boolean | null = null;
const listeners = new Set<() => void>();

const current = (): boolean => (off ??= storedOff());

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

const getEnabled = () => !current();
// The server renders every AI entry point; the page's first render reads the kept answer.
const getServerEnabled = () => true;

/** Says the account's choice: every entry point on the page follows at once. Kept in the browser for the next load,
 *  unless `keep` is false: a team's work turned off by its admins is that page's alone, never the person's own. */
export function setAiOff(next: boolean, keep = true): void {
  try {
    if (!keep) {
      // Not this person's choice: the browser's copy stays theirs.
    } else if (next) window.localStorage.setItem(AI_OFF_STORAGE_KEY, '1');
    else window.localStorage.removeItem(AI_OFF_STORAGE_KEY);
  } catch {
    // A browser that keeps nothing reads the account again next load.
  }
  if (current() === next) return;
  off = next;
  for (const listener of listeners) listener();
}

/** Whether the AI features show: false while the account has No AI on. The one hook every AI entry point reads. */
export function useAiEnabled(): boolean {
  return useSyncExternalStore(subscribe, getEnabled, getServerEnabled);
}

/** The same, outside React (a command list, a shortcut handler). */
export const aiEnabledNow = (): boolean => !current();

/** Draws its children only while AI is on: the wrapper for an AI entry point that is a whole element. */
export function AiOnly({ children }: { children: ReactNode }) {
  return useAiEnabled() ? createElement(Fragment, null, children) : null;
}

/** Starts reading the account's choice through `request` (its bearer or session door), and keeps reading it as above.
 *  Null `request`: no account (a guest, signed out), so AI is on. With `teamId`, the page is that team's work: off too
 *  while its admins or its organisation's turned AI off there (ai-keys.md "No AI for a team or an organisation").
 *  Answers the stop. */
export function watchAiEnabled(
  request: SettingsRequest | null,
  teamId: string | null = null,
): () => void {
  if (!request) {
    setAiOff(false);
    return () => {};
  }
  let live = true;
  let latest = 0;
  let lastRead = 0;
  const read = async () => {
    const mine = ++latest;
    lastRead = Date.now();
    const result = await request<{ off: unknown; by?: unknown }>(
      teamId ? `${AI_OFF_PATH}?team=${encodeURIComponent(teamId)}` : AI_OFF_PATH,
    );
    if (!live || mine !== latest) return;
    // A refusal for a guest or a signed-out page means no account choice; any other failure keeps what is known.
    // Off by the team or its organisation is this page's alone: the person's own copy is kept as it is.
    if (result.ok) {
      const byTeam = result.data.by === 'team' || result.data.by === 'organisation';
      setAiOff(result.data.off === true, !byTeam);
    } else if (result.status === 401) setAiOff(false);
  };
  const again = () => {
    if (Date.now() - lastRead >= REREAD_GAP_MS) void read();
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') again();
  };
  const changed = () => void read();
  void read();
  window.addEventListener(AI_KEY_CHANGED_EVENT, changed);
  window.addEventListener('focus', again);
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    live = false;
    window.removeEventListener(AI_KEY_CHANGED_EVENT, changed);
    window.removeEventListener('focus', again);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

/** For tests: forget the page's answer, so the next read starts from the browser's copy. */
export function __resetAiEnabled(): void {
  off = null;
}
