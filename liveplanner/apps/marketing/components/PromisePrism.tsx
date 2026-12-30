'use client';

import { PromisePrism as SharedPrism } from '@liveworkspace/marketing-site/components/PromisePrism';
import { BrandMark } from '@liveplanner/ui';
import { PROMISES } from '@/lib/promises';

/** The promises band (docs/specs/019-marketing/marketing-site.md "Promises"), told through this product's mark. */
export function PromisePrism() {
  return (
    <SharedPrism
      promises={PROMISES}
      lede="liveplanner is free to start and private for everyone, and your work is always yours to take with you. One light, four promises."
      Mark={BrandMark}
      accent="violet"
    />
  );
}
