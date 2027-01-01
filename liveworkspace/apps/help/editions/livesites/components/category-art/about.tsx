import { Label } from '@liveworkspace/help-site/art/primitives';
import { Chip, Stage, Window } from '@liveworkspace/help-site/art/parts';
import { AddressBar, SitePage } from '../site-art';

// About livesites: what it is in one picture. The site being built in the editor on the left, its page at Desktop and
// Phone side by side, and the same site published on the right, at its own address in a browser, under the two
// promises: free, and open source.
export function AboutArt() {
  return (
    <Stage>
      <Window x={16} y={44} w={206} h={138} title="Harbour & Hearth">
        <SitePage x={28} y={76} w={124} h={96} at="desktop" />
        <SitePage x={160} y={76} w={50} h={96} at="phone" />
      </Window>
      <Window x={236} y={52} w={148} h={130}>
        <AddressBar x={244} y={27 + 52} w={132} address="livesites.app/live/harbourandhearth" />
        <SitePage x={246} y={102} w={128} h={72} at="desktop" />
      </Window>
      <path
        d="M222 113 H236"
        className="stroke-brand-500"
        strokeWidth={1.75}
        strokeLinecap="round"
      />
      <Chip x={118} y={12} label="Free for everyone" tone="emerald" h={20} size={10} />
      <Chip x={236} y={12} label="Open source" tone="violet" h={20} size={10} />
      <Label x={200} y={204} anchor="middle" size={9} weight={600} tone="muted">
        Build together · Publish
      </Label>
    </Stage>
  );
}
