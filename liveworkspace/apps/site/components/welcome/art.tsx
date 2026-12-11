'use client';

// Each screen's picture (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow", "Behaviour"): the desktop's
// 1000 × 440 stage, the prism at its centre lighting one app's colour, and a phone's own drawing, recomposed for a
// 350 px column (one focal point, larger, and any words in it readable), never the desktop's scaled down. Decorative
// (aria-hidden): the heading and the dock say the same in words.

import type { BrandApp } from '@liveworkspace/brand';
import { BRAND_APPS } from '@liveworkspace/brand';
import { PRESENCE_COLOURS } from '@liveworkspace/settings/presence';
import type { Screen } from './flow-model';
import {
  BellIcon,
  CheckIcon,
  DriveMark,
  GoogleMark,
  KeyIcon,
  LockIcon,
  MailIcon,
  SparkIcon,
} from './icons';
import {
  appGlow,
  At,
  Beams,
  Cursor,
  Disc,
  Halo,
  Link,
  Orbit,
  Prism,
  Satellite,
  StageLabel,
  tint,
  WELCOME_APPS,
  type BeamSpec,
} from './stage-parts';

/** What the pictures show of the person's own choices, so the stage answers as they pick. */
export type ArtState = {
  initials: string;
  displayName: string;
  /** The presence colour worn (picked, or Automatic's), as stored and its deep shade. */
  colour: { value: string; deep: string; name: string };
  /** "London · 14:32", or null before the zone is known. */
  timeLabel: string | null;
  teamName: string;
  invitees: readonly string[];
  invitation: { teamName: string; inviter: string; memberCount: number; joined: boolean } | null;
  connect: { drive: boolean; google: boolean; push: boolean };
  ai: { own: boolean; saved: boolean };
  tools: { mcp: boolean; cli: boolean };
  start: { app: BrandApp; label: string };
};

const W = 1000;
const H = 440;
const CX = 500;
const CY = 200;
const PW = 350;
const PH = 240;
const PCX = PW / 2;

const word = (app: BrandApp) => BRAND_APPS[app].word;
const SLATE = { light: '#0ea5e9', dark: '#8b5cf6' };

function Frame({
  width,
  height,
  children,
}: {
  width: number;
  height: number;
  children: React.ReactNode;
}) {
  return (
    <div aria-hidden className="relative" style={{ width, height }}>
      {children}
    </div>
  );
}

function AppLabel({ app }: { app: BrandApp }) {
  return (
    <span className="whitespace-nowrap text-[13px] font-semibold leading-none text-slate-950 dark:text-slate-50">
      <span className="font-medium text-slate-500 dark:text-slate-400">live</span>
      {word(app)}
    </span>
  );
}

// ---------- Welcome and finish ---------------------------------------------------------------------------------

const WELCOME_SPOTS: readonly [number, number][] = [
  [90, 300],
  [255, 345],
  [405, 368],
  [595, 368],
  [745, 345],
  [910, 300],
];

function WelcomeArt() {
  const beams: BeamSpec[] = WELCOME_APPS.map((app, i) => ({
    x0: CX,
    y0: CY + 10,
    x1: WELCOME_SPOTS[i]![0],
    y1: WELCOME_SPOTS[i]![1],
    color: appGlow(app),
    w0: 3,
    w1: 34,
    opacity: 0.45,
    darkOpacity: 0.7,
    order: i,
  }));
  return (
    <Frame width={W} height={H}>
      <Halo x={CX} y={CY} r={230} color={SLATE} alpha={0.2} darkAlpha={0.28} />
      <Beams id="wl-welcome" beams={beams} width={W} height={H} sweep />
      <Prism app={null} size={210} x={CX} y={CY - 40} className="wl-rise" />
      {WELCOME_APPS.map((app, i) => {
        const [x, y] = WELCOME_SPOTS[i]!;
        return (
          <div key={app} className="wl-bloom" style={{ '--wl-i': i } as React.CSSProperties}>
            <Halo x={x} y={y} r={60} color={appGlow(app)} />
            <At x={x - 50} y={y - 34} className="flex w-[100px] flex-col items-center gap-2">
              <Prism app={app} size={60} />
              <AppLabel app={app} />
            </At>
          </div>
        );
      })}
    </Frame>
  );
}

