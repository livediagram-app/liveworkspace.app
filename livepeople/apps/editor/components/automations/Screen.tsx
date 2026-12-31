'use client';

import {
  KINDS,
  PERSON_TEMPLATES,
  SUMMARY_STEP,
  TEMPLATE_CATEGORIES,
} from '@livepeople/people/automations';
import { WEBHOOK_SIGNATURE_HEADER } from '@liveworkspace/automations';
import { AutomationsDialog } from '@liveworkspace/automations-ui/AutomationsDialog';
import type { AutomationsScreenProps } from '@liveworkspace/automations-ui/AutomationsHost';
import {
  ACTION_SCENES,
  defineItemAutomationsKit,
  ITEM_ACTION_GLYPHS,
  TRIGGER_SCENES,
  type ItemView,
} from '@liveworkspace/automations-ui/item';
import { AutomationsKitProvider } from '@liveworkspace/automations-ui/kit-context';
import { snapshotsApi } from '@liveworkspace/snapshots/client';
import { useAuthHrefs } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { useMemo } from 'react';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { API_BASE, apiFetch, apiHeaders } from '@/lib/api/core';
import { usePersonPage } from '../person/context';
import { PLUMBING } from './plumbing';

function useItem(): ItemView {
  const { person, as, members } = usePersonPage();
  const { id, name } = as.who;
  const shareCode = as.shareCode ?? null;
  return useMemo(
    () => ({
      id: person.id,
      name: person.name,
      tabs: [],
      currentTabId: null,
      people: [
        { id, name: name || 'You' },
        ...members.flatMap((m) =>
          m.userId && m.userId !== id
            ? [{ id: m.userId, name: m.name || m.email || 'A teammate' }]
            : [],
        ),
      ],
      shareCode,
      signedIn: id !== '',
      openTab: () => {},
    }),
    [person.id, person.name, id, name, members, shareCode],
  );
}

// Each of livepeople's own starts looks like the shared one nearest to it.
const drawn = (kind: string) => ({ scene: TRIGGER_SCENES[kind]! });

const KIT = defineItemAutomationsKit({
  kinds: KINDS,
  app: 'livepeople',
  plumbing: PLUMBING,
  useItem,
  snapshots: async (item) =>
    (
      await snapshotsApi({
        apiFetch: (input, init) => apiFetch(input, init),
        apiHeaders: (opts) => apiHeaders('', { share: item.shareCode, body: opts.body }),
        itemUrl: `${API_BASE}/persons/${encodeURIComponent(item.id)}`,
      }).list()
    ).snapshots,
  own: {
    triggers: {
      catchup_finished: drawn('action_done'),
      performance_added: drawn('comment_added'),
      action_created: drawn('action_assigned'),
      action_overdue: drawn('not_edited'),
      catchup_tomorrow: drawn('scheduled'),
      review_ending: drawn('scheduled'),
    },
    actions: {
      [SUMMARY_STEP]: {
        scene: ACTION_SCENES['email']!,
        glyph: ITEM_ACTION_GLYPHS['email']!,
        note: 'Emails the address in their details the agreed actions and the topics you marked to share. Never how it felt, performance or any other note. With no address it sends nothing and says so.',
      },
    },
    tones: { 'This Person': 'orange' },
  },
  templates: { list: PERSON_TEMPLATES, categories: TEMPLATE_CATEGORIES },
  describe: {
    examples: [
      { label: 'Send a Summary', text: 'Email them a summary after each catchup' },
      { label: 'Chase Actions', text: 'Email me when an action is overdue' },
    ],
    placeholder: 'Email them a summary after each catchup',
  },
  helpButton: <HelpArticleLink article="automations" label="How Rules Work" />,
  indexClient,
  useSignInHref: () => useAuthHrefs().signInHref,
  signatureHeader: WEBHOOK_SIGNATURE_HEADER,
  firstTrigger: 'catchup_finished',
});

export const Screen = (props: AutomationsScreenProps) => (
  <AutomationsKitProvider kit={KIT}>
    <AutomationsDialog {...props} />
  </AutomationsKitProvider>
);
