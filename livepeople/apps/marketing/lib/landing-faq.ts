import type { FaqItem } from '@liveworkspace/marketing-site/lib/faq';
import { FAQ_CATEGORIES } from './faq-content';

/** The landing page's six, picked from /faq by their words, so the two never answer differently. */
export const LANDING_FAQ = [
  'Who can see what I write about someone?',
  'Will the person know I keep a file on them?',
  'Is livepeople free?',
  'Can I send the person a summary?',
  'Do I have to use reviews?',
  'Can I connect my own AI assistant, like Claude?',
] as const;

const ALL = FAQ_CATEGORIES.flatMap((c) => c.items);

export function landingFaq(): FaqItem[] {
  return LANDING_FAQ.map((q) => {
    const item = ALL.find((i) => i.q === q);
    if (!item) throw new Error(`/faq no longer asks "${q}"`);
    return item;
  });
}
