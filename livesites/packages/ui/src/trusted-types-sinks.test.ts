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
  // constants, and builder markup (catalogue icons and stickers, a look's sample preview, the face-finish ink from
  // geometry and stored colours that dropUnsafeColours checked). Everything else (a site's drawing, a thumbnail,
  // an export preview) goes through sanitizedHtml.
  builderMarkup: [
    'apps/live/app/pre-hydration-scripts.ts',
    'apps/live/components/canvas/WireframeDeviceOverlays.tsx',
    'apps/live/components/canvas/WireframeDeviceSheet.tsx',
    'apps/live/components/canvas/layout-render-thumb.tsx',
    'apps/live/components/canvas/wireframe/DeviceMiniature.tsx',
    'apps/live/components/dialogs/TabStylePreview.tsx',
    // A site's page as the site renderer builds it (@livesites/design/site renderSectionHtml): every word, address
    // and colour escaped or checked by the renderer, the same markup the published site serves.
    'apps/live/components/site/SiteFrame.tsx',
    // A Built In picture's thumbnail: artSvg (@livesites/templates) draws it from a fixed id and a number seed alone.
    'apps/live/components/site/design/ImageField.tsx',
    // The Preview's page (site-editor.md "Preview"): the same renderer's page as a document (@livesites/site-build
    // previewDocument over renderSitePage), every word, address and colour escaped or checked, into a sandboxed
    // frame that runs no script.
    'apps/live/components/site/preview/PreviewFrame.tsx',
    // The same page drawn off screen for Export Site's PNG and PDF.
    'apps/live/lib/site-export.ts',
    'apps/live/lib/stale-html-guard.ts',
    'packages/ui/src/appearance/appearance-storage.ts',
  ],
});
