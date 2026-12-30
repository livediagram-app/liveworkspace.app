// Connect a File, livedesign's own among the "Your other apps" cards (the rest are @liveworkspace/marketing-site's
// feature-art/other-apps): another app's file added as a tab.

import {
  MUTED,
  Panel,
  Pill,
  Scene,
  TEXT,
  at,
} from '@liveworkspace/marketing-site/components/feature-art/canvas-parts';
import {
  LINE,
  Lines,
  Mark,
  PAGE,
} from '@liveworkspace/marketing-site/components/feature-art/other-apps';
import { siteOfApp } from '@liveworkspace/sites';

// Each app's accent, as the site switcher shows it (packages/sites).
const PLANNER = siteOfApp('liveplanner').accent;
const DIAGRAM = siteOfApp('livediagram').accent;
const DOCS = siteOfApp('livedocuments').accent;

/** Connect a File: a file from another app joins the tab bar, picked from your recent files across the apps. */
export function ConnectFileArt() {
  const files = [
    { name: 'Launch Plan', app: 'liveplanner', colour: PLANNER },
    { name: 'Architecture', app: 'livediagram', colour: DIAGRAM },
    { name: 'Launch Brief', app: 'livedocuments', colour: DOCS },
  ];
  return (
    <Scene>
      {/* The tab bar: two design tabs, then the connected one, then + and Connect a File. */}
      {(
        [
          ['Logo', 16, 40],
          ['Screens', 60, 36],
        ] as const
      ).map(([name, x, w]) => (
        <g key={name}>
          <rect className={PAGE} x={x} y={8} width={w} height={14} rx="4" strokeWidth="0.8" />
          <text className={TEXT} x={x + 8} y={17.4} fontSize="5.6" fontWeight="600">
            {name}
          </text>
        </g>
      ))}
      <g className="fa-a-pop" style={at(2.4)}>
        <rect
          className="fill-white stroke-violet-400 dark:fill-slate-800 dark:stroke-violet-400"
          x="100"
          y="8"
          width="62"
          height="14"
          rx="4"
          strokeWidth="0.9"
        />
        <Mark x={105} y={12.2} colour={PLANNER} />
        <text className={TEXT} x="114" y="17.4" fontSize="5.6" fontWeight="600">
          Launch Plan
        </text>
      </g>
      <text className={MUTED} x="170" y="18" fontSize="9" fontWeight="600">
        +
      </text>
      <rect
        className="fill-brand-100 dark:fill-brand-500/25"
        x="180"
        y="9"
        width="12"
        height="12"
        rx="3"
      />
      <Mark x={183} y={12} colour={DIAGRAM} size={3} />
      <Mark x={186.4} y={15.4} colour={PLANNER} size={3} />
      {/* The Connect a File window: recent files from every app, one picked. */}
      <Panel x={96} y={28} w={190} h={62} />
      <text className={TEXT} x="106" y="40" fontSize="5.6" fontWeight="700">
        Connect a File
      </text>
      <Pill x={224} y={32} w={54} label="Role: Editor" tone="slate" />
      {files.map((f, i) => (
        <g key={f.name}>
          {i === 0 ? (
            <rect
              className="fill-violet-50 dark:fill-violet-500/15 fa-a-pop"
              style={at(1.4)}
              x="102"
              y={45 + i * 14}
              width="178"
              height="12"
              rx="3"
            />
          ) : null}
          <Mark x={108} y={48 + i * 14} colour={f.colour} />
          <text className={TEXT} x="118" y={53 + i * 14} fontSize="5" fontWeight="600">
            {f.name}
          </text>
          <text className={MUTED} x="200" y={53 + i * 14} fontSize="4.4">
            {f.app}
          </text>
        </g>
      ))}
      <rect className={PAGE} x="30" y="28" width="44" height="62" rx="7" strokeWidth="1" />
      <rect className={LINE} x="36" y="36" width="32" height="18" rx="2" />
      <Lines x={36} y={59} w={32} count={4} gap={6} />
    </Scene>
  );
}
