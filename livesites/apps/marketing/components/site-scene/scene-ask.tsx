// Tools from the Pages sidebar's foot with Ask AI open in it, drawn as the editor draws it at 1440 wide
// (liveworkspace/docs/specs/020-ask/ask.md: the question, the answer with its numbered sources, Sources and the AI
// that answered, and the box at the foot), with Sources open beside it naming the pages it read.

import { capBandBaselineY } from '@liveworkspace/icons';
import { Glyph } from './scene-glyphs';
import {
  at,
  BRAND,
  BRAND_INK,
  BRAND_SOFT,
  FAINT,
  FIELD,
  GLYPH_BRAND,
  GLYPH_INK,
  GLYPH_MUTED,
  HAIRLINE,
  HelpClose,
  INK,
  MUTED,
  PANEL,
  STAGE_H,
  SUBTLE,
} from './scene-kit';

/** A numbered source chip, as an answer cites it. */
function Cite({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={13} height={13} rx={3.5} className={BRAND_SOFT} />
      <text
        x={6.5}
        y={capBandBaselineY(6.5, 8.5)}
        fontSize={8.5}
        fontWeight={700}
        textAnchor="middle"
        className={BRAND_INK}
      >
        {n}
      </text>
    </g>
  );
}

/** Tools' popover, where the editor opens it from the sidebar's foot at 1440. */
const TOOLS = { x: 7, y: 112, w: 365 };

/**
 * Tools with Ask AI open: the back bar to Tools with the Ask AI chip, the question in the brand's colour at the
 * right, the answer rising beside the sparkle at `start` with its numbered sources, then its Sources pill, the AI
 * that answered and Copy Answer, Send to Plan and Send to Knowledge Base, and the box at the foot. Sources opens
 * beside Tools a beat later, naming the pages the answer read.
 */
