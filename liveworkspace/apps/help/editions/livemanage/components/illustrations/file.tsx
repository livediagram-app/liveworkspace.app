import { Scene } from '@liveworkspace/help-site/art/primitives';
import { Card, Lines, Mark, Pill, Portrait, T } from './kit';

// The figures of a person's file as a file, and of what each plan allows.

export function FileScene() {
  return (
    <Scene w={420} h={158}>
      <Card x={24} y={28} w={120} h={102}>
        <Portrait x={38} y={42} size={32} />
        <T x={78} y={52} size={9} bold>
          Priya Nair
        </T>
        <T x={78} y={64} size={7.2} tone="muted">
          46 records
        </T>
        <Lines x={38} y={88} widths={[92, 80, 88, 50]} />
      </Card>
      <g
        className="fill-none stroke-brand-700"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M154 66 H184 M178 61 L184 66 L178 71" />
        <path d="M266 92 H236 M242 87 L236 92 L242 97" transform="translate(-52 0)" />
      </g>
      <Card x={196} y={34} w={76} h={90} r={6}>
        <OnePage />
        <T x={234} y={110} size={7.6} bold anchor="middle">
          .livemanage
        </T>
      </Card>
      {['Drive', 'Offline', 'Download'].map((name, i) => (
        <g key={name}>
          <path d={`M274 ${50 + i * 29} H300`} className="stroke-slate-300" strokeWidth={1.2} />
          <Card x={300} y={38 + i * 29} w={96} h={24}>
            <T x={348} y={50.4 + i * 29} size={8.4} bold anchor="middle">
              {name}
            </T>
          </Card>
        </g>
      ))}
    </Scene>
  );
}

function OnePage() {
  return (
    <>
      <Mark cx={210} cy={50} kind="catchup" r={6} />
      <Mark cx={210} cy={68} kind="performance" r={6} />
      <Mark cx={210} cy={86} kind="comment" r={6} />
      <Lines x={221} y={48} widths={[40]} />
      <Lines x={221} y={66} widths={[34]} />
      <Lines x={221} y={84} widths={[38]} />
    </>
  );
}

export function LimitsScene() {
  const rows = [
    ['People, Records and Actions', 'No limit', 'No limit'],
    ['Performance Reviews', '2 for each person', 'No limit'],
    ['Your Own Rating Scale', 'Yes', 'Yes'],
  ];
  return (
    <Scene w={420} h={136}>
      <Card x={16} y={12} w={388} h={112} r={10}>
        <T x={258} y={28} size={9} bold anchor="middle">
          Free
        </T>
        <Pill x={332} y={28} label="Pro" tone="gold" size={8.4} />
        {rows.map((row, i) => (
          <g key={row[0]}>
            <path d={`M16 ${42 + i * 27} H404`} className="stroke-slate-200" strokeWidth={0.75} />
            <T x={30} y={56 + i * 27} size={8.6} bold>
              {row[0]}
            </T>
            <T x={258} y={56 + i * 27} size={8.6} anchor="middle">
              {row[1]}
            </T>
            <T x={346} y={56 + i * 27} size={8.6} anchor="middle" bold>
              {row[2]}
            </T>
          </g>
        ))}
      </Card>
    </Scene>
  );
}
