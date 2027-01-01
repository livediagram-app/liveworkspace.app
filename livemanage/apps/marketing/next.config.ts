import type { NextConfig } from 'next';
import { liveworkspaceNextConfig } from '@liveworkspace/next-config';

// The shared settings (static export, dev's own cache directory, the React Compiler) live in
// @liveworkspace/next-config.
const nextConfig: NextConfig = {
  ...liveworkspaceNextConfig(),
  transpilePackages: [
    '@livemanage/ui',
    '@liveworkspace/ui',
    '@liveworkspace/comparisons',
    '@liveworkspace/marketing-site',
    '@liveworkspace/account-menu',
    '@liveworkspace/subscription',
    '@liveworkspace/subscription-ui',
  ],
};

export default nextConfig;
