'use client';

// Team and the invitation: the team's prism with its people orbiting it, a line to each (dashed while an invitation
// waits), or the team waiting for the person, who orbits with them. People, not choices, so none of it is a button.
// Part of the welcome's stage (../art.tsx).

import { MailIcon } from '../icons';
import {
  appGlow,
  At,
  Disc,
  FollowLink,
  Halo,
  Orbit,
  Prism,
  StageLabel,
  tint,
} from '../stage-parts';
import { type ArtState, W, H, CX, CY, PW, PH, PCX, Frame } from './frame';
import { OrbitField, Orbiter, type Hub, type Ring } from './orbit';

const TEAM_TONES = ['#10b981', '#f59e0b', '#0ea5e9', '#ec4899'];

/** Where the team's people start on the ring: you, then up to three invited. */
export const TEAM_SLOTS = [190, 315, 30, 115] as const;
export const TEAM_LAP_S = 72;

export function TeamArt({ me, phone }: { me: ArtState; phone: boolean }) {
  const w = phone ? PW : W;
  const h = phone ? PH : H;
  const cx = phone ? PCX : CX;
  const cy = phone ? 100 : CY;
  const huddle = appGlow('livehuddle');
  const ring: Ring = {
    cx,
    cy: cy + 20,
    rx: phone ? 140 : 280,
    ry: phone ? 74 : 124,
    lap: TEAM_LAP_S,
    dir: 1,
  };
  const prism = phone ? 88 : 124;
  const hub: Hub = { x: cx, y: cy + 8, half: prism / 2 };
  const invitees = me.invitees.slice(0, 3);
  const members = [{ you: true, label: 'You' }, ...invitees.map((e) => ({ you: false, label: e }))];
  return (
    <OrbitField phone={phone}>
      <Frame width={w} height={h}>
        <Halo x={cx} y={cy} r={phone ? 150 : 240} color={huddle} alpha={0.18} darkAlpha={0.3} />
        <Orbit cx={ring.cx} cy={ring.cy} rx={ring.rx} ry={ring.ry} width={w} height={h} />
        {!phone ? <Orbit cx={cx} cy={cy + 20} rx={160} ry={72} width={w} height={h} faint /> : null}
        {members.map((m, k) => {
          const c = m.you ? me.colour.value : TEAM_TONES[k % TEAM_TONES.length]!;
          return (
            <FollowLink
              key={`l${m.label}`}
              ring={ring}
              angle={TEAM_SLOTS[k]!}
              x0={cx}
              y0={cy + 10}
              lift={phone ? 30 : 60}
              color={tint(c, 0.8)}
              dashed={!m.you}
              width={w}
              height={h}
            />
          );
        })}
        <At x={cx - prism / 2} y={cy + 8 - prism / 2} style={{ zIndex: 2 }}>
          <Prism app="livehuddle" size={prism} />
        </At>
        {!phone ? (
          <At
            x={cx - 120}
            y={cy + 78}
            className="flex w-[240px] justify-center"
            style={{ zIndex: 2 }}
          >
            <StageLabel title={me.teamName || 'Your team'} sub="New team" />
          </At>
        ) : null}
        {members.map((m, k) => {
          const size = m.you ? (phone ? 52 : 68) : phone ? 40 : 52;
          const c = m.you ? me.colour.deep : TEAM_TONES[k % TEAM_TONES.length]!;
          return (
            <Orbiter
              key={m.label}
              ring={ring}
              angle={TEAM_SLOTS[k]!}
              hub={hub}
              label={
                phone ? undefined : (
                  <At x={-90} y={size / 2 + 8} className="flex w-[180px] justify-center">
                    <StageLabel title={m.label} sub={m.you ? 'Owner' : 'Sending invite'} />
                  </At>
                )
              }
            >
              <Halo x={0} y={0} r={phone ? 34 : 50} color={c} />
              <At x={-size / 2} y={-size / 2} className={m.you ? '' : 'wl-pop'}>
                <Disc size={size} fill={c} glass={!m.you}>
                  {m.you ? me.initials : <MailIcon size={phone ? 16 : 20} />}
                </Disc>
              </At>
            </Orbiter>
          );
        })}
      </Frame>
    </OrbitField>
  );
}

