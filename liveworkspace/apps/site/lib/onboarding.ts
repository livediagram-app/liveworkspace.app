// The first-run setup's side of the site (liveworkspace/docs/specs/003-accounts/onboarding.md, blueprints/onboarding.md):
// reading and moving the `onboarding` setting, the detour after a sign-up, the one `next` /welcome accepts, and the
// step names the flow and its telemetry share. A read never waits long and never blocks: whatever goes wrong, the
// person goes where they were going.
import {
  ONBOARDING_KEY,
  ONBOARDING_STEPS,
  onboardingValue,
  readOnboarding,
  type OnboardingState,
  type OnboardingStep,
} from '@liveworkspace/platform-kit/onboarding';
import type { OnboardingTelemetryStep } from '@liveworkspace/telemetry';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { accountApi } from './account-api';
import { sameOriginPath } from '@liveworkspace/auth-client/return-path';

/** How long the detour after a sign-up waits for the read before going on without it. */
export const ONBOARDING_READ_TIMEOUT_MS = 1500;

/** The page, and where the flow ends when it was given nowhere to go. */
export const WELCOME_PATH = '/welcome';
export const WELCOME_FALLBACK = '/explorer';

/** What the shared scope says, or why it could not be read. `all` rides along for the telemetry choice. */
export type OnboardingRead =
  { ok: true; state: OnboardingState | null; all: Record<string, unknown> } | { ok: false };

/** The `all` scope's `onboarding`, within `timeoutMs` (none for the page itself, which shows its own loading). */
export async function readOnboardingSetting(timeoutMs?: number): Promise<OnboardingRead> {
  const read = accountApi<{ all?: Record<string, unknown> }>('/settings').then(
    (result): OnboardingRead => {
      if (!result.ok) return { ok: false };
      const all = result.data.all ?? {};
      return { ok: true, state: readOnboarding(all[ONBOARDING_KEY]), all };
    },
  );
  if (timeoutMs === undefined) return read;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<OnboardingRead>((resolve) => {
    timer = setTimeout(() => resolve({ ok: false }), timeoutMs);
  });
  try {
    return await Promise.race([read, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** Progress written as the person moves. Fire and forget: a failed write never stops the flow. */
export function writeOnboarding(state: OnboardingState): Promise<boolean> {
  return accountApi('/settings', 'PATCH', { all: { [ONBOARDING_KEY]: onboardingValue(state) } })
    .then((result) => result.ok)
    .catch(() => false);
}

/** Where a sign-up on liveworkspace.app's own pages ends: the welcome when the setup is due, else `dest`. A failed or
 *  slow read is `dest`: the setup never stands between a person and their work. */
export async function onboardingDetour(
  dest: string,
  read: (timeoutMs: number) => Promise<OnboardingRead> = readOnboardingSetting,
): Promise<string> {
  const answer = await read(ONBOARDING_READ_TIMEOUT_MS).catch((): OnboardingRead => ({
    ok: false,
  }));
  if (!answer.ok || answer.state?.status !== 'due') return dest;
  return welcomeHref(dest);
}

/** The welcome, carrying where to go after it. */
export function welcomeHref(next: string | null, again = false): string {
  const params = new URLSearchParams();
  if (next && next !== WELCOME_FALLBACK) params.set('next', next);
  if (again) params.set('again', '1');
  const query = params.toString();
  return query ? `${WELCOME_PATH}?${query}` : WELCOME_PATH;
}

/** Where the welcome goes after: `next` when it is a path on this site, or a full address `absolute` passes (one of
 *  the products' own origins: an app the person signed up through), else the Explorer. */
export function welcomeNext(
  search: string,
  absolute: (href: string) => string | null = () => null,
): string {
  const raw = new URLSearchParams(search).get('next');
  const next = sameOriginPath(raw);
  if (next !== null) return next.startsWith(WELCOME_PATH) ? WELCOME_FALLBACK : next;
  return (raw && absolute(raw)) || WELCOME_FALLBACK;
}

/** Help and Settings open the flow again at its start, whatever its state (`?again`). */
export function welcomeAgain(search: string): boolean {
  return new URLSearchParams(search).has('again');
}

/** The steps this build's flow walks, in order: every one, less Pro while Pro is off in the build (onboarding.md
 *  "The flow"). Its order, its "n of 7" and Home's card all count these. */
export function flowSteps(): readonly OnboardingStep[] {
  return proOn() ? ONBOARDING_STEPS : ONBOARDING_STEPS.filter((s) => s !== 'pro');
}

/** Each step's name in the step bar, the resume line and Home's card. */
export const STEP_LABELS: Record<OnboardingStep, string> = {
  you: 'You',
  connect: 'Connect',
  ai: 'Your AI',
  tools: 'Assistant and CLI',
  team: 'Team',
  pro: 'Pro',
  start: 'Start',
};

/** The heading each step's resume line names ("Picking up at Choose your AI"). */
export const STEP_TITLES: Record<OnboardingStep, string> = {
  you: 'First, how people see you',
  connect: 'Connect what you already use',
  ai: 'Choose your AI',
  tools: 'Work from your assistant or your terminal',
  team: 'Bring your people',
  pro: 'Go further with Pro',
  start: 'Create your first masterpiece',
};

/** A step as its telemetry type names it. */
export const STEP_TELEMETRY: Record<OnboardingStep | 'welcome', OnboardingTelemetryStep> = {
  welcome: 'Welcome',
  you: 'You',
  connect: 'Connect',
  ai: 'Ai',
  tools: 'Tools',
  team: 'Team',
  pro: 'Pro',
  start: 'Start',
};

/** Steps named in a line: "Connect and Your AI", "You, Connect and Your AI", and "Your AI, Assistant and CLI, and
 *  Start" (a comma before the last "and" when the name before it has its own). */
export function joinWords(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? '';
  const glue = words.length > 2 && words.at(-2)!.includes(' and ') ? ', and ' : ' and ';
  return `${words.slice(0, -1).join(', ')}${glue}${words.at(-1)}`;
}
