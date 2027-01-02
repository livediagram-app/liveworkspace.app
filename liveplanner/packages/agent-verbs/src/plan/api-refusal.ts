// The api's refusals as agents read them (docs/specs/026-plan/plan-agents.md "Errors that teach"): what was wrong
// and the next call to make, the same words on the CLI and the MCP. A 5xx or anything not from the api is not a
// refusal: the caller lets it throw.
import { ApiError, READ_ONLY_TOKEN_CODE, READ_ONLY_TOKEN_WORDS } from '@liveworkspace/api-client';
import {
  ITEM_CHECKLIST_MAX,
  ITEM_CHECKLIST_TEXT_MAX,
  ITEM_DESCRIPTION_MAX,
  ITEM_TITLE_MAX,
  ITEM_UNKNOWN_STRING_MAX,
  PLAN_FIELDS_BYTES,
  fieldLimitWords,
  readFieldLimit,
  type FieldLimit,
} from '@liveplanner/items';
import {
  archiveRefusalWords,
  createDeleteRefusal,
  shareRefusalWords,
} from '@liveworkspace/agent-verbs/api-refusal';
import { AGENT_PRODUCT } from '../agent-product';
import { VerbRefusal } from '../define';
import { SHEET_REFUSAL_WORDS } from '../sheets/sheet-refusals';

const n = (x: number) => x.toLocaleString('en-GB');

// The limits change_items' description and a refused field value state (docs/specs/015-api/mcp-server.md §4.9b).
export const FIELD_LIMITS =
  `A title holds up to ${n(ITEM_TITLE_MAX)} characters, the description and a Long Text field ` +
  `${n(ITEM_DESCRIPTION_MAX)} (as plain text, once Markdown is read), a Text field ${n(ITEM_UNKNOWN_STRING_MAX)}, ` +
  `and a checklist ${ITEM_CHECKLIST_MAX} rows of up to ${ITEM_CHECKLIST_TEXT_MAX} characters.`;

export const FIELD_HINT =
  'Fields: title, description, status (a column name), assignee (a name), priority (urgent|high|medium|low), ' +
  'labels, estimate (0-999), start and due (YYYY-MM-DD), color (a Plan swatch), checklist [{text,done}], ' +
  `parent (#number of a Project), and the card type's custom fields by name. ${FIELD_LIMITS}`;

// A field id as the card shows it (@liveplanner/items field-namer.ts), for item-changes.ts.
export { fieldNamer } from '@liveplanner/items';

const BY_CODE: Readonly<Record<string, string>> = {
  status_excluded:
    "the item's card type does not use that column: pick another, or allow it with change_card_types " +
    '(set statuses).',
  field_calculated:
    'a calculated field is worked out from the plan (the cards linking here, or its formula), never set: leave it ' +
    'out of fields. list_items lists its value.',
  type_invalid: 'that is not a card type id. list_items lists the card types.',
  title_required: 'an item needs a title.',
  field_required:
    'a required custom field would be left empty: give it a value, named as the field is. list_items marks each ' +
    'required field (required: true).',
  blocks_cycle:
    'those cards would block each other in a loop (A blocks B blocks A): leave one link out. list_items lists ' +
    'what each card blocks (blocks).',
  item_types_invalid: 'the card types would break a rule.',
  item_types_stale:
    'someone else kept changing the card types at the same moment: list_items reads them again, then retry.',
  place_invalid: 'the column or position is not valid.',
  // Card fields across plans (docs/specs/026-plan/item-types.md "Card fields across plans", "The same space").
  link_plan_other_space:
    "that plan is in another space: a field can link only to plans in this plan's space, the same team's or, " +
    "outside a team, the same person's own. find_projects lists the plans; keep linkPlan to one beside this plan.",
  link_plan_unreadable:
    "you can't open that plan, so a field can't link to it (or to its cards). find_projects lists the plans you can.",
  link_card_missing:
    'a card field names a card that the other plan does not hold. list_items there lists its cards.',
  fields_too_large:
    'the card would hold more than its 64 KB of fields: shorten the longest (a description, a Long Text field, ' +
    'checklist rows).',
  // The plan fields budget (docs/specs/026-plan/items.md "Limits").
  plan_full:
    `the plan's cards together hold the most a plan can (${PLAN_FIELDS_BYTES / 1024 / 1024} MB of fields). ` +
    'Shorten long descriptions or Long Text fields, empty or delete cards no longer needed, or put new cards in ' +
    'another plan (create_project). Moving cards between columns still works.',
  ...SHEET_REFUSAL_WORDS,
  // Forms (docs/specs/030-forms/forms.md "Agents").
  form_locked:
    'this form is taking responses, so only its settings can change. Close it with share_form (action "close") ' +
    'first: its link stays, and publish opens it again.',
  form_changed:
    'someone changed the form since it was read: read_form again, then redo the change.',
  client_outdated:
    'the form holds a question this version does not know and would drop: update it, then read the form again.',
  form_not_ready: 'the form is not ready to publish: read_form lists its problems.',
  form_destination_missing: 'responses have nowhere to go: set respondsTo with change_form.',
  form_suspensions:
    "this plan's form links were suspended twice after reports, so it cannot publish another.",
  form_already_published: 'the form already has a link: read_form gives it.',
  form_closed:
    'the board, column, card type or sheet its responses go to is gone: read_form lists the problem.',
  form_not_published: 'the form has no link: publish it with share_form first.',
  round_changed:
    'someone else has just started a round: read_form_results lists them. Start another only if you still mean to.',
  round_name_taken: 'the form already has a round with that name.',
  rounds_full: 'the form has as many rounds as it can hold.',
  form_full: 'the board or sheet its responses go to is full.',
  form_busy: 'the form is busy: wait a minute, then try again.',
  not_a_form_tab: 'that tab holds no form: add one with add_form.',
  // Archived (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Archived").
  ...archiveRefusalWords(AGENT_PRODUCT),
  ...shareRefusalWords(AGENT_PRODUCT),
  [READ_ONLY_TOKEN_CODE]: READ_ONLY_TOKEN_WORDS,
};

