import { ImageResponse } from 'next/og';
import { brandMarkSvg } from '@/site';

// iOS puts the icon on an opaque tile and draws empty pixels black, so the mark sits on white here.
export const dynamic = 'force-static';
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

const ICON_DATA_URI = `data:image/svg+xml,${encodeURIComponent(brandMarkSvg({ variant: 'full', scheme: 'light' }))}`;

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#ffffff',
      }}
    >
      <img src={ICON_DATA_URI} width={132} height={132} alt="" />
    </div>,
    { ...size },
  );
}
