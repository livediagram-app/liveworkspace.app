import { Stage } from '@liveworkspace/help-site/art/parts';
import { Btn, Card, Lines, Mark, Pill, T } from '../illustrations/kit';

const STAR =
  'M0 -7 L2.1 -2.3 L7 -1.9 L3.3 1.4 L4.4 6.3 L0 3.7 L-4.4 6.3 L-3.3 1.4 L-7 -1.9 L-2.1 -2.3 Z';

// Reviews: the evidence of a period, pinned, beside the review it backs.
export function ReviewsArt() {
  return (
    <Stage>
      <Card x={16} y={20} w={126} h={180} r={12} lift>
        <T x={30} y={40} size={10.5} bold>
          Evidence
        </T>
        {(['performance', 'comment', 'catchup', 'meeting'] as const).map((kind, i) => (
          <g key={kind}>
            <Mark cx={40} cy={66 + i * 34} kind={kind} r={10} />
            <Lines x={57} y={61 + i * 34} widths={[50, 36]} />
            <path
              d={STAR}
              transform={`translate(126 ${66 + i * 34})`}
              className={i < 2 ? 'fill-brand-700 stroke-brand-700' : 'fill-none stroke-slate-500'}
              strokeWidth={1}
            />
          </g>
        ))}
      </Card>
      <Card x={154} y={20} w={230} h={180} r={12} lift>
        <T x={170} y={42} size={12} bold>
          Half-Year Review
        </T>
        <Pill x={326} y={42} label="Draft" size={8} />
        {[1, 2, 3, 4, 5].map((n, i) => (
          <g key={n}>
            <rect
              x={170 + i * 41}
              y={58}
              width={36}
              height={30}
              rx={7}
              className={
                n === 4 ? 'fill-brand-100 stroke-brand-700' : 'fill-white stroke-slate-200'
              }
              strokeWidth={n === 4 ? 1.4 : 0.8}
            />
            <T x={188 + i * 41} y={73.5} size={12} bold anchor="middle">
              {n}
            </T>
          </g>
        ))}
        <T x={170} y={104} size={8.6} bold>
          Strengths
        </T>
        <Lines x={170} y={113} widths={[196, 150]} />
        <T x={170} y={140} size={8.6} bold>
          Goals for Next Period
        </T>
        <Lines x={170} y={149} widths={[180]} />
        <Btn x={274} y={166} w={98} h={24} label="Complete Review" gold size={9} />
      </Card>
    </Stage>
  );
}
