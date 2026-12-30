// @livesites/edit-operations: an agent's edits to a site (docs/specs/024-agents/site-for-agents.md), read from the wire
// and applied to a tab: its site changes, and its tab's style.
export * from './site';
export { applyTabStyle, parseTabStyleRequest } from './tab-style';
