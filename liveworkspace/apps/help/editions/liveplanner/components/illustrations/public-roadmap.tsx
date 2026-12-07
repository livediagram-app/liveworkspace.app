// The Public Roadmap article's scenes (docs/specs/026-plan/public-roadmap.md): the Tools menu with Publish Roadmap
// under the pointer, the dialog's Published state (the Live strip with the link, the settings in sections beside the
// preview of the page), and the public page a visitor sees (the chosen columns, each card's vote button, Suggest an
// Idea). Composed from the shared primitives so the house style holds.

import { Scene, Label, Dialog, Button } from '@liveworkspace/help-site/art/primitives';
import { Switch } from '@liveworkspace/help-site/art/illustrations/settings-dialog';
import { ToolsMenuFigure } from './tools-menu';

/** The footer's Tools menu with Publish Roadmap, under Collaborate, under the pointer. */
export function RoadmapMenu() {
  return <ToolsMenuFigure highlight="Publish Roadmap…" />;
}

// One of the dialog's collapsed lists (Columns, Card Types, Fields): its name, what is on and its count.
function ListRow({
  x,
  y,
  w,
  name,
  on,
}: {
  x: number;
  y: number;
  w: number;
  name: string;
  on: string;
}) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={22} rx={6} className="fill-white stroke-slate-200" />
      <Label x={x + 8} y={y + 11.5} size={9} weight={600} tone="strong">
        {name}
      </Label>
      <Label x={x + w - 8} y={y + 11.5} size={8.5} tone="muted" anchor="end">
        {on}
      </Label>
    </g>
  );
}

// A section's small heading.
function Heading({ x, y, children }: { x: number; y: number; children: string }) {
  return (
    <Label x={x} y={y} size={8} weight={700} tone="muted">
      {children}
    </Label>
  );
}

// A preview column: its name, its count and a few cards, each with its vote box.
function PreviewColumn({
  x,
  y,
  name,
  cards,
}: {
  x: number;
  y: number;
  name: string;
  cards: number;
}) {
  return (
    <g>
      <rect x={x} y={y} width={62} height={104} rx={6} className="fill-white/60 stroke-slate-200" />
      <Label x={x + 5} y={y + 9} size={6} weight={700} className="fill-slate-600">
        {name}
      </Label>
      {Array.from({ length: cards }, (_, i) => (
        <g key={i}>
          <rect
            x={x + 4}
            y={y + 16 + i * 22}
            width={54}
            height={18}
            rx={3}
            className="fill-white stroke-slate-200"
          />
          <rect
            x={x + 7}
            y={y + 19 + i * 22}
            width={8}
            height={12}
            rx={2}
            className="fill-slate-50 stroke-slate-200"
          />
          <rect
            x={x + 18}
            y={y + 21 + i * 22}
            width={34}
            height={3}
            rx={1.5}
            className="fill-slate-300"
          />
          <rect
            x={x + 18}
            y={y + 26 + i * 22}
            width={24}
            height={2.5}
            rx={1.25}
            className="fill-slate-200"
          />
        </g>
      ))}
    </g>
  );
}

/** Publish Roadmap once published (Work Tracker 1623): the Live strip with the link, Copy Link inside its end and
 *  Open Roadmap; the settings in sections (Page, What Shows, Visitors) beside the preview of the page. */