function WelcomePhone() {
  // An arc of the six under the prism, no words: the heading names them.
  const spots: [number, number][] = [
    [40, 176],
    [98, 204],
    [146, 218],
    [204, 218],
    [252, 204],
    [310, 176],
  ];
  const beams: BeamSpec[] = WELCOME_APPS.map((app, i) => ({
    x0: PCX,
    y0: 104,
    x1: spots[i]![0],
    y1: spots[i]![1],
    color: appGlow(app),
    w0: 2,
    w1: 18,
    order: i,
  }));
  return (
    <Frame width={PW} height={PH}>
      <Halo x={PCX} y={86} r={130} color={SLATE} alpha={0.2} darkAlpha={0.3} />
      <Beams id="wl-welcome-p" beams={beams} width={PW} height={PH} sweep />
      <Prism app={null} size={124} x={PCX} y={78} className="wl-rise" />
      {WELCOME_APPS.map((app, i) => (
        <div key={app} className="wl-bloom" style={{ '--wl-i': i } as React.CSSProperties}>
          <Halo x={spots[i]![0]} y={spots[i]![1]} r={32} color={appGlow(app)} />
          <Prism app={app} size={40} x={spots[i]![0]} y={spots[i]![1]} />
        </div>
      ))}
    </Frame>
  );
}

function FinishArt({ me, phone }: { me: ArtState; phone: boolean }) {
  const w = phone ? PW : W;
  const h = phone ? PH : H;
  const cx = phone ? PCX : CX;
  const cy = phone ? 112 : CY;
  const rx = phone ? 140 : 330;
  const ry = phone ? 92 : 150;
  const size = phone ? 40 : 60;
  const spots = WELCOME_APPS.map((_, k) => {
    const angle = ((-90 + k * 60) * Math.PI) / 180;
    return [cx + rx * Math.cos(angle), cy + 20 + ry * Math.sin(angle)] as const;
  });
  const beams: BeamSpec[] = WELCOME_APPS.map((app, i) => ({
    x0: spots[i]![0],
    y0: spots[i]![1],
    x1: cx,
    y1: cy + 10,
    color: appGlow(app),
    w0: phone ? 14 : 26,
    w1: 3,
    opacity: 0.4,
    darkOpacity: 0.6,
    order: i,
    inward: true,
  }));
  return (
    <Frame width={w} height={h}>
      <Halo x={cx} y={cy} r={phone ? 150 : 300} color="#8b5cf6" alpha={0.16} darkAlpha={0.3} />
      <Beams id={phone ? 'wl-finish-p' : 'wl-finish'} beams={beams} width={w} height={h} sweep />
      {WELCOME_APPS.map((app, i) => (
        <Prism key={app} app={app} size={size} x={spots[i]![0]} y={spots[i]![1]} />
      ))}
      <Prism app={null} size={phone ? 100 : 180} x={cx} y={cy - 10} className="wl-turn" />
      <At x={cx + (phone ? 40 : 80)} y={cy + (phone ? 36 : 80)}>
        <Cursor fill={me.colour.deep} name={me.displayName} size={phone ? 22 : 28} />
      </At>
    </Frame>
  );
}

// ---------- You ---------------------------------------------------------------------------------------------------

function Orbs({
  me,
  cx,
  cy,
  rx,
  ry,
  big,
  small,
}: {
  me: ArtState;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  big: number;
  small: number;
}) {
  return (
    <>
      {PRESENCE_COLOURS.map((c, k) => {
        const angle = ((-24 + k * 36) * Math.PI) / 180;
        const depth = (Math.sin(angle) + 1) / 2;
        const picked = c.value === me.colour.value;
        const size = picked ? big : Math.round(small + small * 0.8 * depth);
        const x = cx + rx * Math.cos(angle);
        const y = cy + ry * Math.sin(angle);
        return (
          <At
            key={c.name}
            x={x - size / 2}
            y={y - size / 2}
            className="wl-ease"
            style={{
              zIndex: Math.sin(angle) > 0 ? 3 : 1,
              opacity: picked ? 1 : 0.55 + 0.45 * depth,
            }}
          >
            <span
              className="wl-orb flex items-center justify-center rounded-full"
              data-picked={picked || undefined}
              style={
                {
                  width: size,
                  height: size,
                  '--wl-l': c.deep,
                  '--wl-d': c.value,
                  '--wl-glow': tint(c.value, picked ? 0.7 : 0.45),
                } as React.CSSProperties
              }
            >
              {picked ? (
                <CheckIcon size={Math.round(size * 0.46)} strokeWidth={3} className="text-white" />
              ) : null}
            </span>
          </At>
        );
      })}
    </>
  );
}

