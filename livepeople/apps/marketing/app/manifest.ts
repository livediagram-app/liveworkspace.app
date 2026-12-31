import { SITE_DESCRIPTION } from '@/site';
import { appIcons, installManifest } from '@liveworkspace/marketing-site/lib/install';
import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

// Every page on the address links it, the editor's too. An installed livepeople opens at the Explorer.
export default function manifest(): MetadataRoute.Manifest {
  return installManifest({
    name: 'livepeople',
    description: SITE_DESCRIPTION,
    themeColor: '#f5c518',
    icons: appIcons('livepeople'),
  });
}
