'use client';

// The AI source marks (liveworkspace/docs/specs/003-accounts/ai-keys.md "The source line (AiSource)", "Settings"): one
// tile per kind, so built-in AI, each company's key, a key that needs attention and No AI look the same on every
// feature's source line and in Settings › AI. Decorative: the words beside a mark always name it.

import { lucideKey, lucideTriangleAlert } from '@liveworkspace/icons/lucide';
import { SparkleIcon, lucideGlyph } from '@liveworkspace/ui';
import type { AiProviderId } from '../account-panels/ai/ai-keys';

const KeyGlyph = /* @__PURE__ */ lucideGlyph(lucideKey, 15);
const AlertGlyph = /* @__PURE__ */ lucideGlyph(lucideTriangleAlert, 15);

// No AI: the welcome's Your AI mark, the sparkle's four points struck through a circle.
function OffGlyph({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v2M12 14.5v2M7.5 12h2M14.5 12h2M5.6 5.6l12.8 12.8" />
    </svg>
  );
}

/** Each company's tile in its own tone, so a glance tells built-in AI, Anthropic and OpenAI apart without a logo. */
export const PROVIDER_TILES: Readonly<Record<AiProviderId, string>> = {
  anthropic:
    'bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/15 dark:text-orange-200 dark:ring-orange-400/30',
  openai:
    'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-400/30',
};

const TONES = {
  'built-in': `bg-gradient-to-br from-brand-500 to-brand-700 text-white ring-brand-600/40 shadow-sm shadow-brand-500/20 dark:from-brand-400 dark:to-brand-600 dark:ring-brand-300/30`,
  failed:
    'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-400/30',
  off: 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
} as const;

const SIZES = {
  sm: 'size-8 rounded-lg',
  md: 'size-9 rounded-[10px]',
  lg: 'size-10 rounded-xl',
} as const;
const GLYPH = { sm: 15, md: 16, lg: 18 } as const;

const TILE =
  'flex shrink-0 items-center justify-center ring-1 ring-inset motion-safe:transition-colors';

// The tile centres a glyph's ink, not its box (docs/specs/004-interface-design/optical-alignment.md): Glyph sets the
// blank margin its drawing leaves as --glyph-ink-t / --glyph-ink-b, and the sparkle's small star leaves more above
// than below, so the box alone sits its ink 0.6px low.
export const INK_CENTRED = {
  translate: '0 calc((var(--glyph-ink-b, 0px) - var(--glyph-ink-t, 0px)) / 2)',
} as const;

export type AiMarkKind =
  | { kind: 'built-in' }
  | { kind: 'key'; provider: AiProviderId }
  | { kind: 'failed' }
  | { kind: 'off' };

/** One source's tile. */
export function AiMark({ mark, size = 'sm' }: { mark: AiMarkKind; size?: keyof typeof SIZES }) {
  const tone = mark.kind === 'key' ? PROVIDER_TILES[mark.provider] : TONES[mark.kind];
  const glyph = GLYPH[size];
  return (
    <span aria-hidden data-ai-mark={mark.kind} className={`${TILE} ${SIZES[size]} ${tone}`}>
      {mark.kind === 'built-in' ? (
        <SparkleIcon size={glyph} style={INK_CENTRED} />
      ) : mark.kind === 'failed' ? (
        <AlertGlyph size={glyph} style={INK_CENTRED} />
      ) : mark.kind === 'off' ? (
        <OffGlyph size={glyph} />
      ) : (
        <KeyGlyph size={glyph} style={INK_CENTRED} />
      )}
    </span>
  );
}