function YouArt({ me, phone }: { me: ArtState; phone: boolean }) {
  const w = phone ? PW : W;
  const h = phone ? PH : H;
  const cx = phone ? PCX : CX;
  const cy = phone ? 104 : CY + 10;
  const orb = phone ? 120 : 172;
  return (
    <Frame width={w} height={h}>
      <Halo
        x={cx}
        y={cy}
        r={phone ? 140 : 220}
        color={me.colour.value}
        alpha={0.25}
        darkAlpha={0.4}
      />
      <Orbit
        cx={cx}
        cy={cy}
        rx={phone ? 150 : 300}
        ry={phone ? 58 : 92}
        rotate={-6}
        width={w}
        height={h}
      />
      <Orbs
        me={me}
        cx={cx}
        cy={cy}
        rx={phone ? 150 : 300}
        ry={phone ? 58 : 92}
        big={phone ? 34 : 48}
        small={phone ? 13 : 22}
      />
      <At x={cx - orb / 2} y={cy - orb / 2} style={{ zIndex: 2 }}>
        <span
          className="wl-avatar flex items-center justify-center rounded-full font-bold tracking-[-0.03em] text-white wl-ease"
          style={
            {
              width: orb,
              height: orb,
              fontSize: Math.round(orb * 0.35),
              '--wl-c': me.colour.value,
              '--wl-deep': me.colour.deep,
            } as React.CSSProperties
          }
        >
          <span className="text-optical-centre">{me.initials}</span>
        </span>
      </At>
      <At x={cx + (phone ? 40 : 70)} y={cy + (phone ? 40 : 50)} style={{ zIndex: 4 }}>
        <Cursor fill={me.colour.deep} name={me.displayName} size={phone ? 24 : 30} />
      </At>
      {me.timeLabel && !phone ? (
        <At x={cx - 250} y={cy + 150} className="flex w-[500px] justify-center">
          <span className="inline-flex h-[30px] items-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold text-slate-950 ring-1 ring-slate-900/10 dark:bg-white/[0.07] dark:text-slate-200 dark:ring-white/10">
            <span className="text-optical-centre">{me.timeLabel}</span>
          </span>
        </At>
      ) : null}
    </Frame>
  );
}

// ---------- Team and the invitation -------------------------------------------------------------------------------

const TEAM_TONES = ['#10b981', '#f59e0b', '#0ea5e9', '#ec4899'];

function TeamArt({ me, phone }: { me: ArtState; phone: boolean }) {
  const w = phone ? PW : W;
  const h = phone ? PH : H;
  const cx = phone ? PCX : CX;
  const cy = phone ? 100 : CY;
  const huddle = appGlow('livehuddle');
  const spots: [number, number][] = phone
    ? [
        [44, 64],
        [306, 50],
        [316, 170],
        [40, 186],
      ]
    : [
        [CX - 300, CY - 40],
        [CX + 250, CY - 80],
        [CX + 300, CY + 110],
        [CX - 250, CY + 150],
      ];
  const invitees = me.invitees.slice(0, 3);
  const members = [{ you: true, label: 'You' }, ...invitees.map((e) => ({ you: false, label: e }))];
  return (
    <Frame width={w} height={h}>
      <Halo x={cx} y={cy} r={phone ? 150 : 240} color={huddle} alpha={0.18} darkAlpha={0.3} />
      <Orbit
        cx={cx}
        cy={cy + 20}
        rx={phone ? 150 : 260}
        ry={phone ? 76 : 120}
        width={w}
        height={h}
      />
      {!phone ? <Orbit cx={cx} cy={cy + 20} rx={160} ry={72} width={w} height={h} faint /> : null}
      {members.map((m, k) => {
        const [x, y] = spots[k]!;
        const c = m.you ? me.colour.value : TEAM_TONES[k % TEAM_TONES.length]!;
        return (
          <Link
            key={`l${k}`}
            d={`M${cx} ${cy + 10} Q${(cx + x) / 2} ${Math.min(cy, y) - (phone ? 30 : 60)} ${x} ${y}`}
            color={tint(c, 0.8)}
            dashed={!m.you}
            width={w}
            height={h}
          />
        );
      })}
      <Prism app="livehuddle" size={phone ? 88 : 124} x={cx} y={cy + 8} />
      {!phone ? (
        <At x={cx - 120} y={cy + 78} className="flex w-[240px] justify-center">
          <StageLabel title={me.teamName || 'Your team'} sub="New team" />
        </At>
      ) : null}
      {members.map((m, k) => {
        const [x, y] = spots[k]!;
        const size = m.you ? (phone ? 52 : 68) : phone ? 40 : 52;
        const c = m.you ? me.colour.deep : TEAM_TONES[k % TEAM_TONES.length]!;
        return (
          <div key={m.label}>
            <Halo x={x} y={y} r={phone ? 34 : 50} color={c} />
            <At x={x - size / 2} y={y - size / 2}>
              <Disc size={size} fill={c} glass={!m.you}>
                {m.you ? me.initials : <MailIcon size={phone ? 16 : 20} />}
              </Disc>
            </At>
            {!phone ? (
              <At x={x - 90} y={y + size / 2 + 8} className="flex w-[180px] justify-center">
                <StageLabel title={m.label} sub={m.you ? 'Owner' : 'Sending invite'} />
              </At>
            ) : null}
          </div>
        );
      })}
    </Frame>
  );
}

