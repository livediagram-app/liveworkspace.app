import type { NextConfig } from 'next';
import { liveworkspaceNextConfig } from '@liveworkspace/next-config';

// The shared settings live in @liveworkspace/next-config. The editor alone
// exports only its production build: in dev the dynamic-segment route at `/person/[id]` resolves arbitrary
// user-minted ids without enumerating them in `generateStaticParams`; production ships a single placeholder file
// backed by the live worker's path rewrite.
const nextConfig: NextConfig = {
  // The React Compiler runs here alone: the editor re-renders constantly.
  ...liveworkspaceNextConfig({ exportInDev: false, reactCompiler: true }),
  // Pages serve at clean root paths (/site, /explorer, /new, ...);
  // the router selects the live app by route, so there's no
  // `/live` basePath in the URL any more. Only the bundled `_next`
  // assets keep a `/live` prefix so they don't collide with marketing's
  // `/_next`: the router strips `/live` before forwarding, so the prod
  // worker serves them from `out/_next`. The prefix applies in dev too
  // (Next's dev server serves the prefixed asset paths itself) so the
  // local router can disambiguate `/_next` the same way prod
  // does; standalone `localhost:3802` keeps working either way.
  assetPrefix: '/live',
  // No Next dev badge: in the editor it sat over the Pages sidebar's foot (its first control), so dev never showed
  // the foot as people see it. Production has none either way.
  devIndicators: false,
  transpilePackages: [
    '@livemanage/api-schema',
    '@livemanage/people',
    '@livemanage/person-file',
    '@livemanage/templates',
    '@livemanage/ui',
    '@liveworkspace/ui',
    '@liveworkspace/capture',
    '@liveworkspace/walkthrough',
    '@liveworkspace/workbench',
  ],
};

export default nextConfig;
