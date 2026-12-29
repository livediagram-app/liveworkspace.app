// Describing with AI, `POST /api/site-ai` (docs/specs/030-site/site-ai.md): the body, the answer and the fixed words of
// every refusal. The api builds the model's request itself from `purpose`; the caller sends only the person's words.

/** What is being described: one section (the Section Library's Describe a New One), a whole first site (Start a
 *  Site's Describe It), or a new page's sections (Add Page's Build with AI, whose words are the page's brief). */
export type SiteAiPurpose = 'section' | 'site' | 'page';

export type SiteAiRequest = {
  siteId: string;
  purpose: SiteAiPurpose;
  words: string;
  teamId?: string | null;
  /** `built-in` to use built-in AI even where the person has a key of their own. */
  ai?: 'built-in';
};

/** The model's reply, already read once by the api (it is asked again when the first reply does not read). The
 *  caller reads it again with the same reader (`@livesites/templates/site/describe`) to build what it names. */
export type SiteAiResponse = { reply: string; provider: string };

export type SiteAiError =
  | 'site_ai_needs_account'
  | 'site_ai_invalid'
  | 'site_ai_no_access'
  | 'site_ai_unreadable'
  | 'site_ai_unavailable'
  | 'site_ai_built_in_limit'
  | 'site_ai_failed'
  | 'ai_key_failed'
  | 'ai_off'
  | 'ai_credits_used'
  | 'ask_by_others_limit';

export const SITE_AI_BODY_MAX = 4_000;

export const SITE_AI_WORDS = {
  needsAccount: 'Describing with AI needs an account. Sign in to use it.',
  invalid: 'That could not be read. Write a few words and try again.',
  noAccess: 'Only an Editor of this site can describe with AI.',
  unreadable: 'The answer could not be made into a section. Try other words.',
  notSetUp: 'AI is not set up here.',
} as const;
