'use client';

// The footer's Built with livesites group (docs/specs/004-interface-design/site-editor.md "Right panel"): Show
// "Built with livesites" for the site, the same setting as the Publish panel's, while a footer section is selected. Drawn once
// the site's publish status is read (an Editor of a site the cloud holds); nothing for anyone else.
import { BuiltWithSetting } from '@/components/publish/BuiltWithSetting';
import { usePublishState } from '@/components/publish/publish-store';
import { PanelSection } from '../site-ui';

export function FooterBuiltWith() {
  const status = usePublishState((s) => s.status);
  if (!status || !status.can.signedIn || !status.can.manage) return null;
  return (
    <PanelSection title="Built with livesites">
      <BuiltWithSetting status={status} idPrefix="footer" />
    </PanelSection>
  );
}
