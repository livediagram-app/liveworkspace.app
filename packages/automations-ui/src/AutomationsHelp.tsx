'use client';

// The Help of the Automations screen and of every dialog, drawer and sheet it opens, in their headers' Help and close
// pill (liveworkspace/docs/specs/022-interface-design/close-button.md "Help and the close, one well"). Automations
// are explained in the app's own article: liveplanner's under Plan, every other app's under Tools, each at a path its
// app's help centre holds, so the kit's app is all it needs and no host passes it.

import type { App } from '@liveworkspace/index-client';
import { HeaderHelpLink } from '@liveworkspace/ui';
import { useAutomationsKitIfAny } from './kit-context';

// The parts both articles head the same way, for a dialog about one of them.
const SECTIONS = {
  describe: {
    anchor: 'describe-a-rule',
    title: 'Learn about Describe a Rule',
    description: 'How AI drafts a rule from your words, and what is sent.',
  },
  values: {
    anchor: 'insert-a-value',
    title: 'Learn about Insert a Value',
    description: 'Putting what the rule knows, like a title or a date, into a step’s text.',
  },
  otherApps: {
    anchor: 'steps-in-other-apps',
    title: 'Learn about steps in other apps',
    description: 'What a rule can do in your other work, and who it acts as.',
  },
} as const;

export type AutomationsHelpSection = keyof typeof SECTIONS;

export function automationsHelpHref(
  app: App | undefined,
  section?: AutomationsHelpSection,
): string {
  const path = app === 'liveplanner' ? '/help/plan/automations/' : '/help/tools/automations/';
  return section ? `${path}#${SECTIONS[section].anchor}` : path;
}

export function AutomationsHelp({ section }: { section?: AutomationsHelpSection }) {
  const app = useAutomationsKitIfAny()?.connections?.app;
  const words = section
    ? SECTIONS[section]
    : {
        title: 'Learn about Automations',
        description:
          'Triggers, conditions and steps, templates, testing a rule, and the Audit Trail.',
      };
  return (
    <HeaderHelpLink
      href={automationsHelpHref(app, section)}
      title={words.title}
      description={words.description}
    />
  );
}
