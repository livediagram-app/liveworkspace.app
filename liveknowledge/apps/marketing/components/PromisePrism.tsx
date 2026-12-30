'use client';

import { PromisePrism as SharedPrism } from '@liveworkspace/marketing-site/components/PromisePrism';
import { BrandMark, REPO_URL } from '@liveknowledge/ui';
import { PROMISES } from '@/lib/promises';

const WORDS = {
  eyebrow: 'No Catch',
  title: 'Built With Your Values in Mind',
  source: 'Read the Source',
  measure: 'See What We Measure',
};
const HUES = { 'no-account': '#a3e635' };

/** The promises band (docs/specs/019-marketing/marketing-site.md "Promises"), told through this product's mark. */
export function PromisePrism() {
  return (
    <SharedPrism
      promises={PROMISES}
      lede="liveknowledge is open and private by design, and you can start without an account. One light, four promises, kept in the open."
      Mark={BrandMark}
      sourceHref={REPO_URL}
      accent="brand"
      words={WORDS}
      hues={HUES}
    />
  );
}
