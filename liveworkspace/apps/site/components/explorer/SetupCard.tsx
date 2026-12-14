'use client';

// Finish setting up, on Home (liveworkspace/docs/specs/003-accounts/onboarding.md "Finish setting up, on Home";
// one-explorer.md "Home's first run"): while the first-run setup is due or left for later, one card above everything
// else with how many steps are left, Continue setup (to liveworkspace.app's /welcome) and Dismiss (which marks it done).
import { useState } from 'react';
import { BrandMark } from '@liveworkspace/brand';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { stepsLeft, type OnboardingState } from '@liveworkspace/platform-kit/onboarding';
import { flowSteps, joinWords, STEP_LABELS } from '@/lib/onboarding';

/** "4 steps left: Connect, Your AI, Team and Start." */
export function stepsLeftLine(state: OnboardingState): string {
  const shown = flowSteps();
  const left = stepsLeft(state)
    .filter((s) => shown.includes(s))
    .map((s) => STEP_LABELS[s]);
  if (left.length === 0) return 'Nothing left but a look around.';
  return `${left.length} ${left.length === 1 ? 'step' : 'steps'} left: ${joinWords(left)}.`;
}

export function SetupCard({
  state,
  href,
  onDismiss,
}: {
  state: OnboardingState;
  href: string;
  onDismiss: () => void;
}) {
  const [gone, setGone] = useState(false);
  if (gone) return null;
  return (
    <section
      aria-labelledby="setup-card-title"
      data-home-setup=""
      className="mb-5 flex flex-col gap-4 rounded-[20px] border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.05)] sm:flex-row sm:items-center sm:p-5 dark:border-slate-700 dark:bg-slate-900"
    >
      <span className="flex min-w-0 flex-1 items-center gap-3.5">
        <BrandMark
          app="livediagram"
          accentColor={PLATFORM_SITE.accent}
          variant="compact"
          className="size-10 shrink-0"
        />
        <span className="flex min-w-0 flex-col gap-0.5">
          <h2
            id="setup-card-title"
            className="text-[15px] font-semibold text-slate-900 dark:text-slate-50"
          >
            Finish setting up
          </h2>
          <span className="text-sm text-slate-600 dark:text-slate-400">{stepsLeftLine(state)}</span>
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setGone(true);
            onDismiss();
          }}
          className="relative inline-flex h-11 items-center rounded-full px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 sm:h-9 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <span className="text-optical-centre">Dismiss</span>
        </button>
        <a
          href={href}
          className="forced-edge relative inline-flex h-11 items-center rounded-full bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700 sm:h-9 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
        >
          <span className="text-optical-centre">Continue setup</span>
        </a>
      </span>
    </section>
  );
}
