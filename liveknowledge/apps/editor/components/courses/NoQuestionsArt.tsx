// The two pictures over No Questions Yet's choices (NoQuestionsYet.tsx): a question card with a pen writing its
// answers, and a page whose lines turn into question cards under the AI's sparkle. Decoration only.
import { PANEL, TONES, TileStage } from '@liveworkspace/ui/tile-picker/tile-scene';

const Bar = ({ w, strong = false }: { w: string; strong?: boolean }) => (
  <span
    className={`block h-[3px] rounded-full ${w} ${strong ? 'bg-slate-500 dark:bg-slate-400' : 'bg-slate-300 dark:bg-slate-600'}`}
  />
);

export function WriteScene() {
  const tone = TONES.violet;
  return (
    <TileStage tone={tone}>
      <span className={`relative flex w-[46%] flex-col gap-[5px] px-2.5 pb-2.5 pt-2 ${PANEL}`}>
        <Bar w="w-[60%]" strong />
        {[true, false, false].map((on, i) => (
          <span key={i} className="flex items-center gap-1.5">
            <span
              className={`h-[7px] w-[7px] shrink-0 rounded-full border ${on ? `${tone.dot} border-transparent` : 'border-slate-300 dark:border-slate-600'}`}
            />
            <Bar w={['w-[64%]', 'w-[50%]', 'w-[56%]'][i]!} strong={on} />
          </span>
        ))}
        <svg
          aria-hidden
          width="26"
          height="26"
          viewBox="0 0 26 26"
          className="absolute -right-4 -bottom-2 transition-transform duration-300 group-hover:-translate-x-1 group-hover:-translate-y-0.5 motion-reduce:transition-none"
        >
          <path
            d="M5 21l2.5-6.5L18 4l4 4L11.5 18.5Z"
            className="fill-white stroke-slate-500 dark:fill-slate-800 dark:stroke-slate-300"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M7.5 14.5l4 4"
            className="stroke-slate-500 dark:stroke-slate-300"
            strokeWidth="1.4"
          />
        </svg>
      </span>
    </TileStage>
  );
}

export function DraftScene() {
  const tone = TONES.emerald;
  return (
    <TileStage tone={tone}>
      <span className={`flex w-[26%] flex-col gap-[4px] px-2 py-2 ${PANEL}`}>
        <Bar w="w-[70%]" strong />
        <Bar w="w-full" />
        <Bar w="w-[85%]" />
        <Bar w="w-[90%]" />
        <Bar w="w-[60%]" />
      </span>
      <svg aria-hidden width="30" height="22" viewBox="0 0 30 22" className="shrink-0">
        <path
          d="M2 11h20m-5-5 5 5-5 5"
          fill="none"
          className={tone.line}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M25 2.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1Z"
          className={`${tone.line} fill-current ${tone.label} origin-center transition-transform duration-500 group-hover:rotate-90 motion-reduce:transition-none`}
          style={{ transformBox: 'fill-box' }}
        />
      </svg>
      <span className="flex w-[30%] flex-col gap-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className={`flex flex-col gap-[3px] px-1.5 py-1 ${PANEL}`}>
            <Bar w={['w-[80%]', 'w-[65%]', 'w-[72%]'][i]!} strong />
            <Bar w="w-[45%]" />
          </span>
        ))}
      </span>
    </TileStage>
  );
}
