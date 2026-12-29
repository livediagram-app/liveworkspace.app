import type { FaqItem } from '@liveworkspace/marketing-site/lib/faq';
import { FAQ_CATEGORIES } from './faq-content';

// The landing page's FAQ (docs/specs/019-marketing/marketing-site.md "Brought up to the other apps' standard"): six of
// /faq's own questions, picked by their words, so the landing page and /faq can never answer one differently. A
// question renamed on /faq fails landing-faq.test.ts until it is renamed here.

export const LANDING_FAQ = [
  'Is it really free?',
  'Do I need an account to use livesites?',
  'How do I publish my site?',
  'Can I use my own domain?',
  'Can I fill a site from my other apps?',
  'Can I connect my own AI assistant, like Claude?',
] as const;

const ALL = FAQ_CATEGORIES.flatMap((c) => c.items);

/** The landing FAQ's questions and answers, in LANDING_FAQ's order; a question /faq no longer asks drops out. */
export function landingFaq(): FaqItem[] {
  return LANDING_FAQ.flatMap((q) => ALL.filter((item) => item.q === q));
}
