# Agents

Follow the references below only as needed; never upfront.

An **agent** is a program acting for a person through an API token: an MCP client, a CLI caller, a script
([Domain language](../003-system-architecture/domain-language.md#agents)). These specs define how an agent reads,
changes and discusses a site, alone or beside people editing it live. The front doors are the
[CLI](../015-api/cli.md) and the [MCP server](../015-api/mcp-server.md); the research behind them is in
`docs/research/agent-cli/`.

- ./agent-changesets.md - when an agent's write reaches a tab's elements: revisions, the merge on save, the room, revert
- ./agent-presence.md - when showing an agent to people: attribution as its owner, presence, comments
- ./site-views.md - when an agent reads a site as text: the overview, its comments, refs, budgets
- ./site-for-agents.md - when an agent reads or changes a site's model: the site view, change_site, publish_site,
  style_site, and why nothing draws elements
- ./blueprints/README.md - when implementing an agents spec from its blueprint