const CREW = [
  { ini: 'A', fill: '#b45309' },
  { ini: 'B', fill: '#047857' },
  { ini: 'C', fill: '#0369a1' },
  { ini: 'D', fill: '#be185d' },
  { ini: 'E', fill: '#4338ca' },
];

/** The team's people on the invitation's ring, and the person arriving among them. */
export const CREW_SLOTS = [190, 235, 305, 350, 40] as const;
export const YOU_SLOT = 135;
export const INVITED_LAP_S = 80;

export function InvitedArt({ me, phone }: { me: ArtState; phone: boolean }) {
  const inv = me.invitation;
  const w = phone ? PW : W;
  const h = phone ? PH : H;
  const cx = phone ? PCX : CX;
  const cy = phone ? 96 : CY;
  const ring: Ring = {
    cx,
    cy: cy + 20,
    rx: phone ? 150 : 300,
    ry: phone ? 70 : 130,
    lap: INVITED_LAP_S,
    dir: -1,
  };
  const prism = phone ? 88 : 124;
  const hub: Hub = { x: cx, y: cy + 8, half: prism / 2 };
  const crew = CREW.slice(0, Math.max(1, Math.min(5, inv?.memberCount ?? 3)));
  const joined = inv?.joined ?? false;
  const disc = phone ? 36 : 52;
  const you = phone ? 52 : 68;
  return (
    <OrbitField phone={phone}>
      <Frame width={w} height={h}>
        <Halo
          x={cx}
          y={cy}
          r={phone ? 150 : 250}
          color={appGlow('livehuddle')}
          alpha={0.18}
          darkAlpha={0.32}
        />
        <Orbit cx={ring.cx} cy={ring.cy} rx={ring.rx} ry={ring.ry} width={w} height={h} />
        {crew.map((c, k) => (
          <FollowLink
            key={`l${k}`}
            ring={ring}
            angle={CREW_SLOTS[k]!}
            x0={cx}
            y0={cy + 10}
            lift={0}
            color={tint(c.fill, 0.55)}
            width={w}
            height={h}
            strokeWidth={1.2}
          />
        ))}
        <FollowLink
          ring={ring}
          angle={YOU_SLOT}
          x0={cx}
          y0={cy + 30}
          lift={phone ? -40 : -80}
          color={me.colour.value}
          dashed={!joined}
          width={w}
          height={h}
          strokeWidth={2}
        />
        <At x={cx - prism / 2} y={cy + 8 - prism / 2} style={{ zIndex: 2 }}>
          <Prism app="livehuddle" size={prism} />
        </At>
        {!phone && inv ? (
          <At
            x={cx - 140}
            y={cy + 78}
            className="flex w-[280px] justify-center"
            style={{ zIndex: 2 }}
          >
            <StageLabel
              title={inv.teamName}
              sub={`${inv.memberCount} ${inv.memberCount === 1 ? 'member' : 'members'}`}
            />
          </At>
        ) : null}
        {crew.map((c, k) => (
          <Orbiter
            key={k}
            ring={ring}
            angle={CREW_SLOTS[k]!}
            hub={hub}
            label={
              k === 0 && !phone && inv ? (
                <At x={-70} y={disc / 2 + 8} className="flex w-[140px] justify-center">
                  <StageLabel title={inv.inviter} sub="invited you" />
                </At>
              ) : undefined
            }
          >
            <Halo x={0} y={0} r={phone ? 30 : 46} color={c.fill} alpha={0.4} />
            <At x={-disc / 2} y={-disc / 2}>
              <Disc size={disc} fill={c.fill}>
                <span className="size-2 rounded-full bg-white/80" />
              </Disc>
            </At>
          </Orbiter>
        ))}
        <Orbiter
          ring={ring}
          angle={YOU_SLOT}
          hub={hub}
          label={
            <At x={-60} y={you / 2 + 6} className="flex w-[120px] justify-center">
              <StageLabel title="You" sub={joined ? 'joined' : 'arriving'} />
            </At>
          }
        >
          <Halo x={0} y={0} r={phone ? 40 : 60} color={me.colour.value} alpha={0.5} />
          <At x={-you / 2} y={-you / 2}>
            <Disc size={you} fill={me.colour.deep}>
              {me.initials}
            </Disc>
          </At>
        </Orbiter>
      </Frame>
    </OrbitField>
  );
}
