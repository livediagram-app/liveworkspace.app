import { SITE_NAME, SITE_PITCH, renderSocialCard } from '@/site';
import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';
export const alt = `${SITE_NAME}: ${SITE_PITCH}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpenGraphImage() {
  return new ImageResponse(renderSocialCard(), { ...size });
}
