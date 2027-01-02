'use client';

// livesites's Automations kit (docs/specs/013-workspace/automations.md "The screen"; blueprint automations.md
// "Editor", "The kit"): the platform's item kit over this app's kinds registry, with the pictures and panels of its
// own triggers, its templates, its snapshots, Describe a Rule's examples and the help link. No Add a Tab's templates:
// a site has one tab, so its kinds offer no Add a Tab from a Template (a saved one shows as Not Available).
// Built ONCE, here at module level: only the lazy screen imports this module (SiteAutomationsScreen), so none of it
// is in the editor's first load (site-automations-lazy.test.ts).

import type { ComponentType } from 'react';
import {
  ANSWER,
  ANSWER_ALL,
  ANSWER_CARD,
  ANSWER_EMAIL,
  ANSWER_FIELD,
  CHANGE_PART,
  CHANGES_WAITING,
  CONNECTED_CHANGED,
  CONTACT_ANSWERED,
  KINDS,
  PUBLISH_FAILED,
  PUBLISH_SITE,
  PUT_BACK,
  SHOW_NOTICE,
  SHOW_SECTION,
  SITE_PROBLEMS,
  SITE_PUBLISHED,
  SITE_TEMPLATES,
  SITE_UNPUBLISHED,
  TEMPLATE_CATEGORIES,
  timedFormOf,
  WEBSITE_GROUP,
} from '@livesites/design/automations';
import { WEBHOOK_SIGNATURE_HEADER } from '@liveworkspace/automations';
import { AGENT_CHANGED_EVENT, type ItemRuleBody } from '@liveworkspace/automations/item';
import {
  TabTriggerPanel,
  defineItemAutomationsKit,
  type ItemOwnAction,
  type ItemOwnCondition,
  type ItemOwnTrigger,
} from '@liveworkspace/automations-ui/item';
import { lucideGlyph } from '@liveworkspace/ui';
import {
  lucideEye,
  lucideGlobe,
  lucideInbox,
  lucideMegaphone,
  lucideTextCursorInput,
  lucideUndo2,
} from '@liveworkspace/icons/lucide';
import { snapshotsApi } from '@liveworkspace/snapshots/client';
import { useAuthHrefs } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { API_BASE, apiFetch, apiHeaders } from '@/lib/api/core';
import { openTimed } from '@/components/timed/timed-store';
import { useSiteItem } from './site-item';
import { SITE_AUTOMATIONS_PLUMBING } from './site-plumbing';
import { AnswerCardPanel, AnswerPanel, ContactAnsweredPanel } from './enquiry-panels';
import { SITE_GUIDED } from './site-guided';
import { formFields, useSiteRefs, type SiteFormRef } from './site-refs';
import { SITE_ACTION_SCENES, SITE_TRIGGER_SCENES } from './site-scenes';
import { ChangePartPanel, PutBackPanel, ShowNoticePanel } from './timed-panels';
import {
  ChangesWaitingPanel,
  ConnectedChangedPanel,
  ShowSectionPanel,
  siteConditionPanel,
} from './website-panels';

// A panel typed for its own part, as the kit holds every panel: over any part (the kit hands each only its own kind's).
const asPanel = <Held,>(panel: ComponentType<never>) => panel as unknown as NonNullable<Held>;
const trigger = (kind: string, Panel?: ComponentType<never>): ItemOwnTrigger => ({
  scene: SITE_TRIGGER_SCENES[kind]!,
  ...(Panel ? { Panel: asPanel<ItemOwnTrigger['Panel']>(Panel) } : {}),
});
const condition = (is: string, isNot: string): ItemOwnCondition => ({
  Panel: asPanel<ItemOwnCondition['Panel']>(siteConditionPanel(is, isNot)),
});

// Everything goes together and as whoever made the rule: every form that makes such a rule says so (the spec's
// "Publish Site").
export const PUBLISH_NOTE =
  'Everything waiting goes live together, finished or not, with the checks and limits of the Publish button. It publishes as whoever made this rule, does nothing when nothing is new, and never makes a first publish.';

// Describe a Rule's chips and its box's placeholder: four of the templates in a person's own words, each opening that
// template's rule when it is sent as it stands.
export const DESCRIBE_EXAMPLES: readonly { label: string; text: string; template: string }[] = [
  { label: 'Christmas', text: 'Say we’re closed over Christmas', template: 'holidays' },
  { label: 'Every Enquiry', text: 'Email me each enquiry', template: 'enquiry-email' },
  { label: 'Friday Publish', text: 'Publish every Friday at five', template: 'publish-friday' },
  {
    label: 'No Reply',
    text: 'Remind me if nobody replies in 2 days',
    template: 'enquiry-follow',
  },
];
export const DESCRIBE_PLACEHOLDER = 'Publish every Friday at five';

/** Opens a drafted closure in its window; false for any other rule, which opens in the builder. */
export function openDrafted(rule: ItemRuleBody): boolean {
  const form = timedFormOf(rule);
  if (!form?.notice) return false;
  openTimed({ kind: 'form', form: 'holidays', start: form });
  return true;
}

