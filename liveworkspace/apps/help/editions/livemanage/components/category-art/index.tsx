import type { ComponentType } from 'react';
import { AccountAndDataArt as AccountScene } from '@liveworkspace/help-site/art/scenes/account-and-data';
import {
  CODE_TONES,
  DevelopersArt as DevelopersScene,
} from '@liveworkspace/help-site/art/scenes/developers';
import { PoliciesArt } from '@liveworkspace/help-site/art/scenes/policies';
import {
  SEARCH_GLYPHS,
  SearchPanelArt as SearchScene,
} from '@liveworkspace/help-site/art/scenes/search-panel';
import { SupportedDevicesArt as DevicesScene } from '@liveworkspace/help-site/art/scenes/supported-devices';
import { TroubleshootingArt as TroubleScene } from '@liveworkspace/help-site/art/scenes/troubleshooting';
import { Card, Lines, Mark, Portrait, type PersonName } from '../illustrations/kit';
import { AboutArt } from './about';
import { CatchupsArt } from './catchups';
import { CollaborationArt } from './collaboration';
import { ExplorerArt } from './explorer';
import { GettingStartedArt } from './getting-started';
import { PeopleArt } from './people';
import { PrivacyAndSecurityArt } from './privacy-and-security';
import { ReviewsArt } from './reviews';
import { FittedScreen } from './screen';
import { ToolsArt } from './tools';
import { UserInterfaceArt } from './user-interface';

// One scene per help category, keyed by the category slug (liveworkspace/docs/specs/017-help/help-centre.md "Category
// art"). The scenes every app shares are given livemanage's work here. Contact has no card, so no scene.

const FILES: [PersonName, number, number][] = [
  ['Owen', 226, 28],
  ['Ella', 294, 28],
  ['Priya', 260, 58],
];

function AccountAndDataArt() {
  return (
    <AccountScene
      formats={['File', 'Drive', 'Offline', 'Zip']}
      work={FILES.map(([who, x, y]) => (
        <Card key={who} x={x} y={y} w={58} h={70} lift>
          <Portrait x={x + 15} y={y + 8} size={28} who={who} />
          <Lines x={x + 10} y={y + 44} widths={[38, 30]} />
        </Card>
      ))}
    />
  );
}

function DevelopersArt() {
  return (
    <DevelopersScene
      path="/api/persons/3f9c/records"
      body={[
        [
          ['"kind"', CODE_TONES.key],
          [': ', CODE_TONES.punctuation],
          ['"comment"', CODE_TONES.string],
        ],
        [
          ['"text"', CODE_TONES.key],
          [': ', CODE_TONES.punctuation],
          ['"Helped Ella"', CODE_TONES.string],
        ],
      ]}
      name="Priya Nair"
      result={
        <g>
          <Mark cx={292} cy={110} kind="comment" r={9} />
          <Lines x={308} y={105} widths={[56, 40]} />
        </g>
      }
    />
  );
}

function SearchPanelArt() {
  return (
    <SearchScene
      query="priya"
      groups={[
        {
          heading: 'PEOPLE',
          rows: [{ glyph: SEARCH_GLYPHS.document, title: 'Priya Nair', where: 'My Work' }],
        },
        {
          heading: 'DIAGRAMS',
          rows: [{ glyph: SEARCH_GLYPHS.document, title: 'Priya’s Career Map', where: 'My Work' }],
        },
        {
          heading: 'HELP',
          rows: [{ glyph: SEARCH_GLYPHS.help, title: 'Log a Catchup', where: 'Help Centre' }],
        },
      ]}
    />
  );
}

export const CATEGORY_ART: Record<string, ComponentType> = {
  about: AboutArt,
  'account-and-data': AccountAndDataArt,
  catchups: CatchupsArt,
  collaboration: CollaborationArt,
  developers: DevelopersArt,
  explorer: ExplorerArt,
  'getting-started': GettingStartedArt,
  people: PeopleArt,
  policies: PoliciesArt,
  'privacy-and-security': PrivacyAndSecurityArt,
  reviews: ReviewsArt,
  'search-panel': SearchPanelArt,
  'supported-devices': () => <DevicesScene screen={(box) => <FittedScreen {...box} />} />,
  tools: ToolsArt,
  troubleshooting: () => <TroubleScene product="livemanage" noun="person" />,
  'user-interface': UserInterfaceArt,
};