const CREW = [
  { ini: 'A', fill: '#b45309' },
  { ini: 'B', fill: '#047857' },
  { ini: 'C', fill: '#0369a1' },
  { ini: 'D', fill: '#be185d' },
  { ini: 'E', fill: '#4338ca' },
];

function InvitedArt({ me, phone }: { me: ArtState; phone: boolean }) {
  const inv = me.invitation;
  const w = phone ? PW : W;
  const h = phone ? PH : H;
  const cx = phone ? PCX : CX;
  const cy = phone ? 96 : CY;
  const spots: [number, number][] = phone
    ? [
        [50, 80],
        [104, 24],
        [246, 24],
        [300, 80],
        [276, 176],
      ]
    : [
        [CX - 300, CY - 20],
        [CX - 190, CY - 120],
        [CX + 190, CY - 120],
        [CX + 300, CY - 10],
        [CX + 220, CY + 140],
      ];
  const crew = CREW.slice(0, Math.max(1, Math.min(5, (inv?.memberCount ?? 3) - 0)));
  const you: [number, number] = phone ? [74, 186] : [CX - 240, CY + 150];
  const joined = inv?.joined ?? false;
  return (
    <Frame width={w} height={h}>
      <Halo
        x={cx}
        y={cy}
        r={phone ? 150 : 250}
        color={appGlow('livehuddle')}
        alpha={0.18}
        darkAlpha={0.32}
      />
      <Orbit
        cx={cx}
        cy={cy + 20}
        rx={phone ? 150 : 300}
        ry={phone ? 70 : 130}
        width={w}
        height={h}
      />
      {crew.map((c, k) => (
        <Link
          key={`l${k}`}
          d={`M${cx} ${cy + 10} L${spots[k]![0]} ${spots[k]![1]}`}
          color={tint(c.fill, 0.55)}
          width={w}
          height={h}
          strokeWidth={1.2}
        />
      ))}
      <Link
        d={`M${you[0]} ${you[1]} Q${cx - (phone ? 60 : 140)} ${cy + (phone ? 90 : 160)} ${cx - 30} ${cy + 40}`}
        color={me.colour.value}
        dashed={!joined}
        width={w}
        height={h}
        strokeWidth={2}
      />
      <Prism app="livehuddle" size={phone ? 88 : 124} x={cx} y={cy + 8} />
      {!phone && inv ? (
        <At x={cx - 140} y={cy + 78} className="flex w-[280px] justify-center">
          <StageLabel
            title={inv.teamName}
            sub={`${inv.memberCount} ${inv.memberCount === 1 ? 'member' : 'members'}`}
          />
        </At>
      ) : null}
      {crew.map((c, k) => (
        <div key={k}>
          <Halo x={spots[k]![0]} y={spots[k]![1]} r={phone ? 30 : 46} color={c.fill} alpha={0.4} />
          <At x={spots[k]![0] - (phone ? 18 : 26)} y={spots[k]![1] - (phone ? 18 : 26)}>
            <Disc size={phone ? 36 : 52} fill={c.fill}>
              <span className="size-2 rounded-full bg-white/80" />
            </Disc>
          </At>
        </div>
      ))}
      {!phone && inv ? (
        <At x={spots[0]![0] - 70} y={spots[0]![1] + 34} className="flex w-[140px] justify-center">
          <StageLabel title={inv.inviter} sub="invited you" />
        </At>
      ) : null}
      <Halo x={you[0]} y={you[1]} r={phone ? 40 : 60} color={me.colour.value} alpha={0.5} />
      <At x={you[0] - (phone ? 26 : 34)} y={you[1] - (phone ? 26 : 34)}>
        <Disc size={phone ? 52 : 68} fill={me.colour.deep}>
          {me.initials}
        </Disc>
      </At>
      <At x={you[0] - 60} y={you[1] + (phone ? 30 : 42)} className="flex w-[120px] justify-center">
        <StageLabel title="You" sub={joined ? 'joined' : 'arriving'} />
      </At>
    </Frame>
  );
}

