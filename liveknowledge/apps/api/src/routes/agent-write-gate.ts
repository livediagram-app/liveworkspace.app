// How far an agent may change a page itself (docs/specs/030-knowledgebase/ai-editing.md, docs/specs/024-agents/
// knowledgebase-for-agents.md `write_page`): the knowledgebase's AI Editing over every write made with an API token.
// The token's scopes have already decided whether it writes at all (gateWrite); this narrows it further, never widens.
//   suggest     every token write of a page is refused: the agent suggests the change for a person to accept
//   unverified  a rewrite (an article write, a version restore) of a Verified or Review Due page is refused
//   any         every write the scopes allow
import {
  aiEditingOf,
  parseKnowledgeFields,
  trustState,
  verificationOn,
  type AiEditing,
} from '@liveknowledge/knowledge';
import { AI_EDITING_NAMES } from '@liveknowledge/document';
import { json } from '../responses';
import type { DocumentDTO } from '../types';
import { writesPages, type DocumentAccess } from './context';

/** `rewrite` replaces a page's writing (an article write, a version restore); `other` is every other token write of
 *  a page (a cover alone, the Pages route's page changes, a changeset). */
type AgentWriteKind = 'rewrite' | 'other';

// Each refusal ends by naming the setting's own tool, for when the person asks agents to change pages here (ai-editing.md
// "For agents", Work Tracker 1657). The CLI says its command for it (tool-names.ts).
const SUGGEST_INSTEAD =
  'Suggest the change instead with suggest_edit, for a person to accept. If the person asks you to let agents change pages here, set_ai_editing changes this setting (an Editor’s connection).';

const LEVEL_NAME = AI_EDITING_NAMES;

const refused = (
  document: DocumentDTO,
  tabId: string,
  level: AiEditing,
  code: string,
  message: string,
  extra: object = {},
): Response => {
  console.info('[pages-agent] refused', { documentId: document.id, tabId, code, level, ...extra });
  return json({ error: code, message }, { status: 409 });
};

/** Why the knowledgebase's AI Editing keeps an agent from this write, without saying it: null when it may go ahead. */
type WriteBlock =
  { level: 'suggest' } | { level: 'unverified'; state: 'verified' | 'review-due'; off: boolean };

function writeBlockOf(
  document: DocumentDTO,
  tabId: string,
  kind: AgentWriteKind,
): WriteBlock | null {
  const level = aiEditingOf(document.knowledgeSettings);
  if (level === 'suggest') return { level };
  if (level === 'any' || kind === 'other') return null;
  const fields = parseKnowledgeFields(document.tabs.find((t) => t.id === tabId)?.knowledge);
  const state = trustState(fields, document.knowledgeSettings.reviewEvery, Date.now()).state;
  if (state === 'never-verified') return null;
  // Verification off (a Review Period of Never): a person still vouched for it, and the agent was told `off`.
  return {
    level,
    state: state === 'verified' ? 'verified' : 'review-due',
    off: !verificationOn(document.knowledgeSettings.reviewEvery),
  };
}

/** Whether `write_page` rewrites this page for an agent holding `write` now (the read's and the create's `aiWrite`,
 *  ai-editing.md "For agents"): the same rule as the refusal below, asked without a log line. A page not yet in the
 *  document (one just made) reads as never verified. */
export function agentMayRewrite(document: DocumentDTO, tabId: string): boolean {
  return writeBlockOf(document, tabId, 'rewrite') === null;
}

/** The read's and the create's `aiWrite`: whether `write_page` takes this page for this caller now. A person in
 *  person writes as their role does; a token needs `write` and the knowledgebase's AI Editing to reach the page. */
export function aiWriteFor(
  grant: Pick<DocumentAccess, 'role' | 'scopes'>,
  document: DocumentDTO,
  tabId: string,
): boolean {
  if (!writesPages(grant)) return false;
  return (
    grant.scopes === null || (grant.scopes.includes('write') && agentMayRewrite(document, tabId))
  );
}

/** The refusal an agent's write meets under the knowledgebase's AI Editing, or null when it may go ahead. */
export function agentWriteRefusal(
  document: DocumentDTO,
  tabId: string,
  kind: AgentWriteKind,
): Response | null {
  const block = writeBlockOf(document, tabId, kind);
  if (!block) return null;
  if (block.level === 'suggest')
    return refused(
      document,
      tabId,
      block.level,
      'ai_editing_suggest_only',
      `This knowledgebase's AI Editing setting is ${LEVEL_NAME.suggest}, so agents do not change pages directly. ${SUGGEST_INSTEAD}`,
    );
  const { state, off } = block;
  const code = state === 'verified' ? 'page_verified' : 'page_review_due';
  const setting = `this knowledgebase's AI Editing setting is ${LEVEL_NAME.unverified}`;
  return refused(
    document,
    tabId,
    block.level,
    code,
    off
      ? `A person verified this page before verification was turned off, and ${setting}, so an agent does not rewrite it. ${SUGGEST_INSTEAD}`
      : state === 'verified'
        ? `This page is verified, and ${setting}, so an agent does not rewrite it. ${SUGGEST_INSTEAD}`
        : `This page is due for review, and ${setting}, so an agent does not rewrite it until a person has looked at it. ${SUGGEST_INSTEAD}`,
    { off },
  );
}
