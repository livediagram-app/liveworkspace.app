import type { ReactNode } from 'react';

// The connected kinds band's art (components/landing/ConnectedKinds.tsx): each kind of work as the section it
// becomes on a published page, drawn small in SVG. The page is white in light and slate in dark (classes, so it
// follows the page's appearance); the kind's app lends its hue, the one colour in each. Decoration: the tile's
// words carry the meaning, so every picture is hidden from assistive tech.

const PAGE = 'fill-white dark:fill-slate-800';
const EDGE = 'stroke-slate-200 dark:stroke-slate-700';
const LINE = 'fill-slate-200 dark:fill-slate-600';
const SOFT = 'fill-slate-100 dark:fill-slate-700/60';
const INK = 'fill-slate-700 dark:fill-slate-200';
const WIRE = 'stroke-slate-300 dark:stroke-slate-500';

function Page({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 240 140" aria-hidden className="block h-auto w-full" focusable="false">
      <rect x={12} y={10} width={216} height={130} rx={8} className={`${PAGE} ${EDGE}`} />
      {/* The page's header: the site's name and its menu. */}
      <rect x={24} y={21} width={34} height={5} rx={2.5} className={INK} />
      <rect x={168} y={22} width={14} height={3} rx={1.5} className={LINE} />
      <rect x={188} y={22} width={14} height={3} rx={1.5} className={LINE} />
      <rect x={208} y={22} width={8} height={3} rx={1.5} className={LINE} />
      {children}
    </svg>
  );
}

/** A blog: a featured post beside two more, from livedocuments articles. */
export function ArticlesKindArt({ hue }: { hue: string }) {
  return (
    <Page>
      <rect x={24} y={38} width={96} height={56} rx={5} fill={hue} fillOpacity={0.22} />
      <circle cx={52} cy={62} r={11} fill={hue} fillOpacity={0.55} />
      <rect x={24} y={101} width={80} height={5} rx={2.5} className={INK} />
      <rect x={24} y={111} width={92} height={3} rx={1.5} className={LINE} />
      <rect x={24} y={118} width={70} height={3} rx={1.5} className={LINE} />
      {[38, 90].map((y) => (
        <g key={y}>
          <rect x={132} y={y} width={30} height={26} rx={4} fill={hue} fillOpacity={0.16} />
          <rect x={168} y={y + 3} width={48} height={4} rx={2} className={INK} />
          <rect x={168} y={y + 12} width={44} height={3} rx={1.5} className={LINE} />
          <rect x={168} y={y + 19} width={32} height={3} rx={1.5} className={LINE} />
        </g>
      ))}
    </Page>
  );
}

/** Docs: the knowledgebase's page tree down the side, a search box, the open page. */
export function DocsKindArt({ hue }: { hue: string }) {
  return (
    <Page>
      <rect x={24} y={38} width={56} height={10} rx={5} className={SOFT} />
      {[56, 66, 76, 86, 96].map((y, i) => (
        <rect
          key={y}
          x={i === 2 ? 32 : 24}
          y={y}
          width={i === 2 ? 40 : 48}
          height={4}
          rx={2}
          {...(i === 2 ? { fill: hue } : { className: LINE })}
        />
      ))}
      <line x1={90} y1={38} x2={90} y2={128} strokeWidth={1} className={EDGE} />
      <rect x={102} y={40} width={72} height={6} rx={3} className={INK} />
      {[54, 61, 68, 75].map((y, i) => (
        <rect
          key={y}
          x={102}
          y={y}
          width={i === 3 ? 70 : 110}
          height={3}
          rx={1.5}
          className={LINE}
        />
      ))}
      <rect x={102} y={86} width={112} height={22} rx={4} fill={hue} fillOpacity={0.14} />
      <rect x={110} y={93} width={50} height={3} rx={1.5} fill={hue} />
      <rect x={110} y={99} width={80} height={3} rx={1.5} fill={hue} fillOpacity={0.5} />
      <rect x={176} y={116} width={38} height={8} rx={4} className={SOFT} />
    </Page>
  );
}

/** A form: three fields and its button, the answers bound for liveplanner. */
export function FormsKindArt({ hue }: { hue: string }) {
  return (
    <Page>
      <rect x={66} y={38} width={74} height={6} rx={3} className={INK} />
      {[52, 74].map((y) => (
        <g key={y}>
          <rect x={66} y={y} width={30} height={3} rx={1.5} className={LINE} />
          <rect x={66} y={y + 6} width={108} height={11} rx={3} className={`${PAGE} ${WIRE}`} />
        </g>
      ))}
      <rect x={66} y={96} width={30} height={3} rx={1.5} className={LINE} />
      <rect x={66} y={102} width={108} height={14} rx={3} className={`${PAGE} ${WIRE}`} />
      <rect x={66} y={121} width={44} height={11} rx={5.5} fill={hue} />
      <rect x={74} y={125} width={28} height={3} rx={1.5} className="fill-white" />
    </Page>
  );
}