// ---------- Connect -----------------------------------------------------------------------------------------------

function ConnectArt({ me, phone }: { me: ArtState; phone: boolean }) {
  const w = phone ? PW : W;
  const h = phone ? PH : H;
  const cx = phone ? PCX : CX;
  const cy = phone ? 92 : CY;
  const sats = [
    {
      key: 'drive',
      at: phone ? ([56, 168] as const) : ([CX - 330, CY + 50] as const),
      glyph: <DriveMark size={phone ? 26 : 34} />,
      title: 'Google Drive',
      sub: 'Mirror all your work',
      color: '#0ea5e9',
      lit: me.connect.drive,
    },
    {
      key: 'google',
      at: phone ? ([294, 168] as const) : ([CX + 300, CY - 40] as const),
      glyph: <GoogleMark size={phone ? 24 : 32} />,
      title: 'Google sign-in',
      sub: 'One-click sign-in',
      color: '#4285f4',
      lit: me.connect.google,
    },
    {
      key: 'push',
      at: phone ? ([PCX, 206] as const) : ([CX + 170, CY + 140] as const),
      glyph: <BellIcon size={phone ? 22 : 28} className="text-violet-700 dark:text-violet-300" />,
      title: 'Notifications',
      sub: 'Mentions and replies',
      color: '#8b5cf6',
      lit: me.connect.push,
    },
  ];
  const size = phone ? 60 : 80;
  const beams: BeamSpec[] = sats
    .filter((s) => s.lit)
    .map((s) => ({ x0: cx, y0: cy + 10, x1: s.at[0], y1: s.at[1], color: s.color, w0: 3, w1: 22 }));
  return (
    <Frame width={w} height={h}>
      <Halo x={cx} y={cy + 10} r={phone ? 130 : 220} color="#0ea5e9" alpha={0.2} darkAlpha={0.32} />
      <Orbit
        cx={cx}
        cy={cy + 20}
        rx={phone ? 140 : 330}
        ry={phone ? 72 : 110}
        rotate={-8}
        width={w}
        height={h}
      />
      {!phone ? (
        <Orbit cx={cx} cy={cy + 20} rx={210} ry={70} rotate={10} width={w} height={h} faint />
      ) : null}
      <Beams id={phone ? 'wl-connect-p' : 'wl-connect'} beams={beams} width={w} height={h} />
      <Prism app={null} size={phone ? 104 : 160} x={cx} y={cy - 8} />
      {sats.map((s) => (
        <div key={s.key}>
          <At x={s.at[0] - size / 2} y={s.at[1] - size / 2}>
            <Satellite size={size} color={s.color} lit={s.lit}>
              {s.glyph}
            </Satellite>
          </At>
          {!phone ? (
            <At x={s.at[0] - 80} y={s.at[1] + size / 2 + 8} className="flex w-40 justify-center">
              <StageLabel title={s.title} sub={s.sub} />
            </At>
          ) : null}
        </div>
      ))}
    </Frame>
  );
}

// ---------- Your AI -----------------------------------------------------------------------------------------------

