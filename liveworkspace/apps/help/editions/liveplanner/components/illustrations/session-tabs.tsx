// The Session Tabs articles' shared scenes (liveplanner/docs/specs/026-plan/session-tabs.md): a Refinement session's
// page (the sidebar with its header, progress bar and queue, the card, the action bar), the set-up dialog, the
// Refined fill button's three moments and Session Complete. The kinds' own parts are in ./session-kinds.

import {
  Button,
  Dialog,
  Label,
  Panel,
  Scene,
  TextBar,
} from '@liveworkspace/help-site/art/primitives';
import {
  BarButton,
  Chip,
  ChipRow,
  FillButton,
  MarkGlyph,
  ProgressBar,
  QueueRow,
  SidebarHeader,
} from './session-parts';

/** A Refinement session: the queue on the left (three decided, the room on the fourth), the card in full on the
 *  right, and the facilitator's action bar under it. */
export function SessionTabPage() {
  return (
    <Scene w={420} h={250}>
      <Panel x={10} y={10} w={158} h={230} />
      <SidebarHeader
        x={20}
        y={26}
        kind="Refinement"
        count="4 of 9"
        line="Backlog · Priority (Highest First)"
      />
      <ProgressBar
        x={20}
        y={74}
        w={138}
        segments={['done', 'skip', 'flag', 'current', 'todo', 'todo', 'todo', 'todo', 'todo']}
      />
      <QueueRow x={16} y={88} w={146} place={1} cardRef="WI-12" title="Export to CSV" mark="tick" />
      <QueueRow x={16} y={118} w={146} place={2} cardRef="WI-15" title="Dark mode" mark="skip" />
      <QueueRow x={16} y={148} w={146} place={3} cardRef="WI-18" title="SSO sign-in" mark="flag" />
      <QueueRow
        x={16}
        y={178}
        w={146}
        place={4}
        cardRef="WI-21"
        title="Retry failed payments"
        current
      />
      <QueueRow x={16} y={208} w={146} place={5} cardRef="WI-22" title="Onboarding emails" />

      <Panel x={176} y={10} w={234} h={186} />
      <Label x={190} y={28} size={8.5} weight={500} tone="muted">
        WI-21 · Backlog
      </Label>
      <Label x={190} y={44} size={12} weight={700} tone="strong">
        Retry failed payments
      </Label>
      {['Description', 'Estimate', 'Comments', 'Activity'].map((t, i) => (
        <Label
          key={t}
          x={190 + [0, 58, 106, 160][i]!}
          y={64}
          size={9}
          weight={i === 0 ? 600 : 500}
          tone={i === 0 ? 'accent' : 'muted'}
        >
          {t}
        </Label>
      ))}
      <line x1={186} y1={72} x2={400} y2={72} className="stroke-slate-100" strokeWidth={0.75} />
      <TextBar x={190} y={84} w={190} />
      <TextBar x={190} y={96} w={170} />
      <TextBar x={190} y={108} w={182} />
      <TextBar x={190} y={128} w={120} tone="faint" />
      <TextBar x={190} y={140} w={150} tone="faint" />
      <TextBar x={190} y={152} w={96} tone="faint" />

      <BarButton x={176} y={210} w={44} label="Skip" mark="skip" />
      <BarButton x={223} y={210} w={48} label="Flag" mark="flag" />
      <Label x={276} y={222.5} size={8} tone="muted">
        Moves to Ready
      </Label>
      <FillButton x={340} y={209} w={70} label="Refined" shortcut="R" />
    </Scene>
  );
}

/** Set Up Refinement: the set-up on the left in four groups (Cards, with the stages as a checklist with counts; Order;
 *  Outcomes; Limits), and the queue on the right as it stands for those picks. */
