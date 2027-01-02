// The pieces a kit's picture holds (liveworkspace/docs/specs/010-site/site.md "Start a Project", "The kits'
// pictures"): each part drawn as what its template opens to, from the shared work-art miniatures (@liveworkspace/ui
// work-art) and, for the few templates they have no picture of, the small ones below in their house style (white
// paper, slate ink, the `brand` ramp, no colour of their own). Keyed by `app:template`, so a part's picture follows
// its template, and an unknown template falls back to its app's usual look.

import type { ReactNode } from 'react';
import type { App, KitPart } from '@liveworkspace/index-client';
import {
  MiniAllHands,
  MiniArticle,
  MiniBlog,
  MiniBoard,
  MiniCoworking,
  MiniDashboard,
  MiniFlowchart,
  MiniInfographic,
  MiniLandingPage,
  MiniLogo,
  MiniMindMap,
  MiniPerson,
  MiniPortfolio,
  MiniPoster,
  MiniSheet,
  MiniSlide,
  MiniTeamPod,
  MiniVirtualOffice,
  MiniWebsite,
  MiniWorkshop,
  type WorkBox,
} from '@liveworkspace/ui/work-art';

type Box = WorkBox;

function Sheet({ x, y, w, h }: Box) {
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={Math.min(3, w * 0.04)}
      className="fill-white stroke-slate-200"
      strokeWidth={0.8}
    />
  );
}

function Line({ x, y, w, h, tone = 'fill-slate-200' }: Box & { tone?: string }) {
  return <rect x={x} y={y} width={w} height={h} rx={h / 2} className={tone} />;
}

/** A résumé: a side column in the brand tint with the photo and contact lines, the name and the sections beside it. */
export function MiniResume({ x, y, w, h }: Box) {
  const side = w * 0.34;
  const line = Math.max(1, h * 0.03);
  return (
    <g>
      <Sheet x={x} y={y} w={w} h={h} />
      <rect
        x={x}
        y={y}
        width={side}
        height={h}
        rx={Math.min(3, w * 0.04)}
        className="fill-brand-100"
      />
      <circle cx={x + side / 2} cy={y + h * 0.17} r={side * 0.27} className="fill-brand-400" />
      {[0.34, 0.42, 0.5, 0.62, 0.7].map((f, i) => (
        <Line
          key={f}
          x={x + side * 0.18}
          y={y + h * f}
          w={side * (i % 2 ? 0.5 : 0.64)}
          h={line}
          tone="fill-brand-300"
        />
      ))}
      <Line
        x={x + side + w * 0.07}
        y={y + h * 0.08}
        w={w * 0.44}
        h={line * 2.2}
        tone="fill-slate-600"
      />
      {[0.22, 0.56].map((top) => (
        <g key={top}>
          <Line
            x={x + side + w * 0.07}
            y={y + h * top}
            w={w * 0.2}
            h={line * 1.4}
            tone="fill-brand-500"
          />
          {[0, 1, 2].map((r) => (
            <Line
              key={r}
              x={x + side + w * 0.07}
              y={y + h * (top + 0.08 + r * 0.07)}
              w={w * (r === 2 ? 0.3 : 0.5)}
              h={line}
            />
          ))}
        </g>
      ))}
    </g>
  );
}

/** A SWOT: four quadrants, each its own tone, with a heading and notes. */
export function MiniSwot({ x, y, w, h }: Box) {
  const pad = w * 0.05;
  const gap = w * 0.03;
  const cw = (w - pad * 2 - gap) / 2;
  const ch = (h - pad * 2 - gap) / 2;
  const tones = [
    ['fill-emerald-100', 'fill-emerald-300'],
    ['fill-brand-100', 'fill-brand-400'],
    ['fill-violet-100', 'fill-violet-300'],
    ['fill-amber-100', 'fill-amber-300'],
  ] as const;
  const line = Math.max(1, ch * 0.09);
  return (
    <g>
      <Sheet x={x} y={y} w={w} h={h} />
      {tones.map(([wash, ink], i) => {
        const cx = x + pad + (i % 2) * (cw + gap);
        const cy = y + pad + Math.floor(i / 2) * (ch + gap);
        return (
          <g key={wash}>
            <rect
              x={cx}
              y={cy}
              width={cw}
              height={ch}
              rx={Math.min(2, cw * 0.06)}
              className={wash}
            />
            <Line x={cx + cw * 0.12} y={cy + ch * 0.18} w={cw * 0.3} h={line * 1.4} tone={ink} />
            <Line x={cx + cw * 0.12} y={cy + ch * 0.48} w={cw * 0.66} h={line} tone="fill-white" />
            <Line x={cx + cw * 0.12} y={cy + ch * 0.7} w={cw * 0.46} h={line} tone="fill-white" />
          </g>
        );
      })}
    </g>
  );
}

