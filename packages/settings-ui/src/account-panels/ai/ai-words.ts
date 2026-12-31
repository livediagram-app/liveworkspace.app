// What Settings › AI says (liveworkspace/docs/specs/003-accounts/ai-keys.md "Settings", "Refusals in words"): every
// sentence that names a company, a cost or a refusal, in one place, so the words match what each provider and
// liveworkspace really do and a test can read them. Pure; nothing here ever holds a key.
import { ownSpaceName } from '@liveworkspace/ui/own-space';
import { TIER_LIMITS } from '@liveworkspace/subscription';
import { AI_KEY_HELP } from '../../ai-source/KeyHelpLinks';
import type { AiKeyHealthState, AiProviderId } from './ai-keys';

/** The company as a sentence names it. */
export const COMPANY: Readonly<Record<AiProviderId, string>> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
};

/** What answers, in "Anthropic bills you for what Claude answers". */
const ANSWERS: Readonly<Record<AiProviderId, string>> = {
  anthropic: 'Claude answers',
  openai: 'its models answer',
};

/** Where each company shows its keys, prices and what it keeps of API requests. */
export const PROVIDER_PAGES: Readonly<
  Record<
    AiProviderId,
    { console: string; consoleName: string; billing: string; pricing: string; data: string }
  >
> = {
  anthropic: {
    console: AI_KEY_HELP.anthropic.console,
    consoleName: AI_KEY_HELP.anthropic.consoleName,
    // Where credit is added: the console's billing page, not its keys page.
    billing: 'https://console.anthropic.com/settings/billing',
    pricing: 'https://www.anthropic.com/pricing#api',
    data: 'https://privacy.anthropic.com/',
  },
  openai: {
    console: AI_KEY_HELP.openai.console,
    consoleName: AI_KEY_HELP.openai.consoleName,
    billing: 'https://platform.openai.com/settings/organization/billing',
    pricing: 'https://openai.com/api/pricing/',
    data: 'https://openai.com/enterprise-privacy/',
  },
};

/** Step 2's three lines for each company: where to go, what to press, what to copy. */
export function keySteps(provider: AiProviderId, keyPrefix: string): string[] {
  const { consoleName } = PROVIDER_PAGES[provider];
  return provider === 'anthropic'
    ? [
        `Open the ${consoleName} and sign in, or make an account.`,
        'Go to API Keys, press Create Key and name it “liveworkspace”.',
        `Copy it straight away. It starts ${keyPrefix}, and Anthropic shows it only once.`,
      ]
    : [
        `Open the ${consoleName} and sign in, or make an account.`,
        'Press Create New Secret Key, name it “liveworkspace” and create it.',
        `Copy it straight away. It starts ${keyPrefix}, and OpenAI shows it only once.`,
      ];
}

/** Step 2's callout: who bills for what, and what a key with no credit does. */
export function costNote(provider: AiProviderId): { title: string; body: string } {
  return {
    title: `${COMPANY[provider]} bills you for what ${ANSWERS[provider]}`,
    body:
      provider === 'anthropic'
        ? 'The account needs credit or billing set up, under Billing in the console. A key with no credit is refused when you check it.'
        : 'The account needs billing set up, a payment method or credit, under Billing in the dashboard. A key with no credit is refused when you check it.',
  };
}

/** Built-in AI's allowance, as the choice and the In Use Now card say it: credits with Pro on, daily limits without. */
export function builtInWords(pro: boolean): { choice: string; inUse: string } {
  const free = TIER_LIMITS.free.aiCreditsPerMonth;
  const paid = TIER_LIMITS.pro.aiCreditsPerMonth;
  return pro
    ? {
        choice: `Included with your account. Each AI answer spends AI credits: ${free} a month on Free, ${paid} a member on Pro.`,
        inUse: 'Included with your account, spending your monthly AI credits',
      }
    : {
        choice: 'Included with your account, with daily limits. No key needed.',
        inUse: 'Included with your account, with daily limits',
      };
}

/** Use AI's description on its choice: what answers where, then built-in AI's allowance. */
export const aiOnWords = (pro: boolean): string =>
  `A space with its own key uses it. Everywhere else, built-in AI answers: ${builtInWords(pro).choice.replace(/^I/, 'i')}`;

/** Who may use a space's key and who pays for it, said in place before one is saved and on the saved one (ai-keys.md "What
 *  adding a key says"). `alone`: the person's own space, `space` by name, with nobody else in it. */
export function whoCanUse(
  provider: AiProviderId,
  alone: boolean,
  space: string = ownSpaceName(),
): { title: string; body: string } {
  return {
    title: alone
      ? `Only you are in ${space} now. Anyone you add later can use this key too, in every app.`
      : 'Everyone in this space, and anyone who joins later, can use this key in every app.',
    body: `${COMPANY[provider]} bills the key’s owner for everything the key runs.`,
  };
}

export const NO_AI_WORDS =
  'Hide every AI feature in every app. Nothing runs AI for you. Turn it back on any time.';

