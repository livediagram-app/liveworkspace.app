import { brandLogoSvg, brandMarkSvg } from '@livesites/ui';
import { describeBrandIcon } from '@liveworkspace/marketing-site/lib/brand-icon-testing';

// The icon and logo files `pnpm icons:brand` writes, held to the Living Prism module in @livesites/ui: the suite every
// product's marketing app runs.
describeBrandIcon({
  product: 'livesites',
  repo: new URL('../../../', import.meta.url),
  editorApp: 'live',
  brandMarkSvg,
  brandLogoSvg,
  // Not a help scope yet: livesites.app/help is All Apps (liveworkspace/docs/specs/017-help/help-centre.md "livesites").
  helpEdition: false,
});