export function AskTools({
  start,
  question,
  answer,
  sources,
}: {
  start: number;
  question: string;
  /** The answer's lines, a line's source cited at its end. */
  answer: { text: string; cite?: number }[];
  sources: { title: string; route: string }[];
}) {
  const { x, y, w } = TOOLS;
  const h = STAGE_H - 46 - y;
  const L = 16;
  const R = w - 16;
  return (
    <g>
      <g transform={`translate(${x} ${y})`}>
        <rect
          width={w}
          height={h}
          rx={13}
          className={PANEL}
          strokeWidth={1}
          filter="url(#ss-pop)"
        />
        <Glyph name="arrowLeft" x={L} y={21.5} size={12} className={GLYPH_MUTED} />
        <text
          x={L + 18}
          y={capBandBaselineY(27.5, 12)}
          fontSize={12}
          fontWeight={500}
          className={SUBTLE}
        >
          Tools
        </text>
        <rect x={L + 58} y={16} width={70} height={23} rx={11.5} className={BRAND_SOFT} />
        <Glyph name="sparkles" x={L + 66} y={21.5} size={12} className={GLYPH_BRAND} />
        <text
          x={L + 82}
          y={capBandBaselineY(27.5, 11.5)}
          fontSize={11.5}
          fontWeight={650}
          className={BRAND_INK}
        >
          Ask AI
        </text>
        <HelpClose x={w - 14 - 74} y={9.5} />
        <line x1={0} x2={w} y1={55} y2={55} className={HAIRLINE} />

        {/* The question, at the right in the brand's colour. */}
        <g transform={`translate(${R - question.length * 6 - 24} 72)`}>
          <rect width={question.length * 6 + 24} height={30} rx={12} className={BRAND} />
          <text x={12} y={capBandBaselineY(15, 11.5)} fontSize={11.5} fill="#ffffff">
            {question}
          </text>
        </g>

        {/* The answer beside the sparkle, its sources numbered, then what can be done with it. */}
        <g className="ss-a ss-rise" style={at(start)}>
          <circle cx={L + 10} cy={128} r={10} className={BRAND_SOFT} />
          <Glyph name="sparkles" x={L + 4} y={122} size={12} className={GLYPH_BRAND} />
          {answer.map((line, i) => (
            <g key={line.text}>
              <text x={L + 30} y={132 + i * 17} fontSize={11.5} className={INK}>
                {line.text}
              </text>
              {line.cite ? (
                <Cite x={L + 33 + line.text.length * 5.2} y={122 + i * 17} n={line.cite} />
              ) : null}
            </g>
          ))}
          <g transform={`translate(${L + 30} ${140 + answer.length * 17})`}>
            <rect width={84} height={24} rx={12} className={FIELD} strokeWidth={1} />
            {[1, 2].map((n, i) => (
              <g key={n}>
                <circle
                  cx={13 + i * 9}
                  cy={12}
                  r={7}
                  className="fill-brand-100 stroke-white dark:fill-brand-900 dark:stroke-slate-900"
                  strokeWidth={1.5}
                />
                <text
                  x={13 + i * 9}
                  y={capBandBaselineY(12, 8)}
                  fontSize={8}
                  fontWeight={700}
                  textAnchor="middle"
                  className={BRAND_INK}
                >
                  {n}
                </text>
              </g>
            ))}
            <text
              x={36}
              y={capBandBaselineY(12, 10.5)}
              fontSize={10.5}
              fontWeight={600}
              className={INK}
            >
              2 Sources
            </text>
            <text x={96} y={capBandBaselineY(12, 10.5)} fontSize={10.5} className={MUTED}>
              Built-In AI
            </text>
            <Glyph name="copy" x={R - L - 42} y={6.5} size={11} className={GLYPH_MUTED} />
          </g>
          <g transform={`translate(${L + 30} ${174 + answer.length * 17})`}>
            {[
              ['Send to Plan', 86],
              ['Send to Knowledge Base', 150],
            ].map(([label, bw], i) => (
              <g key={label as string} transform={`translate(${i * 92} 0)`}>
                <rect
                  x={0.5}
                  y={0.5}
                  width={bw as number}
                  height={25}
                  rx={7}
                  className={FIELD}
                  strokeWidth={1}
                />
                <text
                  x={(bw as number) / 2}
                  y={capBandBaselineY(13, 10.5)}
                  fontSize={10.5}
                  fontWeight={550}
                  textAnchor="middle"
                  className={INK}
                >
                  {label}
                </text>
              </g>
            ))}
          </g>
        </g>

        {/* The box at the foot: the AI pill, the words, the microphone and Send. */}
        <g transform={`translate(${L - 4} ${h - 86})`}>
          <rect
            x={0.5}
            y={0.5}
            width={w - 2 * (L - 4) - 1}
            height={72}
            rx={12}
            className={FIELD}
            strokeWidth={1}
          />
          <text x={14} y={24} fontSize={11.5} className={MUTED}>
            Ask about this site
          </text>
          <rect x={10} y={42} width={78} height={21} rx={10.5} className={FAINT} />
          <Glyph name="sparkles" x={17} y={47} size={11} className={GLYPH_INK} />
          <text
            x={32}
            y={capBandBaselineY(52.5, 10)}
            fontSize={10}
            fontWeight={600}
            className={INK}
          >
            Built-In AI
          </text>
          <Glyph name="mic" x={w - 2 * (L - 4) - 64} y={46} size={13} className={GLYPH_INK} />
          <circle cx={w - 2 * (L - 4) - 22} cy={52.5} r={12} className={BRAND} />
          <Glyph name="send" x={w - 2 * (L - 4) - 28} y={46.5} size={12} className="text-white" />
        </g>
      </g>

      {/* Sources, opened beside Tools from the pill: each page the answer read. */}
      <g className="ss-a ss-pop" style={at(start + 0.9)}>
        <g transform={`translate(${x + w + 10} ${y + 150})`}>
          <rect
            width={232}
            height={44 + sources.length * 50}
            rx={12}
            className={PANEL}
            strokeWidth={1}
            filter="url(#ss-pop)"
          />
          <text x={14} y={capBandBaselineY(22, 12)} fontSize={12} fontWeight={650} className={INK}>
            Sources
          </text>
          <Glyph name="x" x={232 - 26} y={16} size={12} className={GLYPH_INK} />
          {sources.map((s, i) => (
            <g key={s.route} transform={`translate(10 ${40 + i * 50})`}>
              <rect width={212} height={44} rx={9} className={FAINT} />
              <Cite x={9} y={9} n={i + 1} />
              <text x={30} y={19} fontSize={11.5} fontWeight={650} className={INK}>
                {s.title}
              </text>
              <text x={30} y={34} fontSize={10.5} className={MUTED}>
                {`Page · ${s.route}`}
              </text>
              <Glyph name="page" x={190} y={15} size={12} className={GLYPH_MUTED} />
            </g>
          ))}
        </g>
      </g>
    </g>
  );
}