// The site's snapshots, newest first, read as this person. The screen opens only for a signed-in account, whose
// token apiHeaders sends; the owner id there only guards a guest's requests, so none is named.
const snapshots = async (item: { id: string; shareCode: string | null }) =>
  (
    await snapshotsApi({
      apiFetch: (input, init) => apiFetch(input, init),
      apiHeaders: (opts) => apiHeaders('', { share: item.shareCode, body: opts.body }),
      itemUrl: `${API_BASE}/sites/${encodeURIComponent(item.id)}`,
    }).list()
  ).snapshots;

export const SITE_AUTOMATIONS_KIT = defineItemAutomationsKit({
  kinds: KINDS,
  app: 'livesites',
  plumbing: SITE_AUTOMATIONS_PLUMBING,
  useItem: useSiteItem,
  useOwned: useSiteRefs,
  // One for each of the form's fields, named by its label and kept by its id.
  ownValues: ({ kind, form }, outline) => {
    if (kind !== CONTACT_ANSWERED && kind !== '') return [];
    const forms = (outline.owned?.['form'] ?? []) as readonly SiteFormRef[];
    const fields = formFields(forms, typeof form === 'string' ? form : undefined);
    return [
      // With no trigger the labels are asked for, and these are offered only under the form's.
      ...(kind === ''
        ? [
            { name: ANSWER_ALL, label: 'Every Answer' },
            { name: ANSWER_EMAIL, label: 'Visitor’s Email' },
          ]
        : []),
      ...fields.map((f) => ({ name: `${ANSWER_FIELD}${f.id}`, label: f.label })),
    ];
  },
  oneTab: true,
  snapshots,
  own: {
    triggers: {
      // Any tab, or one.
      [AGENT_CHANGED_EVENT]: {
        scene: SITE_TRIGGER_SCENES[AGENT_CHANGED_EVENT]!,
        Panel: TabTriggerPanel,
      },
      [SITE_PUBLISHED]: trigger(SITE_PUBLISHED),
      [PUBLISH_FAILED]: trigger(PUBLISH_FAILED),
      [CONNECTED_CHANGED]: trigger(CONNECTED_CHANGED, ConnectedChangedPanel),
      [CHANGES_WAITING]: trigger(CHANGES_WAITING, ChangesWaitingPanel),
      [CONTACT_ANSWERED]: trigger(CONTACT_ANSWERED, ContactAnsweredPanel),
    },
    conditions: {
      [SITE_UNPUBLISHED]: condition('Has Unpublished Changes', 'Has No Unpublished Changes'),
      [SITE_PROBLEMS]: condition('Has Problems', 'Has No Problems'),
      [ANSWER]: { Panel: asPanel<ItemOwnCondition['Panel']>(AnswerPanel) },
    },
    actions: {
      [PUBLISH_SITE]: {
        scene: SITE_ACTION_SCENES[PUBLISH_SITE]!,
        glyph: lucideGlyph(lucideGlobe, 16),
        note: PUBLISH_NOTE,
      },
      [SHOW_NOTICE]: {
        scene: SITE_ACTION_SCENES[SHOW_NOTICE]!,
        glyph: lucideGlyph(lucideMegaphone, 16),
        Panel: asPanel<ItemOwnAction['Panel']>(ShowNoticePanel),
      },
      [CHANGE_PART]: {
        scene: SITE_ACTION_SCENES[CHANGE_PART]!,
        glyph: lucideGlyph(lucideTextCursorInput, 16),
        Panel: asPanel<ItemOwnAction['Panel']>(ChangePartPanel),
      },
      [PUT_BACK]: {
        scene: SITE_ACTION_SCENES[PUT_BACK]!,
        glyph: lucideGlyph(lucideUndo2, 16),
        Panel: asPanel<ItemOwnAction['Panel']>(PutBackPanel),
      },
      [SHOW_SECTION]: {
        scene: SITE_ACTION_SCENES[SHOW_SECTION]!,
        glyph: lucideGlyph(lucideEye, 16),
        Panel: asPanel<ItemOwnAction['Panel']>(ShowSectionPanel),
      },
      [ANSWER_CARD]: {
        scene: SITE_ACTION_SCENES[ANSWER_CARD]!,
        glyph: lucideGlyph(lucideInbox, 16),
        Panel: asPanel<ItemOwnAction['Panel']>(AnswerCardPanel),
      },
    },
    tones: { [WEBSITE_GROUP]: 'blue' },
  },
  templates: { list: SITE_TEMPLATES, categories: TEMPLATE_CATEGORIES, guided: SITE_GUIDED },
  describe: {
    examples: DESCRIBE_EXAMPLES,
    placeholder: DESCRIBE_PLACEHOLDER,
    // A closure opens in its own window, with the page in it (timed-changes.md "Closed for the Holidays").
    open: openDrafted,
  },
  helpButton: <HelpArticleLink article="automations" variant="button" label="How Rules Work" />,
  indexClient,
  useSignInHref: () => useAuthHrefs().signInHref,
  signatureHeader: WEBHOOK_SIGNATURE_HEADER,
});
