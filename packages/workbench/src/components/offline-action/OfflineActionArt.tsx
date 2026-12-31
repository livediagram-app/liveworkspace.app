// The action page's drawings (liveworkspace/docs/specs/004-index/one-explorer.md "How the action page looks"): what
// each verb does to an Offline item, drawn as a sheet carrying the empty states' mini-diagram motif, in the app's own
// `brand-*` colours. One small inline SVG per verb, in one of four phases: `rest` (before the act, as asked), `working`
// (looping), `done` (the end, with a tick) and `stopped` (the item where it was, with an amber mark). Inline and tiny,
// since the page only shows for a moment: no images. Positions are CSS transforms on `fill-box`, so the same strings
// serve the still frames (inline style) and the keyframes (OFFLINE_ART_CSS), which an animation overrides.

import type { CSSProperties, ReactNode } from 'react';
import type { OfflineAction } from '@liveworkspace/explorer/offline-action';

export type OfflineArtPhase = 'rest' | 'working' | 'done' | 'stopped';
export type OfflineArtScene = OfflineAction | 'none';

// The looping parts are ambient (infinite) under the motion budget; the tick's pop settles within `long` (250ms).
// Reduced motion, the system's or the app's own, holds every part on its still frame.
export const OFFLINE_ART_CSS = `
.ofa [data-part]{transform-box:fill-box;transform-origin:center}
.ofa [data-part='hinge']{transform-origin:100% 100%}
.ofa-working [data-part='sheet']{animation:var(--ofa-sheet) 2.4s cubic-bezier(.45,0,.3,1) infinite}
.ofa-working [data-part='lid']{animation:var(--ofa-lid) 2.4s cubic-bezier(.45,0,.3,1) infinite}
.ofa-working [data-part='hinge']{animation:ofa-hinge 2.4s cubic-bezier(.45,0,.3,1) infinite}
.ofa-working [data-part='shadow']{animation:ofa-shadow 2.4s ease-in-out infinite}
.ofa-working [data-part='flow']{animation:ofa-flow .7s linear infinite}
.ofa [data-part='pop']{animation:ofa-pop 200ms cubic-bezier(.34,1.56,.64,1) both}
.ofa-bar{animation:ofa-bar 1.4s cubic-bezier(.45,0,.3,1) infinite}
@keyframes ofa-shadow{0%,20%{opacity:1}45%,100%{opacity:0}}
@keyframes ofa-flow{to{stroke-dashoffset:-14}}
@keyframes ofa-pop{from{transform:scale(.4);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes ofa-bar{from{transform:translateX(-100%)}to{transform:translateX(260%)}}
@keyframes ofa-hinge{0%,36%{transform:rotate(0)}50%,80%{transform:rotate(55deg)}94%,100%{transform:rotate(0)}}
@keyframes ofa-delete{0%{transform:translate(46px,64px) rotate(-5deg);opacity:0}10%,22%{transform:translate(46px,64px) rotate(-5deg);opacity:1}50%{transform:translate(104px,16px) rotate(8deg)}66%{transform:translate(140px,18px) rotate(14deg) scale(.92)}84%{transform:translate(140px,58px) rotate(14deg) scale(.86);opacity:1}90%,100%{transform:translate(140px,64px) rotate(14deg) scale(.86);opacity:0}}
@keyframes ofa-sync{0%{transform:translate(41px,64px) scale(.62);opacity:0}12%,25%{transform:translate(41px,64px) scale(.62);opacity:1}55%{transform:translate(105px,10px) rotate(-6deg) scale(.56)}82%{transform:translate(162px,44px) scale(.4);opacity:1}92%,100%{transform:translate(162px,44px) scale(.4);opacity:0}}
@keyframes ofa-move{0%{transform:translate(44px,64px) rotate(-4deg);opacity:0}10%,20%{transform:translate(44px,64px) rotate(-4deg);opacity:1}55%{transform:translate(98px,16px) rotate(8deg)}80%,92%{transform:translate(150px,40px) rotate(5deg);opacity:1}100%{transform:translate(150px,40px) rotate(5deg);opacity:0}}
@keyframes ofa-archive{0%{transform:translate(46px,64px) rotate(-6deg);opacity:0}10%,22%{transform:translate(46px,64px) rotate(-6deg);opacity:1}50%{transform:translate(104px,14px) rotate(4deg)}64%{transform:translate(150px,16px) scale(.9)}84%{transform:translate(150px,52px) scale(.86);opacity:1}90%,100%{transform:translate(150px,60px) scale(.86);opacity:0}}
@keyframes ofa-archive-lid{0%,30%{transform:none}46%,78%{transform:translate(12px,-20px) rotate(12deg)}92%,100%{transform:none}}
@keyframes ofa-unarchive{0%{transform:translate(150px,60px) scale(.86);opacity:0}12%{transform:translate(150px,52px) scale(.86);opacity:1}36%{transform:translate(150px,16px) scale(.9)}56%{transform:translate(104px,14px) rotate(4deg)}82%,92%{transform:translate(46px,64px) rotate(-6deg);opacity:1}100%{transform:translate(46px,64px) rotate(-6deg);opacity:0}}
@keyframes ofa-unarchive-lid{0%,44%{transform:translate(12px,-20px) rotate(12deg)}62%,94%{transform:none}100%{transform:translate(12px,-20px) rotate(12deg)}}
@media (prefers-reduced-motion:reduce){.ofa *,.ofa-bar{animation:none!important}}
:root.reduce-motion .ofa *,:root.reduce-motion .ofa-bar{animation:none!important}
`;