/** A design's pages in a gallery, three across. */
export function DesignsKindArt({ hue }: { hue: string }) {
  return (
    <Page>
      <rect x={24} y={38} width={90} height={5} rx={2.5} className={INK} />
      {[24, 92, 160].map((x, i) => (
        <g key={x}>
          <rect x={x} y={52} width={56} height={70} rx={5} className={SOFT} />
          <rect
            x={x + 6}
            y={58}
            width={44}
            height={30}
            rx={3}
            fill={hue}
            fillOpacity={0.18 + i * 0.12}
          />
          <circle cx={x + 18} cy={73} r={6} fill={hue} fillOpacity={0.6} />
          <rect x={x + 6} y={94} width={34} height={4} rx={2} className={INK} />
          <rect x={x + 6} y={103} width={44} height={3} rx={1.5} className={LINE} />
          <rect x={x + 6} y={110} width={30} height={3} rx={1.5} className={LINE} />
        </g>
      ))}
    </Page>
  );
}

/** A diagram, framed: four boxes and their arrows. */
export function DiagramsKindArt({ hue }: { hue: string }) {
  const box = (x: number, y: number, on = false) => (
    <rect
      x={x}
      y={y}
      width={44}
      height={22}
      rx={4}
      strokeWidth={1.5}
      stroke={hue}
      fill={hue}
      fillOpacity={on ? 0.3 : 0.08}
    />
  );
  return (
    <Page>
      <rect x={24} y={36} width={192} height={94} rx={5} className={SOFT} />
      {box(36, 50, true)}
      {box(108, 50)}
      {box(108, 96)}
      {box(170, 73)}
      <g
        fill="none"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={WIRE}
      >
        <path d="M80 61 H104 M100 57 L104 61 L100 65" />
        <path d="M58 72 V107 H104 M100 103 L104 107 L100 111" />
        <path d="M152 61 H162 Q166 61 166 66 V76 M162 73 L166 77 L170 73" />
        <path d="M152 107 H162 Q166 107 166 102 V97" />
      </g>
    </Page>
  );
}

/** A plan's cards as a board: three columns of cards. */
export function CardsKindArt({ hue }: { hue: string }) {
  return (
    <Page>
      {[24, 89, 154].map((x, col) => (
        <g key={x}>
          <rect x={x} y={38} width={62} height={92} rx={5} className={SOFT} />
          <rect x={x + 6} y={44} width={26} height={4} rx={2} className={INK} />
          {Array.from({ length: 3 - col }, (_, i) => (
            <g key={i}>
              <rect x={x + 5} y={54 + i * 25} width={52} height={21} rx={3} className={PAGE} />
              <rect
                x={x + 10}
                y={59 + i * 25}
                width={18}
                height={4}
                rx={2}
                fill={hue}
                fillOpacity={0.7}
              />
              <rect x={x + 10} y={67 + i * 25} width={38} height={3} rx={1.5} className={LINE} />
            </g>
          ))}
        </g>
      ))}
    </Page>
  );
}

/** A slide deck as a slideshow: the slide, then its filmstrip. */
export function DeckKindArt({ hue }: { hue: string }) {
  return (
    <Page>
      <rect x={44} y={36} width={152} height={66} rx={5} fill={hue} fillOpacity={0.18} />
      <rect x={58} y={52} width={74} height={8} rx={4} fill={hue} />
      <rect x={58} y={66} width={92} height={4} rx={2} fill={hue} fillOpacity={0.55} />
      <rect x={58} y={74} width={64} height={4} rx={2} fill={hue} fillOpacity={0.55} />
      <circle cx={170} cy={78} r={12} fill={hue} fillOpacity={0.45} />
      {[44, 84, 124, 164].map((x, i) => (
        <rect
          key={x}
          x={x}
          y={110}
          width={32}
          height={19}
          rx={3}
          fill={hue}
          fillOpacity={i === 0 ? 0.5 : 0.14}
          stroke={i === 0 ? hue : 'none'}
          strokeWidth={1.5}
        />
      ))}
    </Page>
  );
}

/** An infographic: a headline number, a bar chart and a ring. */
export function InfographicKindArt({ hue }: { hue: string }) {
  const bars = [30, 46, 38, 62, 54];
  return (
    <Page>
      <rect x={24} y={40} width={40} height={14} rx={3} fill={hue} />
      <rect x={24} y={60} width={56} height={3} rx={1.5} className={LINE} />
      <rect x={24} y={67} width={44} height={3} rx={1.5} className={LINE} />
      {bars.map((h, i) => (
        <rect
          key={i}
          x={96 + i * 15}
          y={126 - h}
          width={10}
          height={h}
          rx={2}
          fill={hue}
          fillOpacity={0.3 + i * 0.14}
        />
      ))}
      <line x1={92} y1={127} x2={170} y2={127} strokeWidth={1} className={WIRE} />
      <circle cx={196} cy={92} r={16} fill="none" strokeWidth={7} className={WIRE} />
      <circle
        cx={196}
        cy={92}
        r={16}
        fill="none"
        stroke={hue}
        strokeWidth={7}
        strokeDasharray="70 101"
        transform="rotate(-90 196 92)"
      />
      <rect x={24} y={84} width={52} height={40} rx={4} className={SOFT} />
      <rect x={30} y={92} width={30} height={4} rx={2} className={INK} />
      <rect x={30} y={102} width={40} height={3} rx={1.5} className={LINE} />
      <rect x={30} y={109} width={34} height={3} rx={1.5} className={LINE} />
    </Page>
  );
}
