'use client';

// Each screen's picture (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow", "Behaviour"): the desktop's
// 1000 × 440 stage, the prism at its centre lighting one app's colour, and a phone's own drawing, recomposed for a
// 350 px column (one focal point, larger, and any words in it readable), never the desktop's scaled down. Decorative
// (aria-hidden), the heading and the dock saying the same in words, except the items a step offers (`items`): those
// are buttons doing what their rows do.

// Each step's drawing lives in ./art/<step>.tsx; this file is the entry, so importers keep importing './art'.

import type { Screen } from './flow-model';
import type { ArtItems, ArtState } from './art/frame';
import { WelcomeArt, WelcomePhone, FinishArt } from './art/welcome';
import { YouArt } from './art/you';
import { TeamArt, InvitedArt } from './art/team';
import { ConnectArt } from './art/connect';
import { AiArt } from './art/ai';
import { ToolsArt, ToolsPhone } from './art/tools';
import { StartArt } from './art/start';
import { ProArt } from './art/pro';

export type { ArtItem, ArtItems, ArtState } from './art/frame';
export { START_KINDS, startLabelFor } from './art/start';

/** The screen's picture: the desktop's stage, or the phone's own. */
export function StageArt({
  screen,
  me,
  phone,
  items,
}: {
  screen: Screen;
  me: ArtState;
  phone: boolean;
  /** The items the step offers in its picture; none for a leaving copy. */
  items?: ArtItems;
}) {
  switch (screen) {
    case 'welcome':
      return phone ? <WelcomePhone /> : <WelcomeArt />;
    case 'you':
      return <YouArt me={me} phone={phone} items={items} />;
    case 'team':
      return <TeamArt me={me} phone={phone} />;
    case 'invited':
      return <InvitedArt me={me} phone={phone} />;
    case 'connect':
      return <ConnectArt me={me} phone={phone} items={items} />;
    case 'ai':
      return <AiArt me={me} phone={phone} items={items} />;
    case 'tools':
      return phone ? <ToolsPhone me={me} /> : <ToolsArt me={me} />;
    case 'pro':
      return <ProArt me={me} phone={phone} />;
    case 'start':
      return <StartArt me={me} phone={phone} items={items} />;
    case 'finish':
      return <FinishArt me={me} phone={phone} />;
  }
}
