// A site's Automations rules for agents (docs/specs/013-workspace/automations.md "Agents"): the shared rule run
// and tools (@liveworkspace/agent-verbs/rules, ./mcp/rule-tools) bound to this product's words, its kinds
// (@livesites/design/automations) and its templates, so the MCP's list_rules and change_rules and the CLI's
// `rule` verbs describe and read the same rules.
import { createRuleRun, type RuleProduct } from '@liveworkspace/agent-verbs/rules';
import { createRuleVerbs } from '@liveworkspace/agent-verbs/verbs/rule';
import { KINDS, SITE_TEMPLATES as RULE_TEMPLATES } from '@livesites/design/automations';
import { SITE_TEMPLATES } from '@livesites/templates/site';
import { resolveSite } from '../addressing';
import { AGENT_PRODUCT } from '../agent-product';
import { apiRefusalOf } from '../api-refusal';
import type { Verb } from '../define';

export const RULE_PRODUCT: RuleProduct = {
  product: AGENT_PRODUCT,
  kinds: KINDS,
  templates: SITE_TEMPLATES.map((t) => ({ kind: t.id, title: t.name })),
  // The Templates gallery's own, so what an agent starts is what a person would.
  starters: RULE_TEMPLATES,
};

export const ruleRun = createRuleRun(RULE_PRODUCT, apiRefusalOf);

/** The `rule` verbs (docs/specs/015-api/cli.md "Commands"): the shared verbs over this product's addressing. */
export const ruleVerbs = createRuleVerbs({
  rules: RULE_PRODUCT,
  run: ruleRun,
  arg: 'site',
  resolveFile: resolveSite,
}) as unknown as Verb[];
