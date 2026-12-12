// Where to get a key (liveworkspace/docs/specs/003-accounts/ai-keys.md "Settings"; onboarding.md "Your AI"): for someone
// choosing their own key who has none yet, the help centre's step-by-step sections for each provider and the console
// of the provider picked, each in a new tab so what they were doing stays put. One piece for Settings › AI's key editor
// and the welcome's Your AI step.

/** Each provider's help section (the "Your AI Keys" article, served at /help on every app's address) and console. */
export const AI_KEY_HELP = {
  anthropic: {
    name: 'Anthropic',
    help: '/help/account-and-data/ai-keys/#get-an-anthropic-key',
    console: 'https://console.anthropic.com/settings/keys',
    consoleName: 'Anthropic Console',
  },
  openai: {
    name: 'OpenAI',
    help: '/help/account-and-data/ai-keys/#get-an-openai-key',
    console: 'https://platform.openai.com/api-keys',
    consoleName: 'OpenAI dashboard',
  },
} as const;

export type AiKeyHelpProvider = keyof typeof AI_KEY_HELP;

const isProvider = (id: string | null | undefined): id is AiKeyHelpProvider =>
  id === 'anthropic' || id === 'openai';

/** "Don't have a key?" with How to get an Anthropic key, How to get an OpenAI key and the picked provider's console. */
export function KeyHelpLinks({
  provider,
  className = '',
  linkClassName = 'font-semibold text-slate-900 underline underline-offset-2 hover:decoration-2 dark:text-white',
}: {
  /** The provider picked; its console is offered too. */
  provider: string | null | undefined;
  className?: string;
  linkClassName?: string;
}) {
  const picked = isProvider(provider) ? AI_KEY_HELP[provider] : null;
  const links = [
    { href: AI_KEY_HELP.anthropic.help, label: 'How to get an Anthropic key' },
    { href: AI_KEY_HELP.openai.help, label: 'How to get an OpenAI key' },
    ...(picked ? [{ href: picked.console, label: `Open the ${picked.consoleName}` }] : []),
  ];
  return (
    <p
      data-key-help=""
      className={`flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-slate-600 dark:text-slate-400 ${className}`}
    >
      <span>Don’t have a key?</span>
      {links.map((link) => (
        <a
          key={link.href}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClassName}
        >
          {link.label}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      ))}
    </p>
  );
}