export function RoadmapDialog() {
  const W = 560;
  const H = 300;
  const dx = 10;
  const dy = 8;
  const dw = 540;
  const x = dx + 16;
  const split = dx + 210;
  const px = split + 14;
  const pw = dx + dw - 14 - px;
  return (
    <Scene w={W} h={H}>
      <Dialog
        x={dx}
        y={dy}
        w={dw}
        h={H - 16}
        title="Publish Roadmap"
        sceneW={W}
        sceneH={H}
        scrim={false}
      >
        {/* The status strip: Live, the link with Copy Link inside it, Open Roadmap. */}
        <rect
          x={dx + 1}
          y={dy + 34}
          width={dw - 2}
          height={36}
          className="fill-emerald-50 stroke-emerald-200"
          strokeWidth={0.5}
        />
        <circle cx={x + 3} cy={dy + 52} r={3} className="fill-emerald-500" />
        <Label x={x + 11} y={dy + 52.5} size={10} weight={700} className="fill-emerald-800">
          Live
        </Label>
        <rect
          x={x + 40}
          y={dy + 41}
          width={dw - 166}
          height={22}
          rx={6}
          className="fill-slate-50 stroke-slate-200"
        />
        <Label x={x + 48} y={dy + 52.5} size={8.5} tone="body" className="fill-slate-600 font-mono">
          liveplanner.app/roadmap/…/lpr_4fQ…
        </Label>
        <Label
          x={x + dw - 136}
          y={dy + 52.5}
          size={8.5}
          weight={600}
          className="fill-brand-700"
          anchor="end"
        >
          Copy Link
        </Label>
        <Button x={dx + dw - 104} y={dy + 40} w={88} h={24} label="Open Roadmap" />
        {/* The settings, in sections. */}
        <Heading x={x} y={dy + 88}>
          PAGE
        </Heading>
        <rect
          x={x}
          y={dy + 95}
          width={split - x - 14}
          height={22}
          rx={6}
          className="fill-white stroke-slate-200"
        />
        <Label x={x + 8} y={dy + 106.5} size={9} tone="strong">
          Product Roadmap
        </Label>
        <Heading x={x} y={dy + 134}>
          WHAT SHOWS
        </Heading>
        <ListRow
          x={x}
          y={dy + 141}
          w={split - x - 14}
          name="Columns"
          on="Planned, In Progress +1  3/4"
        />
        <ListRow x={x} y={dy + 167} w={split - x - 14} name="Card Types" on="2/2" />
        <ListRow x={x} y={dy + 193} w={split - x - 14} name="Fields" on="Description  1/6" />
        <Heading x={x} y={dy + 232}>
          VISITORS
        </Heading>
        <Label x={x} y={dy + 252} size={10} weight={600} tone="strong">
          Voting
        </Label>
        <Switch x={split - 44} y={dy + 244} on />
        {/* The preview, beside them. */}
        <rect
          x={split}
          y={dy + 70}
          width={dx + dw - split - 1}
          height={H - 16 - 70 - 1}
          className="fill-slate-50"
        />
        <line
          x1={split}
          y1={dy + 70}
          x2={split}
          y2={dy + H - 17}
          className="stroke-slate-200"
          strokeWidth={0.75}
        />
        <Heading x={px} y={dy + 88}>
          PREVIEW
        </Heading>
        <rect
          x={px}
          y={dy + 95}
          width={pw}
          height={170}
          rx={7}
          className="fill-violet-50 stroke-slate-200"
        />
        <rect x={px} y={dy + 95} width={pw} height={12} rx={6} className="fill-slate-100" />
        <circle cx={px + 7} cy={dy + 101} r={2} className="fill-rose-300" />
        <circle cx={px + 13} cy={dy + 101} r={2} className="fill-amber-300" />
        <circle cx={px + 19} cy={dy + 101} r={2} className="fill-emerald-300" />
        <Label x={px + 10} y={dy + 122} size={11} weight={700} tone="strong">
          Product Roadmap
        </Label>
        <Label x={px + 10} y={dy + 134} size={7} tone="muted">
          Vote for the ideas you want most.
        </Label>
        <PreviewColumn x={px + 10} y={dy + 144} name="PLANNED" cards={3} />
        <PreviewColumn x={px + 80} y={dy + 144} name="IN PROGRESS" cards={2} />
        <PreviewColumn x={px + 150} y={dy + 144} name="SHIPPED" cards={4} />
      </Dialog>
    </Scene>
  );
}

/** The public page: the title and Suggest an Idea, then Planned, In Progress and Shipped side by side, each card with
 *  its vote button and count, one voted for by this browser. */
export function RoadmapPage() {
  const W = 420;
  const H = 236;
  const colW = 124;
  const columns: { name: string; cards: [string, number, boolean][] }[] = [
    {
      name: 'PLANNED',
      cards: [
        ['Dark mode', 42, true],
        ['Offline plans', 17, false],
      ],
    },
    { name: 'IN PROGRESS', cards: [['Gantt export', 28, false]] },
    { name: 'SHIPPED', cards: [['Sort by votes', 35, false]] },
  ];
  return (
    <Scene w={W} h={H}>
      <rect x={8} y={8} width={W - 16} height={H - 16} rx={10} className="fill-slate-50" />
      <Label x={22} y={34} size={15} weight={700} tone="strong">
        Acme Roadmap
      </Label>
      <Label x={22} y={52} size={9.5} tone="muted">
        Vote for the ideas you want most.
      </Label>
      <Button x={W - 126} y={24} w={104} label="Suggest an Idea" variant="primary" />
      {columns.map((col, i) => {
        const cx = 18 + i * (colW + 6);
        return (
          <g key={col.name}>
            <rect
              x={cx}
              y={66}
              width={colW}
              height={H - 82}
              rx={8}
              className="fill-white/70 stroke-slate-200"
            />
            <Label x={cx + 10} y={82} size={8.5} weight={700} tone="muted">
              {col.name}
            </Label>
            {col.cards.map(([title, votes, voted], j) => {
              const y = 92 + j * 50;
              return (
                <g key={title}>
                  <rect
                    x={cx + 6}
                    y={y}
                    width={colW - 12}
                    height={42}
                    rx={6}
                    className="fill-white stroke-slate-200"
                  />
                  <rect
                    x={cx + 12}
                    y={y + 6}
                    width={24}
                    height={30}
                    rx={5}
                    className={voted ? 'fill-brand-600' : 'fill-slate-50 stroke-slate-200'}
                  />
                  <path
                    d={`M${cx + 20} ${y + 17}l4-4 4 4`}
                    fill="none"
                    className={voted ? 'stroke-white' : 'stroke-slate-500'}
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <Label
                    x={cx + 24}
                    y={y + 28}
                    size={8.5}
                    weight={700}
                    anchor="middle"
                    className={voted ? 'fill-white' : 'fill-slate-700'}
                  >
                    {String(votes)}
                  </Label>
                  <Label x={cx + 42} y={y + 21} size={9.5} weight={600} tone="strong">
                    {title}
                  </Label>
                </g>
              );
            })}
          </g>
        );
      })}
    </Scene>
  );
}
