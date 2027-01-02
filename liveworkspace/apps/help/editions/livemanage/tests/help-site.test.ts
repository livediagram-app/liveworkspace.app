import { fileURLToPath } from 'node:url';
import { describeHelpSite } from '@liveworkspace/help-site/testing';
import { CARD_SUBTITLE_MAX } from '@liveworkspace/ui/social-card';
import { site } from '@/lib/help-site';
import { HOME } from '@/editions/livemanage/lib/home-sections';

// The help centre's catalogue checks (livemanage/docs/specs/018-help), shared by every product's help app and
// run here over this one's articles, categories, art and home page.
describeHelpSite(site, {
  home: HOME,
  cardSubtitleMax: CARD_SUBTITLE_MAX,
  appDir: fileURLToPath(new URL('../../../app', import.meta.url)),
});
