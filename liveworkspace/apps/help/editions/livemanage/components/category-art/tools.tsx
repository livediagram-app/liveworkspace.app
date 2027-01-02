import { ToolsArt as Scene } from '@liveworkspace/help-site/art/scenes/tools';
import { ActionRow, Card, GOLD, OnGold, T } from '../illustrations/kit';

const RULES = [
  { name: 'Overdue Actions', when: 'An action is overdue', on: true },
  { name: 'Day Before', when: 'A catchup is tomorrow', on: true },
  { name: 'Summary Email', when: 'A catchup is saved', on: false },
];

// Tools: the shared scene (liveworkspace/docs/specs/017-help/help-centre.md "Category art") with livemanage's rules.
export function ToolsArt() {
  return (
    <Scene zen={false}>
      <Card x={22} y={22} w={200} h={78} r={12} lift>
        <T x={34} y={38} size={10.5} bold>
          When an action is overdue
        </T>
        <ActionRow x={34} y={57} w={176} text="Move clean-up to Owen" late />
        <rect x={32} y={74} width={180} height={18} rx={5} style={{ fill: GOLD }} />
        <OnGold x={42} y={83.4} size={8.5} anchor="start">
          Then tell me
        </OnGold>
      </Card>
      <Card x={236} y={18} w={154} h={176} r={8} lift>
        <T x={250} y={38} size={11} bold>
          Rules
        </T>
        {RULES.map((rule, i) => {
          const y = 52 + i * 46;
          return (
            <g key={rule.name}>
              <rect
                x={246}
                y={y}
                width={134}
                height={38}
                rx={6}
                className="fill-slate-50 stroke-slate-200"
                strokeWidth={1}
              />
              <rect
                x={254}
                y={y + 13}
                width={18}
                height={11}
                rx={5.5}
                className={rule.on ? 'fill-brand-500' : 'fill-slate-300'}
              />
              <circle cx={rule.on ? 266.5 : 259.5} cy={y + 18.5} r={3.8} className="fill-white" />
              <T x={280} y={y + 14} size={8.5} bold>
                {rule.name}
              </T>
              <T x={280} y={y + 26} size={7.5} tone="muted">
                {rule.when}
              </T>
            </g>
          );
        })}
      </Card>
    </Scene>
  );
}