/** A roadmap: a row of months, three lanes of bars across them and a milestone diamond. */
export function MiniRoadmap({ x, y, w, h }: Box) {
  const pad = w * 0.06;
  const label = w * 0.18;
  const top = y + h * 0.2;
  const laneH = (h - (top - y) - pad) / 3;
  const line = Math.max(1, h * 0.04);
  const track = x + pad + label;
  const span = w - pad * 2 - label;
  const bars: readonly (readonly [number, number, string])[] = [
    [0, 0.45, 'fill-brand-500'],
    [0.3, 0.42, 'fill-brand-300'],
    [0.55, 0.4, 'fill-amber-300'],
  ];
  return (
    <g>
      <Sheet x={x} y={y} w={w} h={h} />
      {[0, 1, 2, 3].map((m) => (
        <g key={m}>
          <Line
            x={track + (span / 4) * m + span * 0.04}
            y={y + h * 0.08}
            w={span * 0.12}
            h={line}
            tone="fill-slate-300"
          />
          {m > 0 && (
            <rect
              x={track + (span / 4) * m}
              y={top - line}
              width={0.6}
              height={h - (top - y) - pad + line}
              className="fill-slate-200"
            />
          )}
        </g>
      ))}
      {bars.map(([from, len, tone], lane) => {
        const ly = top + laneH * lane + laneH * 0.28;
        return (
          <g key={lane}>
            <Line
              x={x + pad}
              y={ly + laneH * 0.14}
              w={label * 0.7}
              h={line}
              tone="fill-slate-300"
            />
            <rect
              x={track + span * from}
              y={ly}
              width={span * len}
              height={laneH * 0.46}
              rx={laneH * 0.23}
              className={tone}
            />
          </g>
        );
      })}
      <path
        d={`M${track + span * 0.9} ${top + laneH * 1.2} l${laneH * 0.32} ${laneH * 0.32} l${-laneH * 0.32} ${laneH * 0.32} l${-laneH * 0.32} ${-laneH * 0.32} z`}
        className="fill-brand-700"
      />
    </g>
  );
}

/** A business model canvas: its nine blocks, a few sticky notes in each. */
export function MiniCanvas({ x, y, w, h }: Box) {
  const pad = w * 0.04;
  const iw = w - pad * 2;
  const ih = h - pad * 2;
  const col = iw / 5;
  const topH = ih * 0.66;
  const cells: readonly Box[] = [
    { x: 0, y: 0, w: col, h: topH },
    { x: col, y: 0, w: col, h: topH / 2 },
    { x: col, y: topH / 2, w: col, h: topH / 2 },
    { x: col * 2, y: 0, w: col, h: topH },
    { x: col * 3, y: 0, w: col, h: topH / 2 },
    { x: col * 3, y: topH / 2, w: col, h: topH / 2 },
    { x: col * 4, y: 0, w: col, h: topH },
    { x: 0, y: topH, w: iw / 2, h: ih - topH },
    { x: iw / 2, y: topH, w: iw / 2, h: ih - topH },
  ];
  const notes = ['fill-amber-200', 'fill-brand-200', 'fill-emerald-200'];
  return (
    <g>
      <Sheet x={x} y={y} w={w} h={h} />
      {cells.map((c, i) => {
        const nx = x + pad + c.x;
        const ny = y + pad + c.y;
        const n = Math.min(c.w, c.h) * 0.36;
        return (
          <g key={i}>
            <rect
              x={nx}
              y={ny}
              width={c.w}
              height={c.h}
              fill="none"
              className="stroke-slate-200"
              strokeWidth={0.7}
            />
            <rect
              x={nx + c.w * 0.18}
              y={ny + c.h * 0.2}
              width={n}
              height={n}
              rx={0.6}
              className={notes[i % 3]}
            />
            {c.h > ih * 0.5 && (
              <rect
                x={nx + c.w * 0.4}
                y={ny + c.h * 0.5}
                width={n}
                height={n}
                rx={0.6}
                className={notes[(i + 1) % 3]}
              />
            )}
          </g>
        );
      })}
      <rect
        x={x + pad + col * 2 + col * 0.2}
        y={y + pad + topH * 0.2}
        width={col * 0.6}
        height={topH * 0.18}
        rx={1}
        className="fill-brand-500"
      />
    </g>
  );
}