function AiArt({ me, phone }: { me: ArtState; phone: boolean }) {
  const w = phone ? PW : W;
  const h = phone ? PH : H;
  const cx = phone ? PCX : CX;
  const cy = phone ? 76 : CY;
  const own = me.ai.own;
  const lime = { light: '#65a30d', dark: '#a3e635' };
  const amber = { light: '#d97706', dark: '#f59e0b' };
  const grey = { light: '#94a3b8', dark: '#94a3b8' };
  const side = phone ? 112 : 320;
  const drop = phone ? 92 : 90;
  const size = phone ? 76 : 120;
  const beams: BeamSpec[] = [
    {
      x0: cx - 20,
      y0: cy + 20,
      x1: cx - side + (phone ? 10 : 20),
      y1: cy + drop,
      color: own ? grey : lime,
      w0: 4,
      w1: phone ? 34 : 70,
      opacity: own ? 0.15 : 0.5,
      darkOpacity: own ? 0.2 : 0.65,
    },
    {
      x0: cx + 20,
      y0: cy + 20,
      x1: cx + side - (phone ? 10 : 20),
      y1: cy + drop,
      color: own ? amber : grey,
      w0: 4,
      w1: phone ? 34 : 70,
      opacity: own ? 0.5 : 0.15,
      darkOpacity: own ? 0.65 : 0.2,
    },
  ];
  const sats = [
    {
      x: cx - side,
      icon: <SparkIcon size={phone ? 28 : 40} strokeWidth={1.8} />,
      color: '#84cc16',
      on: !own,
      title: 'Built-in AI',
      sub: 'Included · daily allowance',
    },
    {
      x: cx + side,
      icon: <KeyIcon size={phone ? 28 : 40} strokeWidth={1.8} />,
      color: '#f59e0b',
      on: own,
      title: 'Your own key',
      sub: 'Anthropic or OpenAI',
    },
  ];
  return (
    <Frame width={w} height={h}>
      <Halo
        x={cx}
        y={cy}
        r={phone ? 120 : 200}
        color={{ light: '#65a30d', dark: '#84cc16' }}
        alpha={0.16}
        darkAlpha={0.25}
      />
      <Beams id={phone ? 'wl-ai-p' : 'wl-ai'} beams={beams} width={w} height={h} />
      <Prism app={null} size={phone ? 92 : 140} x={cx} y={cy - 10} />
      {sats.map((s) => (
        <div key={s.title}>
          <At x={s.x - size / 2} y={cy + drop - size / 2 + (phone ? 4 : 0)}>
            <Satellite size={size} color={s.color} lit={s.on}>
              <span
                className={
                  s.on
                    ? s.color === '#84cc16'
                      ? 'text-lime-700 dark:text-lime-300'
                      : 'text-amber-700 dark:text-amber-300'
                    : 'text-slate-400 dark:text-slate-500'
                }
              >
                {s.icon}
              </span>
            </Satellite>
          </At>
          {!phone ? (
            <At
              x={s.x - 100}
              y={cy + drop + size / 2 + 12}
              className="flex w-[200px] justify-center"
            >
              <StageLabel title={s.title} sub={s.sub} />
            </At>
          ) : null}
        </div>
      ))}
      {me.ai.saved ? (
        <At x={cx + side + size / 2 - 14} y={cy + drop - size / 2 - 6}>
          <span className="flex size-7 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg dark:bg-emerald-500">
            <LockIcon size={15} strokeWidth={2.2} />
          </span>
        </At>
      ) : null}
    </Frame>
  );
}

// ---------- Assistant and CLI -------------------------------------------------------------------------------------

const MCP_APPS: readonly BrandApp[] = [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'liveknowledge',
];

