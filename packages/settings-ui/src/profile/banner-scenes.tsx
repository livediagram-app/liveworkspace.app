'use client';

// The Profile header card's banner art, one scene per app (liveworkspace/docs/specs/010-site/site.md "Settings",
// "Profile", "The header card"): the app's own work drawn in the brand's tint, the person's cursor and name tag laid
// over it by the card. Every scene is drawn in a 720 x 112 box, sliced from the middle so any width fills edge to
// edge, with its left end (to about x 150) kept quiet where the avatar overlaps it. Strokes and the faint lines take
// the brand tint from `currentColor` (the group's text colour); a few warm accents keep their own colours, as the
// sticky note always has. Pure SVG, no requests: the panel opens as fast as before.

import { createContext, useContext, type ReactNode } from 'react';

/** The app whose panel is open ("liveplanner.app"), or null on liveworkspace.app opened from no app. */
const ProfileSceneApp = createContext<string | null>(null);

export function ProfileSceneProvider({
  app,
  children,
}: {
  app: string | null;
  children: ReactNode;
}) {
  return <ProfileSceneApp.Provider value={app}>{children}</ProfileSceneApp.Provider>;
}

export function useProfileSceneApp(): string | null {
  return useContext(ProfileSceneApp);
}

const CARD = 'fill-white dark:fill-slate-800';
const LANE = 'fill-brand-50/80 dark:fill-slate-800/50';
const STICKY = 'fill-amber-100 dark:fill-amber-400/20';
const STICKY_LINE = 'fill-amber-300/80 dark:fill-amber-300/40';
const SKY = 'fill-sky-200 dark:fill-sky-400/40';
const ROSE = 'fill-rose-200 dark:fill-rose-400/40';
const MINT = 'fill-emerald-200 dark:fill-emerald-400/35';
const WOOD = 'fill-amber-100 dark:fill-amber-300/25';

// A faint text line on a card.
function Line({ x, y, w, o = 0.6 }: { x: number; y: number; w: number; o?: number }) {
  return <rect x={x} y={y} width={w} height="4" rx="2" fill="currentColor" opacity={o} />;
}

// A card outlined in the tint.
function Card({
  x,
  y,
  w,
  h,
  r = 6,
  className = CARD,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  className?: string;
}) {
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={r}
      className={className}
      stroke="currentColor"
      strokeWidth="1.5"
    />
  );
}

function Dashed({ d }: { d: string }) {
  return <path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />;
}

// livediagram: a sticky note, a small flow of cards and a decision joined by dashed lines.
function DiagramScene() {
  return (
    <>
      <g transform="rotate(-5 172 40)">
        <rect x="150" y="18" width="46" height="42" rx="3" className={STICKY} />
        <rect x="158" y="28" width="28" height="4" rx="2" className={STICKY_LINE} />
        <rect
          x="158"
          y="37"
          width="20"
          height="4"
          rx="2"
          className="fill-amber-300/60 dark:fill-amber-300/30"
        />
      </g>
      <Dashed d="M200 44c18 0 16-12 34-12" />
      <Card x={234} y={16} w={80} h={40} r={8} />
      <Line x={246} y={28} w={46} o={0.7} />
      <Line x={246} y={39} w={30} o={0.45} />
      <Dashed d="M314 36c30 0 24 38 54 38" />
      <Card x={368} y={54} w={80} h={40} r={8} />
      <Line x={380} y={66} w={40} o={0.7} />
      <Line x={380} y={77} w={54} o={0.45} />
      <Dashed d="M448 74c26 0 22-34 46-34" />
      <rect
        x="497"
        y="23"
        width="34"
        height="34"
        rx="5"
        transform="rotate(45 514 40)"
        className="fill-brand-50 dark:fill-slate-800"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <Dashed d="M538 40c22 0 20 30 42 30" />
      <Card x={580} y={50} w={86} h={40} r={8} />
      <Line x={592} y={62} w={50} o={0.7} />
      <Line x={592} y={73} w={34} o={0.45} />
    </>
  );
}