type Scene = {
  // The sheet's still frames, as CSS transforms on its own box (40 by 50 at the origin).
  start: string;
  end: string;
  // Whether the sheet stays in sight once done (Move's peeks out of its folder, Bring Back's is out of its box; the others have gone in).
  endShown: boolean;
  // Where the tick sits once done, and the amber mark when stopped (over the sheet at its start).
  tick: [number, number];
  mark: [number, number];
  // The shadows on the ground (centre and half-width), and the sheet's own while it rests there.
  grounds: [number, number][];
  sheetShadow?: number;
  // Its shadow once done, where it ends on the ground.
  endShadow?: number;
  // The keyframes the sheet (and a lid, where there is one) runs while working.
  sheet: string;
  lid?: string;
  // The lid's still frame before the act, where the box starts open.
  lidStart?: string;
};

const SCENES: Record<OfflineAction, Scene> = {
  delete: {
    start: 'translate(46px,64px) rotate(-5deg)',
    end: 'translate(140px,64px) rotate(14deg) scale(.86)',
    endShown: false,
    tick: [190, 60],
    mark: [86, 66],
    grounds: [[164, 30]],
    sheetShadow: 66,
    sheet: 'ofa-delete',
  },
  sync: {
    start: 'translate(41px,64px) scale(.62)',
    end: 'translate(162px,44px) scale(.4)',
    endShown: false,
    tick: [206, 56],
    mark: [76, 76],
    grounds: [
      [61, 42],
      [182, 20],
    ],
    sheet: 'ofa-sync',
  },
  move: {
    start: 'translate(44px,64px) rotate(-4deg)',
    end: 'translate(150px,40px) rotate(5deg)',
    endShown: true,
    tick: [206, 58],
    mark: [84, 66],
    grounds: [[170, 38]],
    sheetShadow: 64,
    sheet: 'ofa-move',
  },
  archive: {
    start: 'translate(46px,64px) rotate(-6deg)',
    end: 'translate(150px,60px) scale(.86)',
    endShown: false,
    tick: [206, 62],
    mark: [86, 66],
    grounds: [[170, 36]],
    sheetShadow: 66,
    sheet: 'ofa-archive',
    lid: 'ofa-archive-lid',
  },
  // Archive the other way: the sheet stands in the open box, and ends out of it with the lid closed.
  unarchive: {
    start: 'translate(150px,34px) scale(.9)',
    end: 'translate(46px,64px) rotate(-6deg)',
    endShown: true,
    tick: [86, 66],
    mark: [206, 62],
    grounds: [[170, 36]],
    endShadow: 66,
    sheet: 'ofa-unarchive',
    lid: 'ofa-unarchive-lid',
    lidStart: 'translate(12px,-20px) rotate(12deg)',
  },
};

const LINE = 'stroke-brand-500 dark:stroke-brand-400';
const SOFT = 'fill-brand-100 dark:fill-brand-900';
const PAPER = 'fill-white stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-600';
const GROUND = 'fill-slate-900/[0.07] dark:fill-black/40';

