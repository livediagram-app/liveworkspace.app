'use client';

// The workbench page's status screens (each product's docs/specs/013-workspace/blueprints/workbench-embeds.md
// "Presentation and UX", WB33, WB65): bare like an embed's (no header, no Explorer), the copy in a `role="status"`
// region, `refused` and `unbound` headed by an `h1`. A workspace frame speaks of the workspace, an item's frame of the
// item, in the product's own words.
import type { ComponentType, ReactNode } from 'react';

export type WorkbenchStatusCopy = {
  opening: string;
  refusedHeading: string;
  refusedBody: string;
};

/** The workspace scope's words, the same in every product. */
export const WORKSPACE_STATUS_COPY: WorkbenchStatusCopy = {
  opening: 'Opening your workspace…',
  refusedHeading: 'Open your workspace from your workbench',
  refusedBody: 'This link works once, for a minute. Open it again from your workbench.',
};

type StatusPhase =
  | { phase: 'reading' | 'redeeming' | 'binding' | 'refused' | 'failed' }
  | {
      phase: 'unbound';
      origin: string;
    };

function StatusShell({ children }: { children: ReactNode }) {
  return (
    <main className="relative flex h-dvh items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
      <div role="status" className="max-w-md text-center">
        {children}
      </div>
    </main>
  );
}

export function createWorkbenchStatus<Scope extends string>({
  copy: copyOf,
  itemScope,
  LoadErrorCard,
}: {
  copy: Record<Scope, WorkbenchStatusCopy>;
  itemScope: Scope;
  LoadErrorCard: ComponentType<{ embed: boolean; ownerId: string | null }>;
}) {
  return function WorkbenchStatus({
    phase,
    scope = itemScope,
  }: {
    phase: StatusPhase;
    scope?: Scope;
  }) {
    const copy = copyOf[scope];
    switch (phase.phase) {
      case 'refused':
        return (
          <StatusShell>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              {copy.refusedHeading}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {copy.refusedBody}
            </p>
          </StatusShell>
        );
      case 'unbound':
        return (
          <StatusShell>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              This view opens only inside <code className="font-mono">{phase.origin}</code>.
            </h1>
          </StatusShell>
        );
      case 'failed':
        return (
          <main className="relative h-dvh bg-slate-50 dark:bg-slate-950">
            <LoadErrorCard embed ownerId={null} />
          </main>
        );
      default:
        return (
          <StatusShell>
            <p className="text-sm text-slate-600 dark:text-slate-400">{copy.opening}</p>
          </StatusShell>
        );
    }
  };
}
