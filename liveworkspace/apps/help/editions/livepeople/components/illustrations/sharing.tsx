import { Scene } from '@liveworkspace/help-site/art/primitives';
import { Btn, Card, GOLD, INK, Lines, Mark, Pill, Portrait, T, Who } from './kit';

// The figures of who sees a file and what leaves it: the roles, the warning before a file is shared, the doors out,
// a rule, and what an assistant adds.

export function RolesScene() {
  const roles = ['Owner', 'Editor', 'Participant', 'Viewer'];
  const rows: [string, boolean[]][] = [
    ['Read everything', [true, true, true, true]],
    ['Add a comment', [true, true, true, false]],
    ['Tick their own action', [true, true, true, false]],
    ['Change records and reviews', [true, true, false, false]],
    ['Share and delete', [true, false, false, false]],
  ];
  return (
    <Scene w={420} h={184}>
      <Card x={12} y={10} w={396} h={164} r={12}>
        {roles.map((role, i) => (
          <T key={role} x={186 + i * 64} y={27} size={8.8} bold anchor="middle">
            {role}
          </T>
        ))}
        {rows.map(([what, can], i) => (
          <g key={what}>
            <path d={`M12 ${40 + i * 27} H408`} className="stroke-slate-200" strokeWidth={0.75} />
            <T x={26} y={54 + i * 27} size={8.6}>
              {what}
            </T>
            {can.map((yes, c) =>
              yes ? (
                <g key={c}>
                  <circle cx={186 + c * 64} cy={53.5 + i * 27} r={7} style={{ fill: GOLD }} />
                  <path
                    d={`M${182.8 + c * 64} ${53.8 + i * 27} l2.3 2.4 l4 -4.8`}
                    className="fill-none"
                    style={{ stroke: INK }}
                    strokeWidth={1.4}
                    strokeLinecap="round"
                  />
                </g>
              ) : (
                <path
                  key={c}
                  d={`M${182 + c * 64} ${53.5 + i * 27} h8`}
                  className="stroke-slate-400"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                />
              ),
            )}
          </g>
        ))}
      </Card>
    </Scene>
  );
}

export function BeforeSharingScene() {
  return (
    <Scene w={420} h={166}>
      <Card x={58} y={14} w={304} h={138} r={12} lift>
        <Portrait x={74} y={30} size={34} />
        <T x={118} y={41} size={11} bold>
          Priya Nair
        </T>
        <T x={118} y={55} size={8.2} tone="muted">
          To the Storefront team
        </T>
        <rect
          x={74}
          y={74}
          width={272}
          height={34}
          rx={7}
          className="fill-amber-50 stroke-amber-200"
          strokeWidth={0.75}
        />
        <T x={86} y={86} size={8.8} bold>
          All 46 records become visible
        </T>
        <T x={86} y={98} size={8}>
          To everyone in Storefront, 8 people
        </T>
        <rect
          x={210}
          y={120}
          width={62}
          height={20}
          rx={6}
          className="fill-white stroke-slate-300"
          strokeWidth={0.75}
        />
        <Lines x={226} y={128} widths={[30]} />
        <rect x={280} y={120} width={66} height={20} rx={6} style={{ fill: GOLD }} />
        <rect x={297} y={128} width={32} height={3.5} rx={1.75} style={{ fill: INK }} />
      </Card>
    </Scene>
  );
}

