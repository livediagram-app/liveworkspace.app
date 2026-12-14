// The first-run setup's progress (liveworkspace/docs/specs/003-accounts/onboarding.md, blueprints/onboarding.md "The
// setting"): one `all` scope key, `onboarding`, seeded as `due` by the accounts Worker when an account is made and
// moved on by liveworkspace.app's /welcome. A missing key (an account made before the setup, or after Reset All
// Settings) means not due: nothing here ever brings the flow back on its own. Pure data, no I/O.

export const ONBOARDING_KEY = 'onboarding';

/** The seven steps, in order. Pro for Individuals before Start (owner, 2026-12-13). */
export const ONBOARDING_STEPS = ['you', 'connect', 'ai', 'tools', 'team', 'pro', 'start'] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** Not started, under way, left for later (Finish later, Skip to my work), finished or dismissed. */
export type OnboardingStatus = 'due' | 'open' | 'later' | 'done';

export type OnboardingState = {
  status: OnboardingStatus;
  /** Where it was left: the step to pick up at. */
  step?: OnboardingStep;
  skipped: OnboardingStep[];
  done: OnboardingStep[];
};

/** What the accounts Worker writes when an account is made. */
export const ONBOARDING_SEED = { status: 'due' } as const;

const STATUSES: ReadonlySet<string> = new Set(['due', 'open', 'later', 'done']);
const STEPS: ReadonlySet<string> = new Set(ONBOARDING_STEPS);

export function isOnboardingStep(value: unknown): value is OnboardingStep {
  return typeof value === 'string' && STEPS.has(value);
}

// A stored list, kept to the known step ids, each once, in the steps' order: whatever is stored, it never grows.
function stepList(value: unknown): OnboardingStep[] {
  if (!Array.isArray(value)) return [];
  const given = new Set(value.filter(isOnboardingStep));
  return ONBOARDING_STEPS.filter((step) => given.has(step));
}

/** A stored value read as a state, or null for none (missing, not an object, an unknown status): null is not due. */
export function readOnboarding(value: unknown): OnboardingState | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (typeof record.status !== 'string' || !STATUSES.has(record.status)) return null;
  const state: OnboardingState = {
    status: record.status as OnboardingStatus,
    skipped: stepList(record.skipped),
    done: stepList(record.done),
  };
  if (isOnboardingStep(record.step)) state.step = record.step;
  return state;
}

/** Whether the flow should open on its own, right after sign-up. */
export function isOnboardingDue(state: OnboardingState | null): boolean {
  return state?.status === 'due';
}

/** Whether Home shows Finish setting up: not started, or left part way (an `open` one whose tab was closed too). */
export function showsSetupCard(state: OnboardingState | null): boolean {
  return state !== null && state.status !== 'done';
}

/** The steps not yet completed, in order. */
export function stepsLeft(state: OnboardingState | null): OnboardingStep[] {
  const done = new Set(state?.done ?? []);
  return ONBOARDING_STEPS.filter((step) => !done.has(step));
}

/** The step the flow picks up at: where it was left, else the first not completed, else the first. */
export function resumeStep(state: OnboardingState | null): OnboardingStep {
  return state?.step ?? stepsLeft(state)[0] ?? ONBOARDING_STEPS[0];
}

const withStep = (list: readonly OnboardingStep[], step: OnboardingStep, on: boolean) =>
  ONBOARDING_STEPS.filter((s) => (s === step ? on : list.includes(s)));

/** A step completed (Continue): it leaves the skipped list. */
export function completeStep(state: OnboardingState, step: OnboardingStep): OnboardingState {
  return {
    ...state,
    done: withStep(state.done, step, true),
    skipped: withStep(state.skipped, step, false),
  };
}

/** A step skipped: it leaves the done list. */
export function skipStep(state: OnboardingState, step: OnboardingStep): OnboardingState {
  return {
    ...state,
    skipped: withStep(state.skipped, step, true),
    done: withStep(state.done, step, false),
  };
}

/** The state as it is written: plain JSON, the step left out when there is none. */
export function onboardingValue(state: OnboardingState): Record<string, unknown> {
  const value: Record<string, unknown> = {
    status: state.status,
    skipped: state.skipped,
    done: state.done,
  };
  if (state.step) value.step = state.step;
  return value;
}