// liveplanner: a board of three columns, a card carried between them.
function PlannerScene() {
  const column = (x: number, title: number, cards: { y: number; tag?: string; w: number }[]) => (
    <g key={x}>
      <rect x={x} y="8" width="112" height="104" rx="8" className={LANE} />
      <Line x={x + 10} y={16} w={title} o={0.75} />
      {cards.map((c) => (
        <g key={c.y}>
          <Card x={x + 8} y={c.y} w={96} h={30} />
          {c.tag ? (
            <rect x={x + 16} y={c.y + 7} width="18" height="5" rx="2.5" className={c.tag} />
          ) : null}
          <Line x={x + 16} y={c.y + 17} w={c.w} o={0.5} />
        </g>
      ))}
    </g>
  );
  return (
    <>
      {column(170, 34, [
        { y: 28, tag: SKY, w: 60 },
        { y: 64, tag: ROSE, w: 46 },
      ])}
      {column(296, 44, [{ y: 28, tag: STICKY, w: 52 }])}
      {column(422, 28, [
        { y: 28, tag: MINT, w: 56 },
        { y: 64, tag: MINT, w: 40 },
      ])}
      {/* The card being carried: lifted, tilted, its shadow on the board, heading for the middle column. */}
      <rect x="302" y="72" width="96" height="30" rx="6" fill="currentColor" opacity="0.18" />
      <g transform="rotate(-6 352 76)">
        <Card x={304} y={60} w={96} h={30} />
        <rect x="312" y="67" width="18" height="5" rx="2.5" className={ROSE} />
        <Line x={312} y={77} w={58} o={0.5} />
      </g>
      {/* A progress bar for the plan, past the board. */}
      <Card x={560} y={30} w={110} h={44} r={8} />
      <Line x={572} y={40} w={52} o={0.7} />
      <rect x="572" y="54" width="86" height="8" rx="4" fill="currentColor" opacity="0.2" />
      <rect
        x="572"
        y="54"
        width="56"
        height="8"
        rx="4"
        className="fill-emerald-300 dark:fill-emerald-400/60"
      />
    </>
  );
}

// livedocuments: a slide, an article page and a chart, side by side.
function DocumentsScene() {
  return (
    <>
      <Card x={168} y={18} w={136} h={78} r={6} />
      <Line x={180} y={30} w={64} o={0.8} />
      <rect x="180" y="42" width="52" height="42" rx="4" className={SKY} />
      <Line x={240} y={46} w={52} o={0.45} />
      <Line x={240} y={56} w={44} o={0.45} />
      <Line x={240} y={66} w={50} o={0.45} />
      <g transform="rotate(3 372 58)">
        <Card x={330} y={8} w={84} h={100} r={4} />
        <Line x={341} y={20} w={46} o={0.8} />
        <Line x={341} y={32} w={62} o={0.4} />
        <Line x={341} y={41} w={58} o={0.4} />
        <Line x={341} y={50} w={62} o={0.4} />
        <rect x="341" y="60" width="62" height="22" rx="3" className={STICKY} />
        <Line x={341} y={89} w={52} o={0.4} />
      </g>
      <Card x={446} y={22} w={120} h={74} r={8} />
      <Line x={458} y={33} w={44} o={0.7} />
      {[
        [462, 30],
        [480, 46],
        [498, 24],
        [516, 40],
        [534, 34],
      ].map(([x, h]) => (
        <rect
          key={x}
          x={x}
          y={86 - h!}
          width="12"
          height={h}
          rx="2"
          fill="currentColor"
          opacity={x === 498 ? 0.75 : 0.4}
        />
      ))}
      <Dashed d="M566 58c22 0 22 -22 44 -22" />
      <g transform="rotate(4 636 40)">
        <rect x="612" y="18" width="46" height="42" rx="3" className={STICKY} />
        <rect x="620" y="28" width="28" height="4" rx="2" className={STICKY_LINE} />
      </g>
    </>
  );
}

