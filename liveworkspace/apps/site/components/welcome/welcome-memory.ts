// Back where you were (liveworkspace/docs/specs/003-accounts/onboarding.md "Saved as you go"): the screen the flow was
// on, its Start pick and its progress, kept in this browser for 10 minutes for the account it belongs to, so leaving
// /welcome part way and coming back opens where it was. And each screen's own address (`?step=`), so the browser's Back
// and Forward move between the steps. Nothing here leaves the browser.
import type { BrandApp } from '@liveworkspace/brand';
import { ONBOARDING_STEPS, type OnboardingState } from '@liveworkspace/platform-kit/onboarding';
import type { Screen } from './flow-model';

/** How long a left flow is remembered. */
export const WELCOME_MEMORY_MS = 10 * 60_000;

export const WELCOME_MEMORY_KEY = 'lw-welcome-memory';

/** The address's parameter naming the screen. */
export const STEP_PARAM = 'step';

export type WelcomeMemory = {
  /** The signed-in account it belongs to. */
  account: string;
  screen: Screen;
  startApp: BrandApp;
  state: OnboardingState;
  /** When it was written. */
  at: number;
};

const SCREENS: readonly string[] = ['welcome', ...ONBOARDING_STEPS, 'invited', 'finish'];

/** A screen's name from the address or storage, or null for anything else. The finish is never reopened. */
export function screenOf(value: unknown): Screen | null {
  return typeof value === 'string' && value !== 'finish' && SCREENS.includes(value)
    ? (value as Screen)
    : null;
}

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Remembers where the flow is. Storage off or full: nothing is remembered, nothing breaks. */
export function rememberWelcome(memory: Omit<WelcomeMemory, 'at'>, now = Date.now()): void {
  try {
    storage()?.setItem(WELCOME_MEMORY_KEY, JSON.stringify({ ...memory, at: now }));
  } catch {
    // Full or refused: the flow opens as it would without it.
  }
}

/** Forgets it: the flow was finished or left for later. */
export function forgetWelcome(): void {
  try {
    storage()?.removeItem(WELCOME_MEMORY_KEY);
  } catch {
    // Nothing kept to forget.
  }
}

/** Where the flow was, when it is this account's and under 10 minutes old; else null (and an old or another account's
 *  memory is forgotten). */
export function recallWelcome(account: string, now = Date.now()): WelcomeMemory | null {
  let raw: string | null;
  try {
    raw = storage()?.getItem(WELCOME_MEMORY_KEY) ?? null;
  } catch {
    return null;
  }
  if (!raw) return null;
  let value: Partial<WelcomeMemory> | null;
  try {
    value = JSON.parse(raw) as Partial<WelcomeMemory>;
  } catch {
    value = null;
  }
  const screen = screenOf(value?.screen);
  const fresh =
    typeof value?.at === 'number' && now - value.at >= 0 && now - value.at < WELCOME_MEMORY_MS;
  if (
    !value ||
    !account ||
    value.account !== account ||
    !screen ||
    !fresh ||
    typeof value.state !== 'object' ||
    value.state === null ||
    typeof value.startApp !== 'string'
  ) {
    forgetWelcome();
    return null;
  }
  return { ...(value as WelcomeMemory), screen };
}

/** The address for a screen: this one's, with `step` set (the welcome has none) and every other parameter kept. */
export function stepHref(href: string, screen: Screen): string {
  const url = new URL(href);
  if (screen === 'welcome') url.searchParams.delete(STEP_PARAM);
  else url.searchParams.set(STEP_PARAM, screen);
  return `${url.pathname}${url.search}${url.hash}`;
}

/** The screen an address names, or null. */
export function stepFromSearch(search: string): Screen | null {
  return screenOf(new URLSearchParams(search).get(STEP_PARAM));
}

/** Which way a move goes, for the motion: forward through the flow, or back. */
export function moveDirection(from: Screen, to: Screen): 1 | -1 {
  const order = (s: Screen) =>
    s === 'welcome' ? -2 : s === 'invited' ? -1 : s === 'finish' ? 99 : ONBOARDING_STEPS.indexOf(s);
  return order(to) >= order(from) ? 1 : -1;
}
