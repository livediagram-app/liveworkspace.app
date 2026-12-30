'use client';

import { PromisePrism as SharedPrism } from '@liveworkspace/marketing-site/components/PromisePrism';
import { BrandMark, REPO_URL } from '@livehuddle/ui';
import { PROMISES } from '@/lib/promises';

/** The promises band (docs/specs/019-marketing/marketing-site.md "Promises"), told through this product's mark. */
export function PromisePrism() {
  return (
    <SharedPrism
      promises={PROMISES}
      lede="livehuddle is free to start, open and private for everyone. One light, four promises, kept in the open."
      Mark={BrandMark}
      sourceHref={REPO_URL}
      accent="emerald"
    />
  );
}
