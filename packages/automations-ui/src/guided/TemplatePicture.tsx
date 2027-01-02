'use client';

// A template's picture in the suggesting gallery (liveworkspace/docs/specs/018-automations/automations.md "A gallery
// that suggests"): what its rule does, as icons in a row with a word or two under each, joined by a dotted line, the
// trigger's filled, on its group's tint. Read from the rule itself, so it says what the rule does. The words under the
// icons are the card's own, said again to a screen reader as one line.

import { TONES, type SceneTone } from '@liveworkspace/ui/tile-picker/tile-scene';
import type { PictureStep } from './types';

const DOTS = {
  backgroundImage: 'radial-gradient(currentColor 1px, transparent 1.2px)',
  backgroundSize: '10px 10px',
  maskImage: 'linear-gradient(115deg, transparent 20%, #000 95%)',
  WebkitMaskImage: 'linear-gradient(115deg, transparent 20%, #000 95%)',
};

/** The picture in words: "Form Sent, then 2 Days, then Email". */
export const pictureWords = (steps: readonly PictureStep[]): string =>
  steps.map((s) => s.label).join(', then ');

export function TemplatePicture({
  steps,
  tone,
  large = false,
}: {
  steps: readonly PictureStep[];
  tone: SceneTone;
  /** As the opened template draws it. */
  large?: boolean;
}) {
  const t = TONES[tone];
  const tile = large ? 'size-12 rounded-2xl' : 'size-9 rounded-xl';
  return (
    <span
      data-template-picture=""
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border-b border-slate-100 bg-gradient-to-br dark:border-slate-800 ${t.wash} ${large ? 'h-[168px] px-4 max-sm:h-[164px] max-sm:pt-12' : 'h-[116px] px-2'}`}
    >
      <span aria-hidden className={`pointer-events-none absolute inset-0 ${t.dots}`} style={DOTS} />
      <span
        role="img"
        aria-label={pictureWords(steps)}
        className="relative flex w-full max-w-md items-start justify-center"
      >
        {steps.map((s, i) => {
          const Icon = s.glyph;
          return (
            <span
              key={i}
              data-picture-step={s.as}
              aria-hidden
              className="relative flex min-w-0 flex-1 basis-0 flex-col items-center gap-1.5"
              style={{ maxWidth: large ? '6.5rem' : '4.5rem' }}
            >
              {i > 0 ? (
                <span
                  className={`absolute right-1/2 border-t-2 border-dotted border-current opacity-50 ${t.label} ${large ? 'top-[23px] mr-[30px] w-[calc(100%-60px)]' : 'top-[17px] mr-[22px] w-[calc(100%-44px)]'}`}
                />
              ) : null}
              <span
                className={`grid shrink-0 place-items-center ${tile} ${
                  s.as === 'trigger'
                    ? t.solid
                    : `bg-white ring-1 ring-inset dark:bg-slate-900 ${t.ring} ${t.label}`
                }`}
              >
                <Icon size={large ? 22 : 17} aria-hidden />
              </span>
              <span
                className={`max-w-full text-balance break-words px-0.5 text-center font-medium text-slate-700 dark:text-slate-200 ${large ? 'text-[13px] leading-4' : 'text-[11px] leading-[13px]'}`}
              >
                {s.label}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
