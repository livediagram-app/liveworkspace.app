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
import { DESIGN_TRIGGERS } from './triggers';

// The fork's Add a Tab from a Template, which a rule saved before livesites had one tab may still hold: it loads and
// shows as not available, is skipped when the rule runs, and is refused when the rule is saved again
// (docs/specs/013-workspace/automations.md "Steps of its own").
export const ADD_TAB_UNAVAILABLE: UnavailableStep = {
  kind: 'add_tab',
  name: 'Add a Tab from a Template',
  reason: "A site has one page tree in one tab, so a rule can't add a tab. Remove this step.",
};

export const KINDS: ItemKinds = defineItemKinds({
  itemWord: 'design',
  collab: true,
  tabTemplates: false,
  triggers: DESIGN_TRIGGERS,
  unavailableSteps: [ADD_TAB_UNAVAILABLE],
});

// The telemetry category a design's runs are counted under (docs/specs/017-telemetry/telemetry.md): the shared
// `Document` category every product's dashboard reads its items' events from, as Joined is.
export const AUTOMATIONS_TELEMETRY_CATEGORY = 'Document';
