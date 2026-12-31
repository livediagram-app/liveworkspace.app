'use client';

import { FeedbackButton } from '@liveworkspace/feedback/ui';
import { ShareRail as SharedRail } from '@liveworkspace/ui';
import { SiteAppearanceToggle } from './appearance/SiteAppearanceToggle';
import { SITE_PITCH, SITE_URL } from '@livepeople/ui/site';

/** The page-edge rail: it shares this site, never anyone's file. */
export function ShareRail(props: { share?: boolean; wide?: boolean }) {
  return (
    <SharedRail
      url={SITE_URL}
      text={`livepeople: ${SITE_PITCH}.`}
      emailSubject="You should try livepeople"
      appearance={<SiteAppearanceToggle look="rail" />}
      feedback={<FeedbackButton app="livepeople" look="rail" />}
      {...props}
    />
  );
}
