import { brandMarkSvg as sharedMarkSvg, type BrandApp } from '@liveworkspace/brand/svg';

export const BRAND_APP = 'livepeople' satisfies BrandApp;

export const brandMarkSvg = (options: Omit<Parameters<typeof sharedMarkSvg>[0], 'app'> = {}) =>
  sharedMarkSvg({ app: BRAND_APP, ...options });
