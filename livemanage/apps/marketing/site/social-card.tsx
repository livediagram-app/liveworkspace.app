import { createSocialCard, type SocialCardOptions } from '@liveworkspace/ui/social-card';
import { brandMarkSvg } from '@livemanage/ui/brand-app';
import { sentencePitch } from '@livemanage/ui/site';

export { CARD_SUBTITLE_MAX, cardSubtitle } from '@liveworkspace/ui/social-card';

const card = /* @__PURE__ */ createSocialCard({
  markSvg: brandMarkSvg({ variant: 'full', scheme: 'light' }),
  wordmark: 'manage',
  domain: 'livemanage.app',
  headline: 'Private,',
  pitch: sentencePitch,
  footer: 'Private to you until you share it.',
  // The accent carries white text in the footer pill, so it is the deep gold.
  colours: { ground: ['#fefbe8', '#fbea8c'], ink: '#2a1f00', accent: '#7d5a00' },
});

// The shared default ends in "live.", which says nothing true of a private file, so ours always has a title.
export const renderSocialCard = (options: SocialCardOptions = {}) =>
  card({
    title: 'Remember every conversation with your people',
    subtitle: sentencePitch(),
    ...options,
  });
