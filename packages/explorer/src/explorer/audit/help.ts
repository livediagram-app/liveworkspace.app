// The Audit Log's help article (team-audit-log.md "The help article"): beside the team's own, in the same help centre
// (`…/help/collaboration/teams/audit-log/`). A team's page and an organisation's both link it.

/** The Audit Log's article in the help centre `help` (any article's address) is in; undefined without one. */
export function auditHelpOf(help: string | undefined): string | undefined {
  const at = help?.indexOf('/help/') ?? -1;
  return at < 0 ? undefined : `${help!.slice(0, at)}/help/collaboration/teams/audit-log/`;
}