/** The item: a sheet with two linked boxes on it (the product's own motif) and two lines of text. */
function Sheet({ ghost = false }: { ghost?: boolean }) {
  if (ghost)
    return (
      <rect
        width="40"
        height="50"
        rx="6"
        strokeWidth="1.5"
        strokeDasharray="4 4"
        className="fill-none stroke-slate-400 dark:stroke-slate-500"
      />
    );
  return (
    <>
      <rect width="40" height="50" rx="6" strokeWidth="1.5" className={PAPER} />
      <rect
        x="7"
        y="9"
        width="11"
        height="8"
        rx="2"
        className="fill-brand-500 dark:fill-brand-400"
      />
      <rect
        x="22"
        y="23"
        width="11"
        height="8"
        rx="2"
        className="fill-brand-300 dark:fill-brand-600"
      />
      <path d="M18 13H27.5V23" fill="none" strokeWidth="1.5" className={LINE} />
      <rect
        x="7"
        y="37"
        width="26"
        height="3"
        rx="1.5"
        className="fill-slate-200 dark:fill-slate-600"
      />
      <rect
        x="7"
        y="42"
        width="17"
        height="3"
        rx="1.5"
        className="fill-slate-200 dark:fill-slate-600"
      />
    </>
  );
}

/** A round badge: the done tick (green) or the stopped mark (amber), popping in. */
function Badge({ at, kind }: { at: [number, number]; kind: 'tick' | 'mark' }) {
  return (
    <g transform={`translate(${at[0]} ${at[1]})`}>
      <g data-part="pop" data-badge={kind}>
        <circle
          r="11"
          className={kind === 'tick' ? 'fill-emerald-500' : 'fill-amber-500 dark:fill-amber-400'}
        />
        {kind === 'tick' ? (
          <path
            d="M-4.5 0.5L-1.5 3.5L4.5-3"
            fill="none"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-white"
          />
        ) : (
          <>
            <path
              d="M0-5.5V1"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="stroke-white dark:stroke-slate-900"
            />
            <circle cy="5" r="1.4" className="fill-white dark:fill-slate-900" />
          </>
        )}
      </g>
    </g>
  );
}

/** The destination each verb sends the item to, split where the sheet passes between its parts. */
function Destination({
  action,
  part,
  lidStyle,
}: {
  action: OfflineAction;
  part: 'back' | 'front';
  lidStyle?: CSSProperties;
}) {
  if (action === 'delete')
    return part === 'back' ? (
      // The bin's lid, behind the sheet when it tips open on its right-hand hinge.
      <g data-part="hinge">
        <rect
          x="138"
          y="56"
          width="52"
          height="7"
          rx="3.5"
          className="fill-brand-500 dark:fill-brand-400"
        />
        <path
          d="M156 56V52.5Q156 50.5 158 50.5H170Q172 50.5 172 52.5V56"
          fill="none"
          strokeWidth="2"
          className={LINE}
        />
      </g>
    ) : (
      <>
        <path
          d="M142 64H186L182 112Q181.5 116 177.5 116H150.5Q146.5 116 146 112Z"
          strokeWidth="2"
          strokeLinejoin="round"
          className={`${SOFT} ${LINE}`}
        />
        <path
          d="M156 74V106M164 74V106M172 74V106"
          strokeWidth="2"
          strokeLinecap="round"
          className="stroke-brand-300 dark:stroke-brand-600"
        />
      </>
    );
  if (action === 'sync')
    return part === 'back' ? (
      <>
        {/* This browser, where it is kept now. */}
        <rect x="22" y="54" width="78" height="60" rx="7" strokeWidth="1.5" className={PAPER} />
        <path d="M22 65H100" strokeWidth="1.5" className="stroke-slate-300 dark:stroke-slate-600" />
        <circle cx="30" cy="59.5" r="1.8" className="fill-slate-300 dark:fill-slate-500" />
        <circle cx="36" cy="59.5" r="1.8" className="fill-slate-300 dark:fill-slate-500" />
        <circle cx="42" cy="59.5" r="1.8" className="fill-slate-300 dark:fill-slate-500" />
        {/* The way up, its dots running while it syncs. */}
        <path
          data-part="flow"
          d="M104 76Q130 24 158 56"
          fill="none"
          strokeWidth="2"
          strokeDasharray="2 5"
          strokeLinecap="round"
          className="stroke-brand-400 dark:stroke-brand-500"
        />
        {/* The account: a cloud with an arrow into it. */}
        <path
          d="M160 86H204A14 14 0 0 0 202 58.2A20 20 0 0 0 164.5 62A12 12 0 0 0 160 86Z"
          strokeWidth="2"
          strokeLinejoin="round"
          className={`${SOFT} ${LINE}`}
        />
        <path
          d="M182 80V68M177 72.5L182 67.5L187 72.5"
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={LINE}
        />
      </>
    ) : null;
  if (action === 'move')
    return part === 'back' ? (
      <path
        d="M134 60Q134 54 140 54H156L162 60H200Q206 60 206 66V108Q206 114 200 114H140Q134 114 134 108Z"
        strokeWidth="2"
        strokeLinejoin="round"
        className={`fill-brand-200 dark:fill-brand-800 ${LINE}`}
      />
    ) : (
      <path
        d="M132 76Q131 72 135 72H209Q213 72 212 76L206 110Q205 114 201 114H139Q135 114 134 110Z"
        strokeWidth="2"
        strokeLinejoin="round"
        className={`fill-brand-400 dark:fill-brand-500 ${LINE}`}
      />
    );
  return part === 'back' ? (
    // The archive box's lid, lifting clear while the sheet goes in.
    <g data-part="lid" style={lidStyle}>
      <rect
        x="132"
        y="59"
        width="76"
        height="12"
        rx="4"
        className="fill-brand-500 dark:fill-brand-400"
      />
    </g>
  ) : (
    <>
      <rect
        x="138"
        y="71"
        width="64"
        height="43"
        rx="4"
        strokeWidth="2"
        className={`${SOFT} ${LINE}`}
      />
      <rect
        x="160"
        y="81"
        width="20"
        height="7"
        rx="3.5"
        className="fill-brand-300 dark:fill-brand-600"
      />
    </>
  );
}

