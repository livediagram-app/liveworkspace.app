// The welcome's moves, kept pure (liveworkspace/docs/specs/003-accounts/onboarding.md "Back, Skip and Continue",
// "Saved as you go"): which screen comes next, what each move writes to the `onboarding` setting and which events it
// sends. The page (WelcomeFlow) runs them; the tests hold every path.
import {
  completeStep,
  resumeStep,
  skipStep,
  type OnboardingState,
  type OnboardingStep,
} from '@liveworkspace/platform-kit/onboarding';
import type { OnboardingTelemetryAction, OnboardingTelemetryStep } from '@liveworkspace/telemetry';
import type { BrandApp } from '@liveworkspace/brand';
import { firstCharacter } from '@liveworkspace/model-core/text-cut';
import { flowSteps, joinWords, STEP_LABELS, STEP_TELEMETRY } from '@/lib/onboarding';

/** A screen of the flow: the welcome, a step, the invitation (in the Team step's place) or the finish. */
export type Screen = 'welcome' | OnboardingStep | 'invited' | 'finish';

/** A step's position, 0 to 6, for "n of 7"; -1 for the screens off it (the welcome, the invitation, the finish) and
 *  for a step this build leaves out (Pro with Pro off). */
export function stepIndex(screen: Screen): number {
  return (flowSteps() as readonly string[]).indexOf(screen);
}

/** The step a screen is, for progress and telemetry; null off the bar. */
export function stepOf(screen: Screen): OnboardingStep | null {
  return stepIndex(screen) >= 0 ? (screen as OnboardingStep) : null;
}

/** The screen after this one: Begin opens the invitation first when one is waiting, then the steps, then the
 *  finish after Start. */
export function nextScreen(screen: Screen, invited: boolean): Screen {
  if (screen === 'welcome') return invited ? 'invited' : 'you';
  if (screen === 'invited') return 'you';
  if (screen === 'finish') return 'finish';
  return flowSteps()[stepIndex(screen) + 1] ?? 'finish';
}

/** The screen Back goes to; null on the first step and off the bar, which have no Back. */
export function previousScreen(screen: Screen): Screen | null {
  const i = stepIndex(screen);
  return i > 0 ? flowSteps()[i - 1]! : null;
}

/** Where the flow opens: Welcome when due, opened again or never started, else the step it was left on. */
export function openingScreen(state: OnboardingState | null, again: boolean): Screen {
  if (again || !state || state.status === 'due' || state.status === 'done') return 'welcome';
  return resumeStep(state);
}

/** Whether the opening is a resume, which says "Welcome back" with Start over. */
export function isResume(state: OnboardingState | null, again: boolean): boolean {
  return !again && state !== null && (state.status === 'open' || state.status === 'later');
}

export type Move = {
  state: OnboardingState;
  events: [OnboardingTelemetryAction, OnboardingTelemetryStep][];
};

const at = (screen: Screen) =>
  screen === 'invited' ? STEP_TELEMETRY.team : STEP_TELEMETRY[stepOf(screen) ?? 'welcome'];

/** Arriving on a screen: it is where the person is now. The finish writes `done`; the invitation is the Team's. */
export function arrive(state: OnboardingState, screen: Screen): Move {
  if (screen === 'finish') return { state: { ...state, status: 'done' }, events: [] };
  const step = stepOf(screen);
  return {
    state: step ? { ...state, status: 'open', step } : state,
    events: [['Reached', screen === 'invited' ? 'Team' : at(screen)]],
  };
}

/** Joining an invited team: the Team step is done, and the welcome carries on (owner, 2026-12-12). */
export function joinTeam(state: OnboardingState): Move {
  return { state: completeStep(state, 'team'), events: [['Completed', 'Team']] };
}

/** Start over: back to the welcome, what was skipped or done forgotten. */
export function startOver(): OnboardingState {
  return { status: 'open', skipped: [], done: [] };
}

/** Continue on a step: completed. */
export function complete(state: OnboardingState, screen: Screen): Move {
  const step = stepOf(screen);
  if (!step) return { state, events: [['Completed', 'Welcome']] };
  return { state: completeStep(state, step), events: [['Completed', at(screen)]] };
}