// livedesign: an artboard with a pen path and its handles, a selected circle and a row of swatches.
function DesignScene() {
  const anchor = (x: number, y: number) => (
    <rect
      key={`${x},${y}`}
      x={x - 3.5}
      y={y - 3.5}
      width="7"
      height="7"
      className={CARD}
      stroke="currentColor"
      strokeWidth="1.5"
    />
  );
  const knob = (x: number, y: number) => (
    <circle key={`k${x},${y}`} cx={x} cy={y} r="3" fill="currentColor" opacity="0.7" />
  );
  return (
    <>
      <Card x={166} y={14} w={270} h={88} r={4} />
      <Line x={166} y={6} w={34} o={0.55} />
      <path
        d="M196 82C226 22 286 22 316 56S396 92 416 38"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path d="M268 38L364 74" stroke="currentColor" strokeWidth="1" opacity="0.6" />
      {knob(268, 38)}
      {knob(364, 74)}
      {anchor(196, 82)}
      {anchor(316, 56)}
      {anchor(416, 38)}
      <circle cx="500" cy="58" r="26" className={ROSE} />
      <rect
        x="474"
        y="32"
        width="52"
        height="52"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      {[
        [474, 32],
        [526, 32],
        [474, 84],
        [526, 84],
      ].map(([x, y]) => anchor(x!, y!))}
      <Card x={566} y={38} w={110} h={38} r={19} />
      {[SKY, ROSE, MINT, STICKY].map((fill, i) => (
        <circle
          key={fill}
          cx={586 + i * 23}
          cy="57"
          r="8"
          className={fill}
          stroke="currentColor"
          strokeWidth="1"
        />
      ))}
    </>
  );
}

// livehuddle: a room seen from above, a table with its chairs and two people at it, the next room's sofa and rug.
function HuddleScene() {
  const chair = (x: number, y: number) => (
    <rect
      key={`${x},${y}`}
      x={x}
      y={y}
      width="14"
      height="12"
      rx="3"
      className={CARD}
      stroke="currentColor"
      strokeWidth="1.25"
    />
  );
  const person = (x: number, y: number, shirt: string) => (
    <g key={`${x},${y}`}>
      <circle cx={x} cy={y + 9} r="9" className={shirt} />
      <circle cx={x} cy={y} r="6" className="fill-amber-200 dark:fill-amber-200/70" />
    </g>
  );
  return (
    <>
      {/* The room: its floor, then thick walls with a doorway on the right. */}
      <rect x="168" y="10" width="284" height="92" className={LANE} />
      <path
        d="M452 44V10H168V102H452V76"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinejoin="round"
        opacity="0.55"
      />
      {chair(272, 24)}
      {chair(308, 24)}
      {chair(344, 24)}
      {chair(272, 78)}
      {chair(344, 78)}
      <rect
        x="258"
        y="38"
        width="118"
        height="36"
        rx="18"
        className={WOOD}
        stroke="currentColor"
        strokeWidth="1.5"
      />
      {person(315, 74, SKY)}
      {person(279, 16, ROSE)}
      <circle cx="190" cy="32" r="11" className={MINT} />
      <circle cx="190" cy="32" r="5" className="fill-emerald-400/70 dark:fill-emerald-300/50" />
      {/* The next room, through the door. */}
      <path
        d="M492 10H700M492 10V102H700"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinejoin="round"
        opacity="0.55"
      />
      <ellipse cx="590" cy="60" rx="54" ry="26" className={STICKY} />
      <ellipse
        cx="590"
        cy="60"
        rx="40"
        ry="17"
        fill="none"
        className="stroke-amber-300/70 dark:stroke-amber-300/40"
        strokeWidth="2"
      />
      <rect
        x="548"
        y="18"
        width="84"
        height="18"
        rx="6"
        className={SKY}
        stroke="currentColor"
        strokeWidth="1.25"
      />
      {person(660, 52, MINT)}
    </>
  );
}

