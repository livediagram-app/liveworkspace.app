import { Avatar, Cursor, Label } from '@liveworkspace/help-site/art/primitives';
import { Card, Stage } from '@liveworkspace/help-site/art/parts';
import { SitePage } from '../site-art';
import { CornerCard, PageLine } from '../site-chrome';

// Collaboration: two people on one site at once. Sam's live selection round the hero, Maya's cursor on the cards, a
// comment pinned to the hero and its thread, and the presence avatars beside Share and Sign In.
export function CollaborationArt() {
  return (
    <Stage>
      {/* The home page at Desktop. */}
      <PageLine x={24} y={22} page="Home" size={8.5} />
      <SitePage x={24} y={30} w={200} h={170} at="desktop" />

      {/* Sam's live selection round the hero. */}
      <rect
        x={22}
        y={47}
        width={204}
        height={80}
        rx={3}
        className="fill-none stroke-emerald-500"
        strokeWidth={2}
      />
      <rect
        x={22}
        y={33}
        width={34}
        height={14}
        rx={4}
        className="fill-emerald-500 dark:fill-emerald-700"
      />
      <Label x={39} y={40.5} anchor="middle" size={8.5} weight={700} tone="onAccent">
        Sam
      </Label>
      <Cursor x={120} y={110} colour="emerald" />

      {/* Maya on the cards. */}
      <Cursor x={150} y={160} name="Maya" colour="violet" />

      {/* A comment pinned to the hero. */}
      <path
        d="M214 60 a10 10 0 1 1 6 9 l-6 3 Z"
        className="fill-amber-400 stroke-white"
        strokeWidth={1.5}
      />

      {/* Presence beside Share and Sign In. */}
      <Avatar cx={232} cy={25} r={8} initial="M" colour="violet" />
      <Avatar cx={246} cy={25} r={8} initial="S" colour="emerald" />
      <Avatar cx={260} cy={25} r={8} initial="Y" colour="brand" />
      <g transform="translate(388 8) scale(1.3)">
        <CornerCard right={0} y={0} />
      </g>

      {/* The thread. */}
      <Card x={232} y={64} w={156} h={96} r={10}>
        <Avatar cx={249} cy={81} r={9} initial="M" colour="violet" />
        <Label x={264} y={81} size={9.5} weight={700} tone="strong">
          Maya
        </Label>
        <Label x={294} y={81} size={8.5} tone="muted">
          just now
        </Label>
        <Label x={243} y={101} size={9} tone="body">
          Could the hero say
        </Label>
        <Label x={243} y={114} size={9} tone="body">
          what we bake?
        </Label>
        <line x1={242} y1={126} x2={378} y2={126} className="stroke-slate-100" strokeWidth={1} />
        <Avatar cx={249} cy={142} r={7} initial="S" colour="emerald" />
        <Label x={261} y={142.5} size={8.5} tone="body">
          Moving it now
        </Label>
        <Label x={378} y={142.5} anchor="end" size={8.5} weight={600} tone="accent">
          Reply
        </Label>
      </Card>
    </Stage>
  );
}