/** A knowledgebase page: the tree of pages down its side, one open, beside the page's heading and text. */
export function MiniKnowledge({ x, y, w, h }: Box) {
  const side = w * 0.3;
  const line = Math.max(1, h * 0.035);
  return (
    <g>
      <Sheet x={x} y={y} w={w} h={h} />
      <rect
        x={x}
        y={y}
        width={side}
        height={h}
        rx={Math.min(3, w * 0.04)}
        className="fill-slate-100"
      />
      {[0, 1, 2, 3, 4, 5].map((r) => (
        <g key={r}>
          {r === 2 && (
            <rect
              x={x + side * 0.08}
              y={y + h * (0.1 + r * 0.13) - line * 1.1}
              width={side * 0.84}
              height={line * 3.2}
              rx={line}
              className="fill-brand-100"
            />
          )}
          <Line
            x={x + side * (r === 3 || r === 4 ? 0.3 : 0.16)}
            y={y + h * (0.1 + r * 0.13)}
            w={side * (r % 2 ? 0.42 : 0.56)}
            h={line}
            tone={r === 2 ? 'fill-brand-500' : 'fill-slate-300'}
          />
        </g>
      ))}
      <Line
        x={x + side + w * 0.08}
        y={y + h * 0.1}
        w={w * 0.4}
        h={line * 2}
        tone="fill-brand-600"
      />
      {[0, 1, 2, 3, 4, 5].map((r) => (
        <Line
          key={r}
          x={x + side + w * 0.08}
          y={y + h * (0.28 + r * 0.11)}
          w={w * (r === 2 || r === 5 ? 0.34 : 0.54)}
          h={line}
        />
      ))}
    </g>
  );
}

// ---- The table -------------------------------------------------------------------------------------------------

/** A piece's look: its width over its height, whether it is drawn on paper of its own, and the drawing. */
export type PieceLook = { id: string; ratio: number; paper?: boolean; draw: (b: Box) => ReactNode };

const look = (
  id: string,
  ratio: number,
  draw: (b: Box) => ReactNode,
  paper = false,
): PieceLook => ({
  id,
  ratio,
  paper,
  draw,
});

const BOARD = look('board', 4 / 3, (b) => <MiniBoard {...b} />, true);
const SHEET = look('sheet', 4 / 3, (b) => <MiniSheet {...b} />);
const DASHBOARD = look('dashboard', 4 / 3, (b) => <MiniDashboard {...b} />);
const FLOWCHART = look('flowchart', 4 / 3, (b) => <MiniFlowchart {...b} />);
const MIND_MAP = look('mind-map', 1.45, (b) => <MiniMindMap {...b} />);
const AFFINITY = look('affinity', 1.45, (b) => <MiniWorkshop {...b} />);
const ROADMAP = look('roadmap', 1.6, (b) => <MiniRoadmap {...b} />);
const SWOT = look('swot', 4 / 3, (b) => <MiniSwot {...b} />);
const CANVAS = look('canvas', 1.55, (b) => <MiniCanvas {...b} />);
const ARTICLE = look('article', 0.78, (b) => <MiniArticle {...b} />);
const SLIDE = look('slide', 16 / 9, (b) => <MiniSlide {...b} />);
const REPORT = look('report', 0.75, (b) => <MiniInfographic {...b} />);
const POSTER = look('poster', 0.75, (b) => <MiniPoster {...b} />);
const RESUME = look('resume', 0.75, (b) => <MiniResume {...b} />);
const LOGO = look('logo', 1, (b) => <MiniLogo {...b} />);
const WIREFRAMES = look('wireframes', 4 / 3, (b) => <MiniWebsite {...b} />);
const KNOWLEDGE = look('knowledge', 4 / 3, (b) => <MiniKnowledge {...b} />);
const TEAM_POD = look('team-pod', 1.4, (b) => <MiniTeamPod {...b} />, true);
const HALL = look('hall', 1.4, (b) => <MiniAllHands {...b} />, true);
const OPEN_FLOOR = look('open-floor', 1.4, (b) => <MiniCoworking {...b} />, true);
const SUITE = look('suite', 1.4, (b) => <MiniVirtualOffice {...b} />, true);
const LANDING = look('landing', 1.6, (b) => <MiniLandingPage {...b} />);
const PORTFOLIO = look('portfolio', 4 / 3, (b) => <MiniPortfolio {...b} />);
const BLOG = look('blog', 1.25, (b) => <MiniBlog {...b} />);
const PERSON = look('person', 1.25, (b) => <MiniPerson {...b} />);

