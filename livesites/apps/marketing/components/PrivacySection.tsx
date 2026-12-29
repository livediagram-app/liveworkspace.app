// The landing page's Privacy band. The band, its art and the promises are @liveworkspace/marketing-site's
// (components/privacy), the same in every product; what is livesites's own is what it makes and exports.

import { privacyPromises } from '@liveworkspace/marketing-site/components/privacy/privacy-promises';
import { PrivacySection as Section } from '@liveworkspace/marketing-site/components/privacy/PrivacySection';

const PROMISES = privacyPromises({
  noun: 'site',
  exports: 'any page to PNG or PDF, or the whole site as portable JSON',
});

export function PrivacySection() {
  return <Section promises={PROMISES} maker="an editor" />;
}
