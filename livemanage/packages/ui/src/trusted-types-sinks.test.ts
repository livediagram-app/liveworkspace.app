import { fileURLToPath } from 'node:url';
import { describeTrustedTypesSinks } from '@liveworkspace/trusted-types/sinks-suite';
import { TRUSTED_TYPES_CSP } from './trusted-types-csp';

// The shared sink checks (@liveworkspace/trusted-types/sinks-suite) over livemanage's apps and packages.
describeTrustedTypesSinks({
  root: fileURLToPath(new URL('../../../', import.meta.url)),
  apps: ['editor', 'marketing'],
  editorApp: 'editor',
  csp: TRUSTED_TYPES_CSP,
  // Our own boot scripts and constants. Everything else (the summary email's preview) goes through sanitizedHtml.
  builderMarkup: [
    'apps/editor/app/pre-hydration-scripts.ts',
    'apps/editor/lib/stale-html-guard.ts',
    'packages/ui/src/appearance.ts',
  ],
});
