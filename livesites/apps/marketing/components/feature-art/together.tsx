// Live presence on a site (docs/specs/019-marketing/marketing-site.md "Feature category pages"), livesites's own card
// beside the collaboration cards it shares with livedesign (@liveworkspace/marketing-site's feature-art/together).
// Same stage and 6s timeline; it settles to its finished frame under reduced motion.

import { YOU_ROSE as YOU } from '@liveworkspace/marketing-site/lib/art-tokens';
import {
  ALEX,
  AWAY,
  Avatar,
  JORDAN,
  MUTED,
  Panel,
  SAM,
  Scene,
  TEXT,
  at,
} from '@liveworkspace/marketing-site/components/feature-art/canvas-parts';
import { Status } from '@liveworkspace/marketing-site/components/feature-art/together';

const IDLE = '#94a3b8';

/** Live presence: who is in the site, at the top right beside Share and Publish, each with a status ring. */
export function PresenceArt() {
  return (
    <Scene>
      <Panel x={50} y={22} w={200} h={38} />
      {/* You, Sam, Jordan arriving, and Alex stepping away; then someone left idle. */}
      <Avatar cx={68} cy={41} r={7} color={YOU} initials="TM" />
      <Avatar cx={84} cy={41} r={7} color={SAM} initials="S" />
      <Status cx={89} cy={46} color={SAM} />
      <Avatar cx={100} cy={41} r={7} color={ALEX} initials="A" />
      <Status cx={105} cy={46} color={SAM} className="fa-a-out" style={at(0.6)} />
      <Status cx={105} cy={46} color={AWAY} className="fa-a-late" style={at(0.6)} />
      <Avatar cx={116} cy={41} r={7} color="#64748b" initials="R" />
      <Status cx={121} cy={46} color={IDLE} />
      <g className="fa-a-pop" style={at(0.8)}>
        <Avatar cx={132} cy={41} r={7} color={JORDAN} initials="JR" />
        <Status cx={137} cy={46} color={SAM} />
      </g>
      <text className={TEXT} x={168} y={44} fontSize="7" fontWeight="600">
        Share
      </text>
      <rect className="fill-brand-600" x={196} y={31} width={46} height={20} rx={10} />
      <text x={219} y={44} fontSize="7" fontWeight="700" textAnchor="middle" fill="#ffffff">
        Publish
      </text>
      {/* The legend. */}
      {(
        [
          [106, SAM, 'Online'],
          [146, AWAY, 'Away'],
          [180, IDLE, 'Idle'],
        ] as const
      ).map(([x, c, label]) => (
        <g key={label}>
          <circle cx={x} cy="76" r="2.6" fill={c} />
          <text className={MUTED} x={x + 6} y="78.4" fontSize="6.5" fontWeight="600">
            {label}
          </text>
        </g>
      ))}
    </Scene>
  );
}
