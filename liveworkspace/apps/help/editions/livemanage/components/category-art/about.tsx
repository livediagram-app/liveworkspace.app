import { Label } from '@liveworkspace/help-site/art/primitives';
import { Chip, Stage } from '@liveworkspace/help-site/art/parts';
import { Banner, Card, Face, Lines, Mark, T } from '../illustrations/kit';

// About livemanage: what it is in one picture. One person's file under the two promises: free, and open source.
export function AboutArt() {
  return (
    <Stage>
      <Chip x={118} y={10} label="Free for everyone" tone="emerald" h={20} size={10} />
      <Chip x={236} y={10} label="Open source" tone="violet" h={20} size={10} />
      <Banner x={46} y={40} w={308} h={62} />
      <path d="M62 112 V194" className="stroke-brand-300" strokeWidth={1.4} />
      <Mark cx={62} cy={126} kind="catchup" />
      <Card x={80} y={110} w={274} h={32} lift>
        <Face cx={98} cy={126} r={9} mood="Good" />
        <T x={114} y={126.4} size={10} bold>
          Thursday 17 December
        </T>
        <Lines x={256} y={124} widths={[84]} />
      </Card>
      <Mark cx={62} cy={166} kind="performance" />
      <Card x={80} y={150} w={274} h={32} lift>
        <T x={94} y={166.4} size={10} bold>
          Led the Checkout Migration
        </T>
        <Lines x={256} y={164} widths={[70]} />
      </Card>
      <Label x={200} y={207} anchor="middle" size={9} weight={600} tone="muted">
        Catchups · Actions · Performance · Reviews
      </Label>
    </Stage>
  );
}