// Decorative: the card's words say what the drawing shows.
function Frame({ phase, children }: { phase: OfflineArtPhase; children: ReactNode }) {
  return (
    <svg
      viewBox="12 14 216 114"
      fill="none"
      aria-hidden
      className={`ofa ofa-${phase} h-full w-auto max-w-full`}
      data-phase={phase}
    >
      {children}
    </svg>
  );
}

/** One verb's drawing in one phase; `none` is the bare item (or its dashed outline when there is none to show). */
export function OfflineActionArt({
  scene,
  phase,
}: {
  scene: OfflineArtScene;
  phase: OfflineArtPhase;
}) {
  if (scene === 'none')
    return (
      <Frame phase={phase}>
        <ellipse cx="120" cy="118" rx="24" ry="3.5" className={GROUND} />
        <g transform="translate(100 62)">
          <Sheet ghost />
        </g>
        {phase === 'stopped' ? <Badge at={[140, 64]} kind="mark" /> : null}
      </Frame>
    );
  const s = SCENES[scene];
  const working = phase === 'working';
  const atEnd = phase === 'done';
  const sheetStyle: CSSProperties = {
    transform: atEnd ? s.end : s.start,
    opacity: atEnd && !s.endShown ? 0 : 1,
    ...(working ? { ['--ofa-sheet' as string]: s.sheet } : {}),
  };
  const lidStyle: CSSProperties | undefined = s.lid
    ? working
      ? { ['--ofa-lid' as string]: s.lid, transform: s.lidStart }
      : atEnd || !s.lidStart
        ? undefined
        : { transform: s.lidStart }
    : undefined;
  return (
    <Frame phase={phase}>
      {s.grounds.map(([cx, rx]) => (
        <ellipse key={cx} cx={cx} cy="118" rx={rx} ry="3.5" className={GROUND} />
      ))}
      {s.sheetShadow !== undefined && !atEnd ? (
        <ellipse data-part="shadow" cx={s.sheetShadow} cy="118" rx="20" ry="3" className={GROUND} />
      ) : null}
      {s.endShadow !== undefined && atEnd ? (
        <ellipse cx={s.endShadow} cy="118" rx="20" ry="3" className={GROUND} />
      ) : null}
      {(working || atEnd) && scene === 'move' ? (
        // Where it was, while it moves and once it has.
        <g transform="translate(44 64) rotate(-4 20 25)">
          <Sheet ghost />
        </g>
      ) : null}
      <Destination action={scene} part="back" lidStyle={lidStyle} />
      <g data-part="sheet" data-sheet={atEnd ? 'end' : 'start'} style={sheetStyle}>
        <Sheet />
      </g>
      <Destination action={scene} part="front" />
      {atEnd ? <Badge at={s.tick} kind="tick" /> : null}
      {phase === 'stopped' ? <Badge at={s.mark} kind="mark" /> : null}
    </Frame>
  );
}
