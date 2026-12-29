import { Avatar, DiscText, Label } from '@liveworkspace/help-site/art/primitives';
import { Card, Stage, TickDisc } from '@liveworkspace/help-site/art/parts';
import { MiniWireframe } from '@liveworkspace/help-site/art/work';
import { SitePage } from '../site-art';

// A numbered step disc, sitting on the top edge of its card.
function Step({ cx, cy, n }: { cx: number; cy: number; n: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={11} className="fill-brand-500 stroke-white" strokeWidth={2.5} />
      <DiscText cx={cx} cy={cy} size={11} weight={800}>
        {n}
      </DiscText>
    </g>
  );
}

// Getting Started: the first three things a new person does in livesites, as three cards on a path. Start a site
// (from a template or a livedesign wireframe), build its pages (the page at Desktop and Phone), and share it (the
// people on it, ticked).
export function GettingStartedArt() {
  return (
    <Stage>
      <path
        d="M120 110 H142 M258 110 H280"
        className="stroke-brand-300"
        strokeWidth={1.5}
        strokeDasharray="3 3"
      />

      <Card x={20} y={46} w={100} h={128}>
        <Label x={70} y={66} anchor="middle" size={9} weight={700} tone="strong">
          Start a Site
        </Label>
        <rect
          x={32}
          y={78}
          width={36}
          height={52}
          rx={4}
          className="fill-slate-50 stroke-slate-200"
          strokeWidth={0.75}
        />
        <MiniWireframe x={36} y={82} w={28} h={44} />
        <rect
          x={72}
          y={78}
          width={36}
          height={52}
          rx={4}
          className="fill-white stroke-brand-500"
          strokeWidth={1.4}
        />
        <path
          d="M90 96 v16 M82 104 h16"
          className="stroke-brand-500"
          strokeWidth={1.6}
          strokeLinecap="round"
        />
        <Label x={70} y={150} anchor="middle" size={8} tone="muted">
          A wireframe or a blank
        </Label>
      </Card>
      <Step cx={70} cy={46} n={1} />

      <Card x={142} y={46} w={116} h={128}>
        <Label x={200} y={66} anchor="middle" size={9} weight={700} tone="strong">
          Build Its Pages
        </Label>
        <SitePage x={152} y={78} w={66} h={70} at="desktop" pick="hero" />
        <SitePage x={224} y={78} w={24} h={70} at="phone" pick="hero" ghost />
        <Label x={200} y={160} anchor="middle" size={8} tone="muted">
          Desktop, Tablet, Phone
        </Label>
      </Card>
      <Step cx={200} cy={46} n={2} />

      <Card x={280} y={46} w={100} h={128}>
        <Label x={330} y={66} anchor="middle" size={9} weight={700} tone="strong">
          Share It
        </Label>
        <Avatar cx={312} cy={100} r={12} initial="S" colour="brand" />
        <Avatar cx={330} cy={100} r={12} initial="M" colour="violet" />
        <Avatar cx={348} cy={100} r={12} initial="A" colour="amber" />
        <TickDisc cx={330} cy={134} r={10} />
        <Label x={330} y={160} anchor="middle" size={8} tone="muted">
          Then publish
        </Label>
      </Card>
      <Step cx={330} cy={46} n={3} />
    </Stage>
  );
}
