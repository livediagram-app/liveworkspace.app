import { CommunityFooterLink } from '@liveworkspace/community-ui/links';
import { SITE_FOOTER_LINK, SiteFooter as SharedFooter } from '@liveworkspace/ui';
import { BRAND_APP } from '@livepeople/ui/brand-app';
import { REPO_URL } from '@livepeople/ui/site';

export function SiteFooter() {
  return (
    <SharedFooter
      app={BRAND_APP}
      tagline="A private file for each person you work with."
      newLabel="New Person"
      community={<CommunityFooterLink className={SITE_FOOTER_LINK} />}
      repoUrl={REPO_URL}
    />
  );
}