export function SessionSetupDialog() {
  const W = 560;
  const H = 380;
  const x = 38;
  const qx = 344;
  const heading = (y: number, text: string, hint?: string) => (
    <>
      <Label x={x} y={y} size={10} weight={700} tone="strong">
        {text}
      </Label>
      {hint ? (
        <Label x={x + text.length * 6 + 8} y={y} size={8.5} tone="muted">
          {hint}
        </Label>
      ) : null}
    </>
  );
  const stages = [
    { label: 'Backlog', n: 12, on: true },
    { label: 'Needs Detail', n: 3, on: true },
    { label: 'Ready', n: 5, on: false },
    { label: 'Done', n: 9, on: false },
  ];
  const rows = [
    { ref: 'WI-41', title: 'Checkout keeps the address', edge: 'fill-brand-500' },
    { ref: 'BUG-12', title: 'Basket empties on sign-in', edge: 'fill-rose-500' },
    { ref: 'WI-38', title: 'Saved cards on the account', edge: 'fill-brand-500' },
    { ref: 'WI-44', title: 'Delivery dates up front', edge: 'fill-brand-500' },
    { ref: 'BUG-15', title: 'Promo codes and case', edge: 'fill-rose-500' },
    { ref: 'WI-29', title: 'Split the payment form', edge: 'fill-brand-500' },
  ];
  return (
    <Scene w={W} h={H}>
      <Dialog
        x={20}
        y={8}
        w={520}
        h={H - 16}
        title="Set Up Refinement"
        sceneW={W}
        sceneH={H}
        scrim={false}
      >
        <rect x={330} y={44} width={210} height={284} className="fill-slate-50" />
        {heading(60, 'Cards')}
        <ChipRow
          x={x}
          y={68}
          chips={[{ label: 'Story', on: true }, { label: 'Bug', on: true }, { label: 'Task' }]}
        />
        <rect
          x={x}
          y={96}
          width={276}
          height={44}
          rx={6}
          className="fill-white stroke-slate-200"
          strokeWidth={0.75}
        />
        <line
          x1={x}
          y1={118}
          x2={x + 276}
          y2={118}
          className="stroke-slate-100"
          strokeWidth={0.75}
        />
        <line
          x1={x + 138}
          y1={96}
          x2={x + 138}
          y2={140}
          className="stroke-slate-100"
          strokeWidth={0.75}
        />
        {stages.map((st, i) => {
          const cx = x + (i % 2) * 138 + 8;
          const cy = 101 + Math.floor(i / 2) * 22;
          return (
            <g key={st.label}>
              <rect
                x={cx}
                y={cy}
                width={11}
                height={11}
                rx={2.5}
                className={st.on ? 'fill-brand-600' : 'fill-white stroke-slate-300'}
                strokeWidth={0.75}
              />
              {st.on ? (
                <path
                  d={`M${cx + 2.5} ${cy + 5.5}l2.2 2.2 4-4.4`}
                  fill="none"
                  className="stroke-white"
                  strokeWidth={1.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}
              <Label x={cx + 17} y={cy + 6} size={9}>
                {st.label}
              </Label>
              <Label x={cx + 124} y={cy + 6} size={8.5} anchor="end" tone="muted">
                {st.n}
              </Label>
            </g>
          );
        })}
        {heading(160, 'Order')}
        <Label x={x} y={180} size={9}>
          Sort By
        </Label>
        <Chip x={x + 52} y={171} label="Priority" w={120} />
        <Chip x={x + 180} y={171} label="Highest First" w={96} />
        <Label x={x} y={202} size={9}>
          Then By
        </Label>
        <Chip x={x + 52} y={193} label="Created At" w={120} />
        <Chip x={x + 180} y={193} label="Earliest First" w={96} />
        {heading(228, 'Outcomes', 'When Refined, each type moves to')}
        <Label x={x} y={248} size={9} weight={600} tone="strong">
          Story
        </Label>
        <Chip x={x + 52} y={239} label="Next Stage (Ready)" w={224} />
        <Label x={x} y={270} size={9} weight={600} tone="strong">
          Bug
        </Label>
        <Chip x={x + 52} y={261} label="Ready" w={224} />
        {heading(294, 'Limits', 'Timebox is per card')}
        <Label x={x} y={313} size={9}>
          Timebox
        </Label>
        <ChipRow
          x={x + 52}
          y={304}
          chips={[
            { label: 'Off' },
            { label: '2 min' },
            { label: '3 min' },
            { label: '5 min', on: true },
          ]}
        />
        <Label x={qx} y={60} size={10} weight={700} tone="strong">
          Queue
        </Label>
        <Label x={528} y={60} size={8.5} anchor="end" tone="muted">
          Live as you pick
        </Label>
        <Label x={qx} y={84} size={20} weight={800} tone="strong">
          15
        </Label>
        <Label x={qx + 28} y={86} size={10} weight={600} tone="strong">
          cards
        </Label>
        <Label x={qx} y={104} size={8.5} tone="muted">
          Priority, Highest First, then Created At.
        </Label>
        {rows.map((r, i) => (
          <QueueRow
            key={r.ref}
            x={qx}
            y={114 + i * 30}
            w={184}
            place={i + 1}
            cardRef={r.ref}
            title={r.title}
            edge={r.edge}
          />
        ))}
        <Label x={qx} y={308} size={8.5} tone="muted">
          and 9 more.
        </Label>
        <line x1={20} y1={328} x2={540} y2={328} className="stroke-slate-100" strokeWidth={0.75} />
        <Label x={x} y={347} size={9} tone="muted">
          Names the tab Refinement and starts on WI-41.
        </Label>
        <Button x={444} y={335} w={84} label="Start Session" variant="primary" />
      </Dialog>
    </Scene>
  );
}

/** The fill button's three moments: Refined at rest, the accent wash running across it, then the tick before it
 *  drains back out. */
export function RefinedFill() {
  const frames = [
    { phase: 'idle' as const, caption: 'Press Refined' },
    { phase: 'fill' as const, caption: 'It fills' },
    { phase: 'tick' as const, caption: 'A tick, then it drains' },
  ];
  return (
    <Scene w={420} h={92} bg="plain">
      {frames.map((f, i) => {
        const x = 28 + i * 132;
        return (
          <g key={f.phase}>
            <FillButton x={x} y={20} w={100} label="Refined" shortcut="R" phase={f.phase} />
            <Label x={x + 50} y={66} size={9.5} anchor="middle" tone="muted">
              {f.caption}
            </Label>
            {i < 2 ? (
              <path
                d={`M${x + 108} 33h16 m-4 -4 4 4 -4 4`}
                fill="none"
                className="stroke-slate-300"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}
          </g>
        );
      })}
    </Scene>
  );
}

/** Session Complete: how many were refined, skipped and flagged, then Undo Last, Review Skipped and Start Again. */
export function SessionCompleteScene() {
  const counts = [
    { mark: 'tick' as const, label: 'Refined', n: 6 },
    { mark: 'skip' as const, label: 'Skipped', n: 2 },
    { mark: 'flag' as const, label: 'Flagged', n: 1 },
  ];
  return (
    <Scene w={420} h={206}>
      <Panel x={70} y={12} w={280} h={182} />
      <circle cx={210} cy={44} r={16} className="fill-brand-50" />
      <MarkGlyph cx={210} cy={44} mark="tick" />
      <Label x={210} y={76} size={12} weight={700} anchor="middle" tone="strong">
        Session Complete
      </Label>
      {counts.map((c, i) => (
        <g key={c.label}>
          <MarkGlyph cx={120 + i * 80} cy={102} mark={c.mark} />
          <Label x={130 + i * 80} y={102.5} size={9.5}>
            {c.label}
          </Label>
          <Label x={136 + i * 80} y={120} size={13} weight={700} anchor="middle" tone="strong">
            {c.n}
          </Label>
        </g>
      ))}
      <Chip x={154} y={136} label="Flagged WI-18 · Undo" w={112} />
      <Button x={112} y={162} w={100} label="Review Skipped" />
      <Button x={218} y={162} w={90} label="Start Again" />
    </Scene>
  );
}