// liveknowledge: a page tree beside an open page, and the page it links to.
function KnowledgeScene() {
  const row = (y: number, indent: number, w: number, open: boolean | null, on = false) => (
    <g key={y}>
      {on ? (
        <rect x="168" y={y - 6} width="118" height="16" rx="4" fill="currentColor" opacity="0.14" />
      ) : null}
      {open === null ? null : (
        <path
          d={open ? `M${176 + indent} ${y}l4 4 4-4` : `M${178 + indent} ${y - 2}l4 4-4 4`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      <Line x={190 + indent} y={y} w={w} o={on ? 0.85 : 0.5} />
    </g>
  );
  return (
    <>
      <Card x={160} y={8} w={134} h={100} r={8} className={LANE} />
      {row(22, 0, 56, true)}
      {row(38, 12, 48, false)}
      {row(54, 12, 60, true, true)}
      {row(70, 24, 40, null)}
      {row(86, 0, 50, false)}
      <Card x={318} y={10} w={196} h={96} r={8} />
      <Line x={332} y={22} w={88} o={0.85} />
      <Line x={332} y={36} w={160} o={0.4} />
      <Line x={332} y={45} w={148} o={0.4} />
      <rect x="332" y="56" width="166" height="22" rx="4" className={STICKY} />
      <rect x="340" y="65" width="70" height="4" rx="2" className={STICKY_LINE} />
      <Line x={332} y={86} w={60} o={0.4} />
      <rect x="396" y="85" width="54" height="6" rx="3" className={SKY} />
      <Dashed d="M450 88c40 0 50-34 96-34" />
      <Card x={546} y={30} w={120} h={52} r={8} />
      <Line x={558} y={42} w={64} o={0.8} />
      <Line x={558} y={54} w={92} o={0.4} />
      <Line x={558} y={63} w={80} o={0.4} />
    </>
  );
}

// livesites: one website at its three widths, Desktop, Tablet and Phone, a rule tying each to the next.
function SitesScene() {
  return (
    <>
      <Card x={168} y={8} w={206} h={98} r={8} />
      <path d="M168 24h206" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="179" cy="16" r="2.5" className={ROSE} />
      <circle cx="188" cy="16" r="2.5" className={STICKY_LINE} />
      <circle cx="197" cy="16" r="2.5" className={MINT} />
      <Line x={182} y={36} w={84} o={0.85} />
      <Line x={182} y={46} w={66} o={0.4} />
      <rect x="182" y="57" width="42" height="12" rx="6" fill="currentColor" opacity="0.7" />
      <rect x="284" y="33" width="76" height="38" rx="4" className={SKY} />
      <rect x="182" y="80" width="54" height="18" rx="4" className={LANE} />
      <rect x="244" y="80" width="54" height="18" rx="4" className={STICKY} />
      <rect x="306" y="80" width="54" height="18" rx="4" className={LANE} />
      <Dashed d="M374 56h40" />
      <Card x={414} y={14} w={104} h={86} r={8} />
      <Line x={426} y={28} w={58} o={0.85} />
      <Line x={426} y={38} w={44} o={0.4} />
      <rect x="426" y="49" width="80" height="24" rx="4" className={SKY} />
      <rect x="426" y="80" width="37" height="12" rx="3" className={LANE} />
      <rect x="469" y="80" width="37" height="12" rx="3" className={STICKY} />
      <Dashed d="M518 56h40" />
      <Card x={558} y={12} w={52} h={90} r={9} />
      <Line x={567} y={24} w={30} o={0.85} />
      <Line x={567} y={33} w={22} o={0.4} />
      <rect x="567" y="43" width="34" height="20" rx="3" className={SKY} />
      <rect x="567" y="69" width="34" height="9" rx="3" className={STICKY} />
      <rect x="567" y="84" width="34" height="9" rx="4.5" fill="currentColor" opacity="0.7" />
    </>
  );
}

// livepeople: one person's timeline read left to right, a card at each dated point, the performance entry in blue.
function PeopleScene() {
  const record = (x: number, y: number, dot: string, share: boolean) => (
    <g key={x}>
      <path d={`M${x} 56V${y < 56 ? y + 36 : y}`} stroke="currentColor" strokeWidth="1.5" />
      <circle cx={x} cy="56" r="5" className={dot} />
      <Card x={x - 42} y={y} w={96} h={36} r={7} />
      <Line x={x - 32} y={y + 12} w={52} o={0.85} />
      <Line x={x - 32} y={y + 22} w={70} o={0.4} />
      {share && <circle cx={x + 40} cy={y + 12} r="4" className={MINT} />}
    </g>
  );
  return (
    <>
      <path d="M150 56H630" stroke="currentColor" strokeWidth="2" opacity="0.6" />
      {record(210, 6, STICKY, true)}
      {record(320, 70, SKY, false)}
      {record(430, 6, STICKY, true)}
      {record(540, 70, LANE, false)}
    </>
  );
}

// liveworkspace.app, opened from no app: a desk of the apps' items side by side, a flow, a board, a page and shapes.
function WorkspaceScene() {
  const tile = (x: number, tilt: number, body: ReactNode) => (
    <g key={x} transform={`rotate(${tilt} ${x + 50} 56)`}>
      <Card x={x} y={20} w={100} h={72} r={8} />
      {body}
    </g>
  );
  return (
    <>
      {tile(
        168,
        -3,
        <>
          <rect
            x="180"
            y="34"
            width="30"
            height="16"
            rx="4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <rect
            x="226"
            y="62"
            width="30"
            height="16"
            rx="4"
            className={SKY}
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <path
            d="M210 42c14 0 6 28 16 28"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeDasharray="3 3"
          />
        </>,
      )}
      {tile(
        290,
        2,
        <>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <rect x={300 + i * 28} y="32" width="24" height="50" rx="4" className={LANE} />
              <rect
                x={303 + i * 28}
                y="38"
                width="18"
                height="10"
                rx="2"
                className={[ROSE, STICKY, MINT][i]}
              />
              {i !== 1 ? (
                <rect
                  x={303 + i * 28}
                  y="52"
                  width="18"
                  height="10"
                  rx="2"
                  className={CARD}
                  stroke="currentColor"
                  strokeWidth="1"
                />
              ) : null}
            </g>
          ))}
        </>,
      )}
      {tile(
        412,
        -2,
        <>
          <Line x={424} y={32} w={50} o={0.8} />
          <Line x={424} y={44} w={74} o={0.4} />
          <Line x={424} y={53} w={68} o={0.4} />
          <Line x={424} y={62} w={74} o={0.4} />
          <Line x={424} y={71} w={44} o={0.4} />
        </>,
      )}
      {tile(
        534,
        3,
        <>
          <circle cx="562" cy="56" r="16" className={ROSE} />
          <path
            d="M590 72l14-28 14 28z"
            className={MINT}
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
        </>,
      )}
    </>
  );
}

const SCENES: Record<string, () => ReactNode> = {
  'livediagram.app': DiagramScene,
  'liveplanner.app': PlannerScene,
  'livedocuments.app': DocumentsScene,
  'livedesign.app': DesignScene,
  'livehuddle.app': HuddleScene,
  'liveknowledge.app': KnowledgeScene,
  'livesites.app': SitesScene,
  'livepeople.app': PeopleScene,
};

/** The scene for `app`'s Profile banner; liveworkspace.app's (no app, or one without its own) otherwise. */
export function ProfileBannerScene({ app }: { app: string | null }) {
  const Scene = (app && SCENES[app]) || WorkspaceScene;
  return <Scene />;
}

export const PROFILE_SCENE_APPS = Object.keys(SCENES);
