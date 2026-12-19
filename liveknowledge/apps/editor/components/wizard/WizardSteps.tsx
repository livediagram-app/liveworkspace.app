// A dialog wizard's steps, numbered, the current one marked (Describe to Set Up, New Course): one look for every
// wizard in liveknowledge.
export function WizardSteps({ steps, at }: { steps: readonly string[]; at: number }) {
  return (
    <ol aria-label="Steps" className="flex items-center gap-2 text-xs" data-wizard-steps="">
      {steps.map((name, index) => (
        <li
          key={name}
          aria-current={index === at ? 'step' : undefined}
          className={`flex items-center gap-1.5 ${
            index === at
              ? 'font-semibold text-slate-900 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <span
            aria-hidden
            className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] tabular-nums ${
              index === at
                ? 'bg-brand-700 text-white dark:bg-brand-600'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <span className="text-optical-centre">{index + 1}</span>
          </span>
          {name}
          {index < steps.length - 1 ? (
            <span aria-hidden className="ml-1 h-px w-5 bg-slate-200 dark:bg-slate-700" />
          ) : null}
        </li>
      ))}
    </ol>
  );
}
