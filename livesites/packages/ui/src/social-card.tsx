// This product's social card (docs/specs/019-marketing/marketing-site.md "SEO and metadata"): @liveworkspace/ui's
// card, drawn in livesites's cyan with its own wordmark, headline and footer line.

import { createSocialCard } from '@liveworkspace/ui/social-card';
import { brandMarkSvg } from './brand-app';
import { sentencePitch } from './site';

export {
  CARD_SUBTITLE_MAX,
  cardSubtitle,
  type SocialCardOptions,
} from '@liveworkspace/ui/social-card';

export const renderSocialCard = /* @__PURE__ */ createSocialCard({
  markSvg: brandMarkSvg({ variant: 'full', scheme: 'light' }),
  wordmark: 'site',
  domain: 'livesites.app',
  headline: 'Build websites together,',
  pitch: sentencePitch,
  footer: 'No sign-up. Open the link and start building.',
  // The brand-700 cyan the marketing Brand uses (cyan-600 is too pale for text on white).
  colours: { ground: ['#ecfeff', '#cffafe'], ink: '#083344', accent: '#155e75' },
});