/** Skip on a step: skipped, its choices left as they were. */
export function skip(state: OnboardingState, screen: Screen): Move {
  const step = stepOf(screen);
  if (!step) return { state, events: [] };
  return { state: skipStep(state, step), events: [['Skipped', at(screen)]] };
}

/** Finish later (or Skip to my work): left for later where it is, so Home shows the card. */
export function leave(state: OnboardingState, screen: Screen): Move {
  const step = stepOf(screen) ?? state.step;
  const next: OnboardingState = { ...state, status: 'later' };
  if (step) next.step = step;
  return { state: next, events: [['Left', at(screen)]] };
}

/** Dock's main action's words on each step. */
export function primaryLabel(
  screen: Screen,
  context: { toolsConnected: boolean; startLabel: string; proOffered?: boolean },
): string {
  if (screen === 'start') return `Open ${context.startLabel}`;
  if (screen === 'tools' && !context.toolsConnected) return 'No Thanks';
  // Pro: Continue goes on with nothing started, so it says so while Pro is on offer.
  if (screen === 'pro' && context.proOffered) return 'Not Now';
  return 'Continue';
}

/** The app each screen lights: its background's glow. */
export const SCREEN_APP: Record<Screen, BrandApp | null> = {
  welcome: null,
  you: 'liveplanner',
  team: 'livehuddle',
  invited: 'livehuddle',
  connect: 'livediagram',
  ai: 'liveknowledge',
  tools: null,
  pro: 'livedesign',
  start: 'livedocuments',
  finish: null,
};

/** Each step as the finish names it when skipped ("You skipped Your profile and Team."). */
// Mid-sentence, the two steps named "Your …" read in lower case: "You skipped your profile and Team."
const SKIPPED_NAMES: Record<OnboardingStep, string> = {
  ...STEP_LABELS,
  you: 'your profile',
  ai: 'your AI',
};

/** The finish's line for the steps skipped, in step order, and where to finish them: "You skipped Team. Pick it up any
 *  time from Finish setting up on Home." (Home's card, SetupCard). Null when none was skipped. */
export function skippedLine(skipped: readonly OnboardingStep[]): string | null {
  const steps = flowSteps().filter((step) => skipped.includes(step));
  if (!steps.length) return null;
  const names = joinWords(steps.map((step) => SKIPPED_NAMES[step]));
  return `You skipped ${names}. Pick ${steps.length === 1 ? 'it' : 'them'} up any time from Finish setting up on Home.`;
}

/** Up to two letters for an avatar, from a display name. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const letters = Array.from(words[0]!);
  const last = words.length > 1 ? firstCharacter(words.at(-1)!) : (letters[1] ?? '');
  return `${letters[0]}${last}`.toUpperCase();
}

/** The first word of a display name, for "Welcome in, Sam." */
export function firstNameOf(name: string): string {
  return name.trim().split(/\s+/)[0] ?? '';
}

/** Up to 20 addresses typed into one field, split on commas, semicolons and spaces, each once. A left-to-right
 *  scan, no regular expression over the whole text. */
export function splitEmails(text: string, max = 20): string[] {
  const out: string[] = [];
  let word = '';
  const take = () => {
    const email = word.trim().toLowerCase();
    word = '';
    if (email && !out.includes(email) && out.length < max) out.push(email);
  };
  for (const ch of text) {
    if (ch === ',' || ch === ';' || ch === ' ' || ch === '\n' || ch === '\t') take();
    else word += ch;
  }
  take();
  return out;
}

/** Whether a typed address looks like one: something, an @, something with a dot. */
export function looksLikeEmail(email: string): boolean {
  const at = email.indexOf('@');
  if (at <= 0 || at !== email.lastIndexOf('@')) return false;
  const domain = email.slice(at + 1);
  const dot = domain.lastIndexOf('.');
  return dot > 0 && dot < domain.length - 1;
}

/** Days until an invitation sent at `sentAt` ends (28 days), never below 1 while it is open. */
export function inviteDaysLeft(sentAt: number | undefined, now: number): number | null {
  if (sentAt === undefined) return null;
  const left = Math.ceil((sentAt + 28 * 86_400_000 - now) / 86_400_000);
  return Math.max(1, left);
}
