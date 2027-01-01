import { fileURLToPath } from 'node:url';
import { describeTrustedTypesSinks } from '@liveworkspace/trusted-types/sinks-suite';
import { TRUSTED_TYPES_CSP } from './trusted-types';

// The shared sink checks (@liveworkspace/trusted-types/sinks-suite) over livesites's apps and packages.
describeTrustedTypesSinks({
  root: fileURLToPath(new URL('../../../', import.meta.url)),
  apps: ['live', 'marketing'],
  editorApp: 'live',
  csp: TRUSTED_TYPES_CSP,
  // Markup fed in unsanitised through the escape hatch (trustedConstant, builtMarkup): our own boot scripts and
  // constants, and builder markup. Everything else (a site's drawing, a thumbnail,
  // an export preview) goes through sanitizedHtml.
  builderMarkup: [
    'apps/live/app/pre-hydration-scripts.ts',
    // A site's page as the site renderer builds it (@livesites/design/site renderSectionHtml): every word, address
    // and colour escaped or checked by the renderer, the same markup the published site serves.
    'apps/live/components/site/SiteFrame.tsx',
    // A Built In picture's thumbnail: artSvg (@livesites/templates) draws it from a fixed id and a number seed alone.
    'apps/live/components/site/design/ImageField.tsx',
    // The Preview's page (site-editor.md "Preview"): the same renderer's page as a document (@livesites/site-build
    // previewPage over renderSitePage), every word, address and colour escaped or checked, into a sandboxed
    // frame that runs no script.
    'apps/live/components/site/preview/PreviewFrame.tsx',
    // The same page in the window that sets up a timed change, into a frame with the Preview's own sandbox.
    'apps/live/components/timed/PickPage.tsx',
    // A timed change's notice on the canvas: noticeBarHtml (@livesites/design/site) writes one bar of its own tags,
    // with the words escaped and the link's address checked by safeHref.
    'apps/live/components/timed/timed-marks.ts',
    // The same page drawn off screen for Export Site's PNG and PDF.
    'apps/live/lib/site-export.ts',
    'apps/live/lib/stale-html-guard.ts',
    'packages/ui/src/appearance/appearance-storage.ts',
  ],
});