/** A refused save, in words that say what happened and how to fix it (ai-keys.md "Refusals in words"). Null for a
 *  code the account panels' own words cover. */
export function refusalWords(
  code: string,
  provider: AiProviderId,
  model: string,
): { title: string; body: string } | null {
  const company = COMPANY[provider];
  const where = PROVIDER_PAGES[provider].consoleName;
  switch (code) {
    case 'key_rejected':
      return {
        title: `${company} didn’t accept that key`,
        body: `It may be mistyped, revoked, or from another company. Copy it again from the ${where}. Nothing was saved.`,
      };
    case 'key_no_credit':
      return {
        title: 'That key works, but its account has no credit left',
        body: `Add credit or set up billing under Billing in the ${where}, then check again. Nothing was saved.`,
      };
    case 'key_model_unavailable':
      return {
        title: `That key can’t use ${model}`,
        body: `Pick another model, or check the key’s access in the ${where}. Nothing was saved.`,
      };
    case 'key_check_failed':
      return {
        title: `Couldn’t reach ${company} to check the key`,
        body: 'Nothing was saved. Try again in a moment.',
      };
    default:
      return null;
  }
}

/** A key pasted for the other company, caught before anything is sent. Null when it fits, or can't be told. */
export function wrongCompany(
  picked: AiProviderId,
  key: string,
): { other: AiProviderId; title: string; body: string } | null {
  const value = key.trim();
  if (picked === 'anthropic' && value.startsWith('sk-') && !value.startsWith('sk-ant-')) {
    return {
      other: 'openai',
      title: 'This looks like an OpenAI key',
      body: 'It starts sk- but not sk-ant-. Switch to OpenAI, or paste your Anthropic key.',
    };
  }
  if (picked === 'openai' && value.startsWith('sk-ant-')) {
    return {
      other: 'anthropic',
      title: 'This looks like an Anthropic key',
      body: 'It starts sk-ant-. Switch to Anthropic, or paste your OpenAI key.',
    };
  }
  return null;
}

/** A saved key's health: the pill's short words, and for a failure what happened and how to fix it. */
export function healthWords(
  state: AiKeyHealthState,
  provider: AiProviderId,
  model: string,
): { pill: string; title?: string; body?: string; fix?: 'credit' | 'replace' | 'model' } {
  const company = COMPANY[provider];
  switch (state) {
    case 'working':
      return { pill: 'Working' };
    case 'no-credit':
      return {
        pill: 'No credit left',
        title: 'This key has run out of credit',
        body: `The ${company} account for this key has no credit left. AI features that use it say so and don’t run: they never switch to built-in AI by themselves.`,
        fix: 'credit',
      };
    case 'rejected':
      return {
        pill: 'Not accepted',
        title: `${company} no longer accepts this key`,
        body: 'It may have been revoked or expired. Replace it with a new one. Until then, AI features that use it say so and don’t run.',
        fix: 'replace',
      };
    case 'model-unavailable':
      return {
        pill: 'Model unavailable',
        title: `This key can’t use ${model} any more`,
        body: 'Pick another model below, or check the key’s access with the company.',
        fix: 'model',
      };
    case 'unreadable':
      return {
        pill: 'Can’t be read',
        title: 'This key can’t be read any more',
        body: 'Save it again: replace it with the same key or a new one.',
        fix: 'replace',
      };
    case 'unreachable':
      return {
        pill: 'Couldn’t check',
        title: `Couldn’t reach ${company} just now`,
        body: 'The key may still work. Check again in a moment.',
      };
  }
}

/** "checked just now", "checked 3 minutes ago". */
export function checkedAgo(checkedAt: number, now: number): string {
  const minutes = Math.floor((now - checkedAt) / 60_000);
  if (minutes < 1) return 'checked just now';
  if (minutes === 1) return 'checked a minute ago';
  if (minutes < 60) return `checked ${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  return hours === 1 ? 'checked an hour ago' : `checked ${hours} hours ago`;
}

/** The four answers under the spaces while the person runs none with a key. */
export const EXPLAINER = [
  {
    q: 'What is it?',
    a: 'An API key is a long secret code from an AI company. Add one to a space and every liveworkspace app asks that company’s AI for the work in it, on the key owner’s account with them.',
  },
  {
    q: 'When would I want one?',
    a: 'When a space would rather not spend AI credits, wants no daily limits, or wants a particular model, such as Claude Opus 5.5. Your company may already pay Anthropic or OpenAI.',
  },
  {
    q: 'What does it cost?',
    a: 'The company bills the key’s owner directly, at its own prices, for what everyone in the space asks. liveworkspace adds no charge, and calls on a key spend no AI credits.',
    links: 'pricing' as const,
  },
  {
    q: 'Who can use it, and who can see it?',
    a: 'Everyone in the space can use it, people who join later included. Nobody can see it once it’s saved: only its last four characters show, to the space’s admins. It’s encrypted, sent only to its own company, and never kept in a log, an email or a data download.',
    links: 'data' as const,
  },
] as const;
