// livesites's Automations kinds (docs/specs/013-workspace/automations.md; blueprint automations.md "Kinds"): the
// triggers, conditions, steps and values every app has, the comment and action triggers, and this app's own. No Add a
// Tab from a Template: a livesites site has one tab (docs/specs/004-interface-design/site-editor.md "One site, one
// tab"). One registry: the api's room, its routes, the editor's builder and the agents' tools all read
// this value. Pure, so it runs in a browser as in a Worker.

import {
  defineItemKinds,
  type ItemKinds,
  type UnavailableStep,
} from '@liveworkspace/automations/item';
import { SITE_TRIGGERS } from './triggers';
import { ENQUIRY_ACTIONS, ENQUIRY_CONDITIONS, ENQUIRY_REFS, ENQUIRY_VALUES } from './enquiries';
import { WEBSITE_ACTIONS, WEBSITE_CONDITIONS, WEBSITE_REFS, WEBSITE_VALUES } from './website';

// The fork's Add a Tab from a Template, which a rule saved before livesites had one tab may still hold: it loads and
// shows as not available, is skipped when the rule runs, and is refused when the rule is saved again
// (docs/specs/013-workspace/automations.md "Steps of its own").
export const ADD_TAB_UNAVAILABLE: UnavailableStep = {
  kind: 'add_tab',
  name: 'Add a Tab from a Template',
  reason: 'A site has one page tree in one tab, so a rule can’t add a tab. Remove this step.',
};

// What can't happen on a site, or isn't a site's to do (docs/specs/013-workspace/automations.md "What a site can't use"):
// a site is one tab, and Publish a Site is another app's way in to this one. Offered nowhere; a rule saved with one goes
// on as it did.
export const NOT_A_SITES = ['tab_added', 'tab_removed', 'site_publish'] as const;

export const KINDS: ItemKinds = defineItemKinds({
  itemWord: 'site',
  collab: true,
  tabTemplates: false,
  // Show or Hide a Section is undone by its opposite, so an On a Date may have an end.
  dateEnds: true,
  triggers: SITE_TRIGGERS,
  conditions: [...WEBSITE_CONDITIONS, ...ENQUIRY_CONDITIONS],
  actions: [...WEBSITE_ACTIONS, ...ENQUIRY_ACTIONS],
  values: [...WEBSITE_VALUES, ...ENQUIRY_VALUES],
  ownRefs: [...WEBSITE_REFS, ...ENQUIRY_REFS],
  unavailableSteps: [ADD_TAB_UNAVAILABLE],
  hidden: NOT_A_SITES,
});

// The telemetry category a site's runs are counted under (docs/specs/017-telemetry/telemetry.md): the shared
// `Document` category every product's dashboard reads its items' events from, as Joined is.
export const AUTOMATIONS_TELEMETRY_CATEGORY = 'Document';
