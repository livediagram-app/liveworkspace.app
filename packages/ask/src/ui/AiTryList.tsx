'use client';

// An app's AI panel before its first turn, and for someone not signed in (liveplanner's Plan AI, livedesign's Model
// AI): the empty state "Ask or Tell AI" with what it does, the suggestions under **Try**, each a row that sends itself;
// and, signed out, the shared Sign In screen. `marker` names the `data-*` hooks (`data-plan-ai-suggestion`,
// `data-plan-ai-sign-in`).
import { CompactEmptyState, SparkleIcon } from '@liveworkspace/ui';
import type { AppName } from '@liveworkspace/sites';
import { GateScreen } from '@liveworkspace/workbench/components/gate/GateScreen';
import { aiHook } from './AiTurn';

const SUGGESTION =
  'flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-[13.5px] font-medium text-slate-800 outline-none motion-safe:transition-colors motion-safe:duration-micro hover:border-brand-300 hover:bg-brand-50/50 focus-visible:ring-2 focus-visible:ring-brand-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-brand-500/60 dark:hover:bg-slate-800';

export function AiTryList({
  marker,
  description,
  suggestions,
  onPick,
  title = 'Ask or Tell AI',
}: {
  marker: string;
  /** The empty state's title (livediagram's Draw with AI: "Describe It, AI Draws It"). */
  title?: string;
  description: string;
  suggestions: readonly string[];
  onPick: (suggestion: string) => void;
}) {
  return (
    <div className="flex flex-col items-center gap-4 py-2">
      <CompactEmptyState icon={<SparkleIcon size={18} />} title={title} description={description} />
      <div className="flex w-full flex-col gap-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
          Try
        </p>
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            {...aiHook(marker, 'suggestion')}
            onClick={() => onPick(s)}
            className={SUGGESTION}
          >
            <span className="min-w-0 flex-1">{s}</span>
            <SparkleIcon aria-hidden size={14} className="shrink-0 text-slate-500" />
          </button>
        ))}
      </div>
    </div>
  );
}

// Signed out: the shared Sign In screen (liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md), drawn
// stacked as the tool's own body, naming the tool as what asked. Tools' band has the way back.
export function AiSignedOut({ marker, app, tool }: { marker: string; app: AppName; tool: string }) {
  return (
    <GateScreen
      kind="sign_in"
      app={app}
      tool={tool}
      layout="stacked"
      marker={`data-${marker}-sign-in`}
    />
  );
}