function ChatCard({ ok, compact }: { ok: boolean; compact: boolean }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-[0_0_0_1px_rgba(15,23,42,0.08),0_24px_64px_-24px_rgba(15,23,42,0.35)] dark:bg-[#151a24] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_30px_80px_-30px_rgba(0,0,0,0.9)]">
      <div className="flex h-[38px] shrink-0 items-center gap-2 border-b border-slate-900/[0.08] px-3.5 text-[13px] font-semibold text-slate-950 dark:border-white/[0.08] dark:text-slate-50">
        <span className="flex size-[22px] items-center justify-center rounded-[7px] bg-[#d97757] text-white">
          <SparkIcon size={14} strokeWidth={2} />
        </span>
        Your assistant
        <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400">
          <Prism app={null} size={14} />
          liveworkspace
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 overflow-hidden p-3.5 text-[13px] leading-[1.45] text-slate-950 dark:text-slate-100">
        {ok ? (
          <>
            <p className="max-w-[86%] self-end rounded-[16px_16px_4px_16px] bg-slate-100 px-3.5 py-2.5 dark:bg-[#232b3a]">
              Map our sign-up flow as a diagram.
            </p>
            <div className="flex flex-col gap-1.5 rounded-xl border border-slate-900/[0.08] px-3 py-2.5 font-mono text-xs text-slate-600 dark:border-white/[0.08] dark:text-slate-400">
              <span className="flex items-center gap-2">
                <Prism app="livediagram" size={16} />
                liveworkspace · create_item
                <span className="ml-auto text-emerald-700 dark:text-emerald-400">done</span>
              </span>
            </div>
            <p>
              Done. <b>Sign-up flow</b> is in livediagram with 6 steps.
            </p>
          </>
        ) : (
          <>
            <p>
              Add liveworkspace as a connector and I can make and change your diagrams, plans,
              documents, designs and knowledgebases.
            </p>
            {compact ? null : (
              <p className="rounded-xl border-[1.5px] border-dashed border-slate-300 px-3 py-2.5 font-mono text-xs text-slate-600 dark:border-white/20 dark:text-slate-400">
                Settings › Connectors › Add custom connector
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function TerminalCard({ ok, compact }: { ok: boolean; compact: boolean }) {
  const prompt = (
    <>
      <span className="text-sky-300">~</span> <span className="text-violet-300">$</span>{' '}
    </>
  );
  const lines = ok
    ? [
        <>
          {prompt}
          <span className="text-slate-100">liveworkspace auth login</span>
        </>,
        <>
          <span className="text-emerald-400">✓</span>{' '}
          <span className="text-slate-100">Signed in</span>
        </>,
        <>
          {prompt}
          <span className="text-slate-100">liveworkspace find &quot;launch&quot;</span>
        </>,
        <>
          <span className="text-sky-300">diagram:</span>{' '}
          <span className="text-slate-300">Launch flow</span>
        </>,
      ]
    : [
        ...(compact
          ? []
          : [
              <>
                {prompt}
                <span className="text-slate-100">npm i -g liveworkspace</span>
              </>,
              <span className="text-slate-500">added 1 package in 2s</span>,
            ]),
        <>
          {prompt}
          <span className="text-slate-100">liveworkspace auth login</span>
        </>,
        <span className="text-slate-400">Waiting for you to approve in the browser…</span>,
      ];
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[14px] bg-[#0a0f1a] shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_30px_60px_-24px_rgba(2,6,23,0.7)]">
      <div className="flex h-[34px] shrink-0 items-center gap-[7px] border-b border-white/[0.06] bg-[#0d1320] px-3">
        <span className="size-[11px] rounded-full bg-[#f87171]" />
        <span className="size-[11px] rounded-full bg-[#fbbf24]" />
        <span className="size-[11px] rounded-full bg-[#34d399]" />
        <span className="mr-10 flex-1 text-center text-xs font-medium text-slate-400">
          Terminal
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-[5px] overflow-hidden px-4 py-3.5 font-mono text-[12.5px] leading-[1.45]">
        {lines.map((line, i) => (
          <div key={i} className="truncate">
            {line}
          </div>
        ))}
        <span className="inline-block h-[15px] w-2 bg-slate-200 motion-safe:animate-pulse" />
      </div>
    </div>
  );
}

function ToolsArt({ me }: { me: ArtState }) {
  const { mcp, cli } = me.tools;
  const any = mcp || cli;
  const beams: BeamSpec[] = [
    {
      x0: CX - 260,
      y0: CY + 20,
      x1: CX - 30,
      y1: CY + 40,
      color: '#d97757',
      w0: 30,
      w1: 4,
      opacity: mcp ? 0.5 : 0.1,
      darkOpacity: mcp ? 0.55 : 0.12,
    },
    {
      x0: CX + 260,
      y0: CY + 20,
      x1: CX + 30,
      y1: CY + 40,
      color: '#34d399',
      w0: 30,
      w1: 4,
      opacity: cli ? 0.5 : 0.1,
      darkOpacity: cli ? 0.55 : 0.12,
    },
    ...(any
      ? MCP_APPS.map((app, k): BeamSpec => ({
          x0: CX,
          y0: CY + 70,
          x1: CX - 120 + k * 60,
          y1: CY + 150,
          color: appGlow(app),
          w0: 2,
          w1: 14,
          opacity: 0.5,
          darkOpacity: 0.6,
          order: k,
        }))
      : []),
  ];
  return (
    <Frame width={W} height={H}>
      <Halo
        x={CX}
        y={CY + 40}
        r={230}
        color={any ? '#34d399' : '#64748b'}
        alpha={0.18}
        darkAlpha={0.3}
      />
      <Beams id="wl-tools" beams={beams} width={W} height={H} sweep={any} />
      <At
        x={-40}
        y={10}
        className="h-[300px] w-[330px]"
        style={{ transform: 'perspective(1200px) rotateY(16deg)', transformOrigin: 'right center' }}
      >
        <ChatCard ok={mcp} compact={false} />
      </At>
      <At
        x={W - 290}
        y={10}
        className="h-[300px] w-[330px]"
        style={{ transform: 'perspective(1200px) rotateY(-16deg)', transformOrigin: 'left center' }}
      >
        <TerminalCard ok={cli} compact={false} />
      </At>
      <Prism app={null} size={128} x={CX} y={CY + 14} />
      {MCP_APPS.map((app, k) => {
        const x = CX - 120 + k * 60;
        return (
          <div key={app} style={{ opacity: any ? 1 : 0.45 }} className="wl-ease">
            {any ? <Halo x={x} y={CY + 164} r={30} color={appGlow(app)} alpha={0.4} /> : null}
            <At x={x - 25} y={CY + 150} className="flex w-[50px] flex-col items-center gap-1.5">
              <Prism app={app} size={40} />
              <span className="text-[11px] font-semibold leading-none text-slate-600 dark:text-slate-300">
                {word(app)}
              </span>
            </At>
          </div>
        );
      })}
    </Frame>
  );
}

/** The phone's Assistant and CLI: the chat and the terminal stacked at full width, each readable, nothing cut off. */
function ToolsPhone({ me }: { me: ArtState }) {
  return (
    <div aria-hidden className="flex w-full flex-col gap-3">
      <ChatCard ok={me.tools.mcp} compact />
      <TerminalCard ok={me.tools.cli} compact />
    </div>
  );
}

// ---------- Start -------------------------------------------------------------------------------------------------

function StartArt({ me, phone }: { me: ArtState; phone: boolean }) {
  const chosen = me.start.app;
  if (phone) {
    const others = WELCOME_APPS.filter((a) => a !== chosen);
    return (
      <Frame width={PW} height={PH}>
        <Halo x={PCX} y={84} r={120} color={appGlow(chosen)} alpha={0.3} darkAlpha={0.45} />
        <Prism app={chosen} size={112} x={PCX} y={74} className="wl-rise" />
        <At x={PCX - 120} y={140} className="flex w-[240px] justify-center">
          <StageLabel title={me.start.label} sub={chosen} />
        </At>
        {others.map((app, k) => (
          <Prism
            key={app}
            app={app}
            size={34}
            x={PCX - 120 + k * 60}
            y={214}
            className="opacity-70"
          />
        ))}
      </Frame>
    );
  }
  const xs = [70, 240, 410, 590, 760, 930];
  return (
    <Frame width={W} height={H}>
      {WELCOME_APPS.map((app, k) => {
        const x = xs[k]!;
        const picked = app === chosen;
        const size = picked ? 120 : 84;
        const y = picked ? CY - 30 : CY + 30;
        return (
          <div key={app} className="wl-ease">
            <Halo
              x={x}
              y={y + size / 2}
              r={picked ? 90 : 60}
              color={appGlow(app)}
              alpha={picked ? 0.45 : 0.22}
            />
            {picked ? (
              <Beams
                id={`wl-start-${app}`}
                beams={[
                  {
                    x0: x,
                    y0: y + size + 10,
                    x1: x,
                    y1: H,
                    color: appGlow(app),
                    w0: 30,
                    w1: 60,
                    opacity: 0.3,
                    darkOpacity: 0.35,
                  },
                ]}
                width={W}
                height={H}
              />
            ) : null}
            <Prism app={app} size={size} x={x} y={y + size / 2} />
            <At x={x - 80} y={y + size + 14} className="flex w-40 justify-center">
              <StageLabel title={startLabelFor(app)} sub={app} />
            </At>
          </div>
        );
      })}
      <At x={xs[WELCOME_APPS.indexOf(chosen)]! + 36} y={CY + 14}>
        <Cursor fill={me.colour.deep} size={24} />
      </At>
    </Frame>
  );
}

/** The starting point each app offers on the Start step: its Home hero's first kind of work. */
export const START_KINDS: Record<BrandApp, { label: string; kind: string }> = {
  livediagram: { label: 'Flowchart', kind: 'flowchart' },
  liveplanner: { label: 'Board', kind: 'board' },
  livedocuments: { label: 'Slide Deck', kind: 'slide-deck' },
  livedesign: { label: 'Logo', kind: 'logo' },
  livehuddle: { label: 'Virtual Office', kind: 'virtual-office' },
  liveknowledge: { label: 'Company Wiki', kind: 'company-knowledgebase' },
};

export const startLabelFor = (app: BrandApp) => START_KINDS[app].label;

// ---------- The stage ---------------------------------------------------------------------------------------------

/** The screen's picture: the desktop's stage, or the phone's own. */
export function StageArt({ screen, me, phone }: { screen: Screen; me: ArtState; phone: boolean }) {
  switch (screen) {
    case 'welcome':
      return phone ? <WelcomePhone /> : <WelcomeArt />;
    case 'you':
      return <YouArt me={me} phone={phone} />;
    case 'team':
      return <TeamArt me={me} phone={phone} />;
    case 'invited':
      return <InvitedArt me={me} phone={phone} />;
    case 'connect':
      return <ConnectArt me={me} phone={phone} />;
    case 'ai':
      return <AiArt me={me} phone={phone} />;
    case 'tools':
      return phone ? <ToolsPhone me={me} /> : <ToolsArt me={me} />;
    case 'start':
      return <StartArt me={me} phone={phone} />;
    case 'finish':
      return <FinishArt me={me} phone={phone} />;
  }
}
