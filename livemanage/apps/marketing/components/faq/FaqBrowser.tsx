'use client';

import { FaqBrowser as SharedFaqBrowser } from '@liveworkspace/marketing-site/components/faq/FaqBrowser';

import { FAQ_CATEGORIES } from '@/lib/faq-content';

// A client module: the categories hold icons, which a server page can't pass.
export function FaqBrowser(props: { eyebrow: string; title: string; lede: string }) {
  return <SharedFaqBrowser categories={FAQ_CATEGORIES} {...props} />;
}
