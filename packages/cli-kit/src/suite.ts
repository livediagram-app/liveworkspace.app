// The one CLI every app's commands ship in (liveworkspace/docs/specs/023-cli/cli.md): the `liveworkspace` package,
// its version, its shared config folder and environment, and the OAuth client it signs in as.

// A release build sets the version it publishes (liveworkspace/apps/cli/scripts/build.mjs); tests and source runs
// read the package.json version written below, which apps/cli's tests keep equal to its package.json.
declare const __LIVEWORKSPACE_CLI_VERSION__: string | undefined;

const SOURCE_VERSION = '0.4.0';

export const SUITE = {
  // The command, and the name of the shared config folder and keychain service.
  name: 'liveworkspace',
  // LIVEWORKSPACE_TOKEN, LIVEWORKSPACE_DEBUG, ...: read before each app's own.
  envPrefix: 'LIVEWORKSPACE',
  // Published unscoped, so `npx liveworkspace` finds its command among the package's seven.
  npmPackage: 'liveworkspace',
  version:
    typeof __LIVEWORKSPACE_CLI_VERSION__ === 'string'
      ? __LIVEWORKSPACE_CLI_VERSION__
      : SOURCE_VERSION,
  // The one MCP's built-in client for this CLI (liveworkspace/apps/mcp/src/oauth.ts).
  clientId: 'liveworkspace-cli',
  issues: 'https://github.com/livediagram-app/liveworkspace.app/issues',
  // The CLI's documentation, in the help centre (liveworkspace/docs/specs/023-cli/cli.md "The CLI docs"): help and
  // hints link to it.
  guide: 'https://www.liveworkspace.app/help/developers/cli/',
} as const;

/** A page of the CLI docs under the overview, by its path: the overview itself without one. */
export const guidePage = (slug?: string): string => (slug ? `${SUITE.guide}${slug}/` : SUITE.guide);

/** An app's own CLI page, in that app's help centre, where its commands read in its own words. */
export const appGuidePage = (app: string): string =>
  `https://www.${app}.app/help/developers/${app === 'liveknowledge' ? 'liveknowledge-cli' : 'cli'}/`;

export const SUITE_SOURCE_VERSION = SOURCE_VERSION;
