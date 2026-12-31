// The verbs every product's CLI runs itself (each product's docs/specs/015-api/cli.md "Commands"): the guides, the skill
// file, any api route, the credential and the usage count. They are declared here so help and routing read one catalogue;
// their handlers need Node and are @liveworkspace/cli-kit's (`app/run`).
import { z } from 'zod';
import { defineVerb } from '../define';
import { columns } from '../listing';
import type { AgentProduct } from '../product';

export type LocalVerbsBinding = {
  product: AgentProduct;
  /** The guide topics, and what their one line in help says. */
  guides: { names: readonly string[]; summary: string };
};

export function createLocalVerbs({ product: { cli, collection }, guides }: LocalVerbsBinding) {
  const guide = defineVerb({
    id: 'guide',
    offline: true,
    summary: guides.summary,
    description: 'Prints the list of guide topics, or one topic.',
    behaviour: 'read',
    local: true,
    input: z.object({
      topic: z
        .enum(guides.names as [string, ...string[]])
        .optional()
        .describe('A topic'),
    }),
    output: z.object({ text: z.string() }),
    text: ({ text }) => [text],
    cli: {
      positionals: ['topic'],
      examples: [`${cli} guide`, `${cli} guide ${guides.names[0]}`],
      prints: 'the topics, or one topic',
    },
  });

  const skillPrint = defineVerb({
    id: 'skill.print',
    offline: true,
    summary: 'Print the agent skill file',
    description: 'Prints SKILL.md, the agent skill that says when and how to use this CLI.',
    behaviour: 'read',
    local: true,
    input: z.object({}),
    output: z.object({ text: z.string() }),
    text: ({ text }) => [text],
    cli: {
      positionals: [],
      examples: [`${cli} skill print`, `${cli} skill print > SKILL.md`],
      prints: 'the SKILL.md file',
    },
  });

  const skillInstall = defineVerb({
    id: 'skill.install',
    offline: true,
    summary: "Write the skill into an agent's skills directory",
    description: `Writes <dir>/${cli}/SKILL.md, overwriting only a ${cli} skill.`,
    behaviour: 'write',
    local: true,
    input: z.object({ to: z.string().optional().describe('The skills directory of your agent') }),
    output: z.object({ path: z.string() }),
    text: ({ path }) => [path],
    cli: {
      positionals: [],
      examples: [
        `${cli} skill install --to ~/.claude/skills`,
        `${cli} skill install --to ./.agents/skills`,
      ],
      prints: 'the path written',
    },
  });

  const apiCall = defineVerb({
    id: 'api',
    summary: 'Any api route, authenticated: the escape hatch',
    description:
      'Sends one request to an api path on the active host with the credential, and prints the body as sent.',
    behaviour: 'write',
    local: true,
    input: z.object({
      method: z.string().describe('GET, POST, PUT, PATCH or DELETE'),
      path: z.string().describe(`A path under /api, such as /${collection}`),
      body: z.string().optional().describe('A file with the request body, or - for stdin'),
    }),
    output: z.object({ text: z.string(), status: z.number() }),
    text: ({ text }) => [text],
    cli: {
      positionals: ['method', 'path'],
      examples: [
        `${cli} api GET /${collection}`,
        `${cli} api POST /${collection} --body body.json`,
      ],
      prints: 'the response body',
    },
  });

  const authLogin = defineVerb({
    id: 'auth.login',
    summary: 'Sign in: the browser, --device, or a token from stdin',
    description:
      'Signs in through the browser and stores the API token it gets for this profile; --device signs in with a code entered on another device; --with-token reads a token from stdin. The token is checked with the api, and the one it replaces is revoked.',
    behaviour: 'write',
    local: true,
    input: z.object({
      withToken: z.boolean().optional().describe('Read the token from stdin'),
      device: z.boolean().optional().describe('Sign in with a code entered on another device'),
    }),
    output: z.object({ host: z.string(), account: z.string() }),
    text: ({ host, account }) => [`signed in to ${host} as ${account}`],
    cli: {
      positionals: [],
      examples: [`${cli} auth login`, `${cli} auth login --device`],
      prints: 'the host and account signed in to',
    },
  });

  const authStatus = defineVerb({
    id: 'auth.status',
    summary: 'Who is signed in, where, and until when',
    description:
      'Prints the host, account, token name, its role and expiry, and where the credential comes from; never the secret.',
    behaviour: 'read',
    local: true,
    input: z.object({}),
    output: z.object({
      host: z.string(),
      account: z.string(),
      token: z.string(),
      role: z.string(),
      expires: z.string(),
      source: z.string(),
    }),
    text: (s) =>
      columns([
        ['host', s.host],
        ['account', s.account],
        ['token', s.token],
        ['role', s.role],
        ['expires', s.expires],
        ['source', s.source],
      ]),
    cli: {
      positionals: [],
      examples: [`${cli} auth status`, `${cli} auth status --json`],
      prints: 'host, account, token, role, expires, source',
    },
  });

  const authLogout = defineVerb({
    id: 'auth.logout',
    summary: 'Revoke the stored token and forget it',
    description: `Revokes the stored token with the api, then forgets it. A token from ${cli.toUpperCase()}_TOKEN is not the CLI's to revoke.`,
    behaviour: 'destructive',
    local: true,
    input: z.object({}),
    output: z.object({ host: z.string() }),
    text: ({ host }) => [`signed out of ${host}`],
    cli: {
      positionals: [],
      examples: [`${cli} auth logout`, `${cli} --profile work auth logout`],
      prints: 'the host signed out of',
    },
  });

  const telemetryVerb = (on: boolean) =>
    defineVerb({
      id: on ? 'telemetry.on' : 'telemetry.off',
      summary: on ? 'Count which commands succeed again' : 'Stop counting which commands succeed',
      description: on
        ? 'Turns the usage count back on for this machine: the name of each command that succeeds, sent to the active host.'
        : 'Turns the usage count off for this machine, after telling the host it was turned off.',
      behaviour: 'write',
      local: true,
      input: z.object({}),
      output: z.object({ telemetry: z.enum(['on', 'off']) }),
      text: ({ telemetry }) => [`telemetry ${telemetry}`],
      cli: {
        positionals: [],
        examples: [
          `${cli} telemetry ${on ? 'on' : 'off'}`,
          `${cli.toUpperCase()}_TELEMETRY=0 ${cli} auth status`,
        ],
        prints: `telemetry ${on ? 'on' : 'off'}`,
      },
    });

  return [
    guide,
    skillPrint,
    skillInstall,
    apiCall,
    authLogin,
    authStatus,
    authLogout,
    telemetryVerb(true),
    telemetryVerb(false),
  ] as const;
}
