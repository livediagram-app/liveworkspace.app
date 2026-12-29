// livesites as the shared verbs name it (@liveworkspace/agent-verbs/product): its CLI, and what its api and links
// call its files. Every shared module this package binds takes it, so the words its CLI and MCP print stay its own.
import type { AgentProduct } from '@liveworkspace/agent-verbs/product';

export const AGENT_PRODUCT = {
  cli: 'livesites',
  noun: 'design',
  collection: 'designs',
  // What a person makes in livesites is a site (docs/specs/003-system-architecture/domain-language.md "Site"): every
  // word an agent reads says so, and the CLI's resource is `site`. The api's noun stays the fork's `design`.
  word: 'site',
  words: 'sites',
  resource: 'site',
} as const satisfies AgentProduct;