export function PrivacyScene() {
  const doors = [
    ['Search', 'The name, a count and a date'],
    ['Notifications', 'An action, to the one it is for'],
    ['Link previews', 'A plain card, no name'],
    ['AI', 'What a button says it sends'],
    ['Ask and the Community', 'Nothing'],
  ];
  return (
    <Scene w={420} h={184}>
      <Card x={14} y={40} w={120} h={104} r={12} gold>
        <Portrait x={57} y={52} size={34} />
        <T x={74} y={98} size={9.6} bold anchor="middle">
          Priya Nair
        </T>
        <Pill x={50} y={116} label="PRIVATE" tone="green" size={6.8} />
        <Lines x={46} y={130} widths={[56]} />
      </Card>
      {doors.map(([door, what], i) => {
        const y = 12 + i * 33;
        const shut = what === 'Nothing';
        return (
          <g key={door}>
            <path
              d={`M136 92 C166 92 160 ${y + 13} 188 ${y + 13}`}
              className={shut ? 'fill-none stroke-slate-300' : 'fill-none stroke-brand-600'}
              strokeDasharray={shut ? '3 3' : undefined}
              strokeWidth={1.2}
            />
            <Card x={188} y={y} w={220} h={27}>
              <T x={200} y={y + 9.5} size={8.4} bold>
                {door}
              </T>
              <T x={200} y={y + 19.5} size={7.6} tone="muted">
                {what}
              </T>
              {shut ? (
                <g className="fill-none stroke-slate-500" strokeWidth={1.2}>
                  <rect x={388} y={y + 12} width={10} height={8} rx={2} />
                  <path d={`M390 ${y + 12} v-2.4 a3 3 0 0 1 6 0 v2.4`} />
                </g>
              ) : null}
            </Card>
          </g>
        );
      })}
    </Scene>
  );
}

export function RuleScene() {
  const starts = [
    'Catchup Finished',
    'Performance Added',
    'Action Agreed',
    'Action Overdue',
    'Day Before a Catchup',
    'Review Period Ends',
  ];
  return (
    <Scene w={420} h={176}>
      <T x={16} y={18} size={9} bold>
        When
      </T>
      {starts.map((s, i) => (
        <g key={s}>
          <Card x={14} y={27 + i * 24} w={178} h={20} gold={i === 0}>
            <T x={26} y={37.4 + i * 24} size={8.4} bold={i === 0}>
              {s}
            </T>
          </Card>
        </g>
      ))}
      <path
        d="M196 37 H226 M220 32 L226 37 L220 42"
        className="fill-none stroke-brand-700"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <T x={236} y={18} size={9} bold>
        Then
      </T>
      <Card x={234} y={27} w={172} h={76} gold>
        <T x={248} y={43} size={9.4} bold>
          Email Them a Summary
        </T>
        <Lines x={248} y={54} widths={[134, 118]} />
        <Btn x={248} y={74} w={64} label="Preview" />
      </Card>
      <T x={236} y={122} size={8} tone="muted">
        Off until you set it up
      </T>
    </Scene>
  );
}

export function AssistantScene() {
  return (
    <Scene w={420} h={150}>
      <Card x={14} y={12} w={176} h={126} r={12}>
        <T x={28} y={29} size={8.6} bold tone="muted">
          Your assistant
        </T>
        <rect x={28} y={40} width={148} height={34} rx={8} className="fill-brand-100" />
        <T x={38} y={52} size={8}>
          Add that Priya led the
        </T>
        <T x={38} y={64} size={8}>
          checkout migration
        </T>
        <rect x={28} y={82} width={148} height={42} rx={8} className="fill-slate-100" />
        <T x={38} y={95} size={8}>
          Added to Priya’s timeline
        </T>
        <T x={38} y={108} size={8}>
          for 11 December.
        </T>
      </Card>
      <path
        d="M196 75 H222 M216 70 L222 75 L216 80"
        className="fill-none stroke-brand-700"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Mark cx={240} cy={44} kind="performance" r={10} />
      <Card x={258} y={28} w={150} h={88}>
        <T x={270} y={44} size={9} bold>
          Led the Migration
        </T>
        <T x={270} y={57} size={7.6} tone="muted">
          Friday 11 December
        </T>
        <Lines x={270} y={68} widths={[124, 96]} />
        <Pill x={270} y={98} label="Added by Claude" tone="slate" />
        <Who cx={396} cy={98} initials="SO" />
      </Card>
    </Scene>
  );
}