/** What each template a kit names opens to. A test holds every kit's every part here. */
export const TEMPLATE_LOOKS: Readonly<Record<string, PieceLook>> = {
  'liveplanner:project-planner': BOARD,
  'liveplanner:product-launch': BOARD,
  'liveplanner:team-retro': BOARD,
  'liveplanner:kanban': BOARD,
  'liveplanner:hiring-pipeline': BOARD,
  'liveplanner:sales-pipeline': BOARD,
  'liveplanner:event-planner': SHEET,
  'liveplanner:contact-list': SHEET,
  'liveplanner:grade-book': SHEET,
  'liveplanner:study-planner': DASHBOARD,
  'livediagram:system-architecture': FLOWCHART,
  'livediagram:roadmap': ROADMAP,
  'livediagram:onboarding-plan': ROADMAP,
  'livediagram:affinity-map': AFFINITY,
  'livediagram:business-model-canvas': CANVAS,
  'livediagram:swot': SWOT,
  'livediagram:concept-map': MIND_MAP,
  'livedocuments:design-doc': ARTICLE,
  'livedocuments:business-proposal': ARTICLE,
  'livedocuments:case-study': ARTICLE,
  'livedocuments:newsletter': ARTICLE,
  'livedocuments:article': ARTICLE,
  'livedocuments:launch-keynote': SLIDE,
  'livedocuments:workshop-kickoff': SLIDE,
  'livedocuments:class-lesson': SLIDE,
  'livedocuments:event-poster': POSTER,
  'livedocuments:research-report': REPORT,
  'livedocuments:resume': RESUME,
  'livedesign:logo-brand-board': LOGO,
  'livedesign:wireframe-website': WIREFRAMES,
  'livehuddle:team-pod': TEAM_POD,
  'livehuddle:all-hands-hall': HALL,
  'livehuddle:training-room': HALL,
  'livehuddle:classroom': HALL,
  'livehuddle:conference-venue': SUITE,
  'livehuddle:interview-suite': SUITE,
  'livehuddle:networking-mixer': OPEN_FLOOR,
  'livehuddle:focus-library': OPEN_FLOOR,
  'liveknowledge:lesson-plan': KNOWLEDGE,
  'liveknowledge:onboarding-handbook': KNOWLEDGE,
  'livesites:product-launch': LANDING,
  'livesites:saas': LANDING,
  'livesites:consultancy': LANDING,
  'livesites:event': LANDING,
  'livesites:designer': PORTFOLIO,
  'livesites:cv': PORTFOLIO,
  'livesites:tutor': BLOG,
  'livesites:club': BLOG,
};

const APP_LOOKS: Record<App, PieceLook> = {
  liveplanner: BOARD,
  livediagram: FLOWCHART,
  livedocuments: ARTICLE,
  livedesign: WIREFRAMES,
  livehuddle: TEAM_POD,
  liveknowledge: KNOWLEDGE,
  livesites: LANDING,
  livemanage: PERSON,
};

/** The look of a kit's part: its template's, else its app's usual one. */
export function lookOf(part: Pick<KitPart, 'app' | 'template'>): PieceLook {
  return TEMPLATE_LOOKS[`${part.app}:${part.template}`] ?? APP_LOOKS[part.app];
}
