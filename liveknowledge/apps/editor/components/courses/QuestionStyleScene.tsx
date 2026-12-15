// A question style's small picture for its Add a Question tile (docs/specs/030-knowledgebase/courses.md "Writing
// questions"), in its group's tone. Decoration only.
import type { ReactNode } from 'react';
import { QUESTION_GROUPS, type QuestionStyle } from '@liveknowledge/api-schema';
import {
  PANEL,
  TONES,
  TileStage,
  type SceneTone,
  type ToneClasses,
} from '@liveworkspace/ui/tile-picker/tile-scene';

/** Each group's tone, as its tiles wear it. */
const GROUP_TONES: Record<(typeof QUESTION_GROUPS)[number]['id'], SceneTone> = {
  pick: 'violet',
  arrange: 'orange',
  type: 'blue',
  page: 'emerald',
  person: 'red',
};

export const toneOf = (style: QuestionStyle): ToneClasses =>
  TONES[GROUP_TONES[QUESTION_GROUPS.find((g) => g.styles.includes(style))!.id]];

const Bar = ({ w, strong = false }: { w: string; strong?: boolean }) => (
  <span
    className={`block h-[3px] rounded-full ${w} ${strong ? 'bg-slate-500 dark:bg-slate-400' : 'bg-slate-300 dark:bg-slate-600'}`}
  />
);

/** The small card each scene draws on: the question's prompt line, then its answer. */
function Card({ children, className = 'w-[74%]' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`relative flex flex-col gap-[5px] px-2 pb-2 pt-[7px] ${PANEL} ${className}`}>
      <Bar w="w-[52%]" strong />
      {children}
    </span>
  );
}

function Option({ on, tone }: { on: boolean; tone: ToneClasses }) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className={`h-[7px] w-[7px] shrink-0 rounded-full border ${on ? `${tone.dot} border-transparent` : 'border-slate-300 dark:border-slate-600'}`}
      />
      <Bar w={on ? 'w-[60%]' : 'w-[48%]'} strong={on} />
    </span>
  );
}

/** A picture of the style, in its group's tone. Decoration only. */
export function StyleScene({ style }: { style: QuestionStyle }) {
  const tone = toneOf(style);
  const body = (() => {
    switch (style) {
      case 'multiple_choice':
        return (
          <Card>
            <Option on={false} tone={tone} />
            <Option on tone={tone} />
            <Option on={false} tone={tone} />
          </Card>
        );
      case 'true_false':
        return (
          <Card>
            <span className="flex gap-1.5">
              <span className={`h-[11px] flex-1 rounded-[4px] ${tone.solid}`} />
              <span className="h-[11px] flex-1 rounded-[4px] border border-slate-300 dark:border-slate-600" />
            </span>
          </Card>
        );
      case 'scenario':
        return (
          <span className="flex w-[74%] flex-col gap-1">
            <span className={`w-[70%] rounded-[6px_6px_6px_2px] px-1.5 py-1 ${tone.soft}`}>
              <Bar w="w-full" />
            </span>
            <span
              className={`self-end w-[52%] rounded-[6px_6px_2px_6px] px-1.5 py-1 ${tone.solid}`}
            >
              <span className="block h-[3px] w-full rounded-full bg-white/80" />
            </span>
          </span>
        );
      case 'put_in_order':
        return (
          <Card>
            {['w-[78%]', 'w-[62%]', 'w-[48%]'].map((w, i) => (
              <span key={w} className="flex items-center gap-1.5">
                <span className={`text-[7px] font-bold leading-none ${tone.label}`}>{i + 1}</span>
                <Bar w={w} strong={i === 0} />
              </span>
            ))}
          </Card>
        );
      case 'match_pairs':
        return (
          <svg width="96" height="44" viewBox="0 0 96 44" aria-hidden>
            <rect
              x="2"
              y="4"
              width="26"
              height="12"
              rx="4"
              className={`${tone.line} fill-white dark:fill-slate-900`}
              strokeWidth="1.4"
            />
            <rect
              x="2"
              y="28"
              width="26"
              height="12"
              rx="4"
              className={`${tone.line} fill-white dark:fill-slate-900`}
              strokeWidth="1.4"
            />
            <rect
              x="68"
              y="4"
              width="26"
              height="12"
              rx="4"
              className={`${tone.line} fill-white dark:fill-slate-900`}
              strokeWidth="1.4"
            />
            <rect
              x="68"
              y="28"
              width="26"
              height="12"
              rx="4"
              className={`${tone.line} fill-white dark:fill-slate-900`}
              strokeWidth="1.4"
            />
            <path
              d="M28 10 C48 10 48 34 68 34 M28 34 C48 34 48 10 68 10"
              className={tone.line}
              strokeWidth="1.6"
              fill="none"
            />
          </svg>
        );
      case 'fill_the_gap':
        return (
          <Card>
            <span className="flex items-end gap-1">
              <Bar w="w-[26%]" />
              <span className={`h-[9px] w-[26%] border-b-2 ${tone.border}`} />
              <Bar w="w-[30%]" />
            </span>
          </Card>
        );
      case 'short_answer':
        return (
          <Card>
            <span className={`flex flex-col gap-[3px] rounded-[4px] border p-1 ${tone.border}`}>
              <Bar w="w-[80%]" />
              <Bar w="w-[50%]" />
            </span>
          </Card>
        );
      case 'spot_it':
        return (
          <Card>
            <Bar w="w-[86%]" />
            <span className={`rounded-[2px] px-0.5 py-[2px] ${tone.soft}`}>
              <Bar w="w-[90%]" strong />
            </span>
            <Bar w="w-[64%]" />
          </Card>
        );
      case 'confirm_read':
        return (
          <span className="flex items-center gap-2">
            <span
              className={`flex h-[18px] w-[18px] items-center justify-center rounded-[5px] ${tone.solid}`}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                <path
                  d="M2 5.2l2 2 4-4.4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <Bar w="w-14" strong />
          </span>
        );
      case 'sign_off':
        return (
          <span className="flex items-center gap-2">
            <span className={`h-[20px] w-[20px] rounded-full ${tone.solid}`} />
            <svg width="54" height="20" viewBox="0 0 54 20" aria-hidden>
              <path
                d="M2 14 C10 2 14 18 22 8 S36 16 52 6"
                fill="none"
                className={tone.line}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </span>
        );
    }
  })();
  return <TileStage tone={tone}>{body}</TileStage>;
}
