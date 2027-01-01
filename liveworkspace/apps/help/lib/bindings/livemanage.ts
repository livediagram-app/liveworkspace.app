// livemanage's pieces of the one help centre's chrome (liveworkspace/docs/specs/017-help/blueprints/help-centre.md
// "The build"), re-exported for a livemanage build by lib/bindings.generated.ts. livemanage has no ui package, so its
// edition binds the shared ones and this names them.
import type { Viewport } from 'next';
import { brandMarkSvg } from '@liveworkspace/brand/svg';
import {
  createHelpTelemetryIds,
  HELP_TELEMETRY_OVERRIDES,
} from '@liveworkspace/help-registry/telemetry';
import { trustedConstant } from '@liveworkspace/trusted-types';
import { appearanceBootScript } from '@liveworkspace/ui/appearance-storage';
import { createSocialCard } from '@liveworkspace/ui/social-card';
import { APPEARANCE_STORAGE_KEY, SITE_PITCH } from '../../editions/livemanage/site-facts';

export { PageNotFound } from '@liveworkspace/ui';
export { PageViewBoot, WebVitalsBoot } from '../../editions/livemanage/components/boots';
export { installErrorTracking, track as helpTrack } from '../../editions/livemanage/lib/telemetry';

export const APPEARANCE_BOOT_SCRIPT = trustedConstant(appearanceBootScript(APPEARANCE_STORAGE_KEY));

export const PUBLIC_VIEWPORT: Viewport = { themeColor: '#f5c518', colorScheme: 'light dark' };

export const renderSocialCard = /* @__PURE__ */ createSocialCard({
  markSvg: brandMarkSvg({ app: 'livemanage', variant: 'full', scheme: 'light' }),
  wordmark: 'people',
  domain: 'livemanage.app',
  headline: 'Remember every catchup,',
  pitch: () => `${SITE_PITCH}.`,
  footer: 'Only you see it until you share it.',
  colours: { ground: ['#fefbe8', '#fdf5c4'], ink: '#2b1e00', accent: '#7d5a00' },
});

export const { helpPathTelemetryId } = createHelpTelemetryIds(HELP_TELEMETRY_OVERRIDES.livemanage);
