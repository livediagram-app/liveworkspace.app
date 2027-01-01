import { CommunityFooterLink } from '@liveworkspace/community-ui/links';
import { SITE_FOOTER_LINK, SiteFooter } from '@liveworkspace/ui';
import { BRAND_APP, REPO_URL } from '../site-facts';

// livemanage's help footer: every app's, from @liveworkspace/ui, with its own logo, line and first link.
export function Footer() {
  return (
    <SiteFooter
      app={BRAND_APP}
      tagline="A free, open-source, private file for each person you work with."
      newLabel="New Person"
      community={<CommunityFooterLink className={SITE_FOOTER_LINK} />}
      repoUrl={REPO_URL}
    />
  );
}
