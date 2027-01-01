'use client';

import {
  Brand as SharedBrand,
  BrandMark as SharedBrandMark,
  type BrandProps,
} from '@liveworkspace/brand';
import type { ComponentProps } from 'react';
import { BetaBadge } from '@liveworkspace/ui';
import { BRAND_APP } from './brand-app';

// This app's logo and prism, as @liveworkspace/brand draws every app's.
export function Brand(props: Omit<BrandProps, 'app'>) {
  return <SharedBrand app={BRAND_APP} {...props} />;
}

export function BrandMark(props: Omit<ComponentProps<typeof SharedBrandMark>, 'app'>) {
  return <SharedBrandMark app={BRAND_APP} {...props} />;
}

/** The logo with the Beta badge beside it, as the site header draws it. */
export function BrandWithBeta(props: Omit<BrandProps, 'app'>) {
  return (
    <span className="inline-flex items-center gap-2">
      <Brand {...props} />
      <BetaBadge />
    </span>
  );
}