const BY_STATUS: Readonly<Record<number, string>> = {
  401: 'the token is not accepted: sign in again.',
  403: 'you may view this plan but not change it (or not this part of it), or it is no longer shared with you.',
  404: 'no such plan or item, or it is not shared with you. find_projects lists them.',
  410: 'that plan is in the Trash: restore it with restore_project first.',
  413: 'that is more than the plan can hold.',
  // A burst past the per-token limit (docs/specs/015-api/public-api-and-tokens.md §3.5): the window is a minute.
  429: 'too many calls in the last minute (the limit is per token). Wait about a minute, then make the same call again.',
};

interface ApiRefusal {
  code: string;
  message: string;
}

// The field a refusal names, the limit its value broke (docs/specs/026-plan/items.md "Limits") and the words it
// carries (`message`), from the api's body.
function refusedFieldOf(body: string): { field?: string; limit?: FieldLimit; message?: string } {
  try {
    const parsed: unknown = JSON.parse(body);
    if (!parsed || typeof parsed !== 'object') return {};
    const {
      field,
      limit: raw,
      message,
    } = parsed as { field?: unknown; limit?: unknown; message?: unknown };
    const limit = readFieldLimit(raw);
    return {
      ...(typeof field === 'string' && field ? { field } : {}),
      ...(limit ? { limit } : {}),
      ...(typeof message === 'string' && message ? { message } : {}),
    };
  } catch {
    return {};
  }
}

// `nameOf` names a field id as the card shows it ("Solution" for `f-solution`), so a value refused for its length or
// count says which field and why (docs/specs/026-plan/plan-agents.md "Errors that teach"); without it, the id.
export function apiRefusalOf(
  err: unknown,
  nameOf: (field: string) => string = (field) => field,
): ApiRefusal | null {
  // A refusal a shared verb words itself (a picture too large, a full gallery), said as it is.
  if (err instanceof VerbRefusal) return { code: err.code, message: err.message };
  if (!(err instanceof ApiError) || err.status >= 500) return null;
  const code = err.code ?? `http_${err.status}`;
  const { field, limit, message } = refusedFieldOf(err.body);
  // A state's Entry Rules (docs/specs/026-plan/card-conditions.md "Agents"): the api's words name the rule missed.
  if (code === 'status_condition') {
    const said = message ?? "the card doesn't meet that state's Entry Rules";
    return {
      code,
      message:
        `The api refused it: ${said}. Set that field on the card first (change_items set), then move it; ` +
        "list_items lists each card type's entryRules.",
    };
  }
  if (field && limit)
    return { code, message: `The api refused it: ${fieldLimitWords(nameOf(field), limit)}` };
  const known = (err.code && BY_CODE[err.code]) || BY_STATUS[err.status];
  if (known) return { code, message: `The api refused it: ${known}` };
  if (
    err.code &&
    /field|value|label|checklist|estimate|priority|date|colou?r|title/.test(err.code)
  ) {
    const which = field ? `the value of ${nameOf(field)}` : 'a field value';
    return { code, message: `The api refused ${which} (${err.code}). ${FIELD_HINT}` };
  }
  return { code, message: `The api refused it (${code}).` };
}

// Why a delete of a plan or one of its tabs was refused (@liveworkspace/agent-verbs/api-refusal).
export const deleteRefusal = createDeleteRefusal(AGENT_PRODUCT);
export { namedDeleteRefusal } from '@liveworkspace/agent-verbs/api-refusal';
