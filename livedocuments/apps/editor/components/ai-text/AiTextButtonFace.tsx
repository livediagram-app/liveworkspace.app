'use client';

// The AI button's face (docs/specs/007-editor/ai-text-actions.md "Where it shows", "Who may use it"): the sparkle and
// "AI", and for a guest a small Sign In badge beside them. Each bar's own button frames it, so it wears that bar's
// rest, hover, pressed and focus looks.
import { SparkleIcon } from '@liveworkspace/ui';
import { useEditorAiScope } from '@liveworkspace/workbench/components/ai/ai-source-scope';
import { AI_TEXT_WORDS } from './ai-text-words';

export function AiTextButtonFace() {
  const { signedIn } = useEditorAiScope();
  return (
    <span className="flex items-center gap-1">
      <SparkleIcon size={14} aria-hidden />
      <span className="text-xs font-semibold">{AI_TEXT_WORDS.button}</span>
      {signedIn ? null : (
        <span
          data-ai-text-sign-in=""
          className="whitespace-nowrap rounded-full bg-brand-50 px-1.5 py-px text-[10px] font-semibold leading-4 text-brand-700 dark:bg-brand-500/20 dark:text-brand-100"
        >
          <span className="text-optical-line">{AI_TEXT_WORDS.signInBadge}</span>
        </span>
      )}
    </span>
  );
}
