'use client';

// Team and the invitation: the team's prism with its people, or the team waiting for the person. Part of the welcome's
// stage (../art.tsx).

import { MailIcon } from '../icons';
import { appGlow, At, Disc, Halo, Link, Orbit, Prism, StageLabel, tint } from '../stage-parts';
import { type ArtState, W, H, CX, CY, PW, PH, PCX, Frame } from './frame';

const TEAM_TONES = ['#10b981', '#f59e0b', '#0ea5e9', '#ec4899'];

export function TeamArt({ me, phone }: { me: ArtState; phone: boolean }) {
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

export function InvitedArt({ me, phone }: { me: ArtState; phone: boolean }) {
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
