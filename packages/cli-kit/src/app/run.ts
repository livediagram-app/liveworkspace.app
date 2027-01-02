// One command, start to end (each product's docs/specs/015-api/blueprints/cli.md "One command"): global flags, routing,
// help, the verb's input, the profile and credential, the host's capabilities, the handler, and what it prints. The
// exit code is one of eight; stdout carries data only. Every product's `main.ts` binds its verbs and its own handlers.

import type { ApiClient } from '@liveworkspace/api-client';
import type { VerbContext } from '@liveworkspace/agent-verbs/define';
import type { ReadCopies } from '@liveworkspace/agent-verbs/copies';
import { loadCapabilities } from '../capabilities';
import { CliError, formatError } from '../cli-error';
import { withTelemetry, type ConfigFile } from '../config-file';
import { resolveCredential, signInHint } from '../credentials';
import { debugLog, type DebugLog } from '../debug';
import { EXIT, exitCodeForStatus, type ExitCode } from '../exit-codes';
import { fieldsOf } from '../fields';
import { splitGlobals, type Globals } from '../globals';
import { bytesReader, bytesWriter, inputReader } from '../input';
import type { CliIo } from '../io';
import { parseVerbArgs } from '../parse-verb-args';
import { configDir } from '../paths';
import type { CliProduct } from '../product';
import { readConfig, resolveProfile, type Profile } from '../profiles';
import { transport } from '../transport';
import { isBelow, upgradeHint } from '../version';
import { isFileAnswer, writeFileAnswer } from './answer';
import { failureOf } from './failure-of';
import {
  callApi,
  guideOf,
  installSkill,
  login,
  logout,
  status,
  type Guides,
  type Skill,
} from './local-commands';
import { render } from './print';
import type { Routed } from './route';
import { reportApiFailure, sendCliUsed, setTelemetry, type TelemetrySink } from './telemetry';
import type { AnyVerb } from './verb';
import { pairWorkbench, type PairBinding, type PairInput } from './workbench-pair';

export type Input = Record<string, unknown>;

/** A verb's context over the product's read copies of `Tab`; none are kept where `Tab` is `never`. */
type RunContext<Tab> = VerbContext<[Tab] extends [never] ? never : ReadCopies<Tab>>;

/** What a handler the product supplies is given: a host that answered, a credential, and the verb's context. */
export type LocalRun<Io, Tab, Prepared> = {
  io: Io;
  ctx: RunContext<Tab>;
  api: ApiClient;
  apiBase: string;
  profile: Profile;
  json: boolean;
  log: DebugLog;
  // What `prepare` answered before the host was asked anything.
  prepared: Prepared;
};

export type CliBinding<Io extends CliIo, Tab, Prepared> = {
  product: CliProduct;
  /** The product's items: their collection on the api, the word a message calls several by, the format its hosts name
   *  (`documentFormat`) and the one this CLI writes. */
  items: { collection: string; words: string; formatKey: string; format: number };
  /** `dispatch/route`. */
  route: (words: readonly string[]) => Routed<AnyVerb>;
  help: {
    topHelp: () => string;
    resourceHelp: (resource: string) => string;
    // oxlint-disable-next-line typescript/no-explicit-any -- help reads the product's own verbs.
    verbHelp: (verb: any) => string;
  };
  guides: Guides;
  skill: Skill;
  /** Left out by a product whose items open in no workbench. */
  pairing?: Omit<PairBinding, 'product'>;
  /** An engine refusal's tool names, read as the commands that do the same (`output/tool-names`). */
  words: (text: string) => string;
  /** The api's no in the product's own words, where its answer carries only a code. Null: the kit's words. */
  refusal?: (error: unknown) => string | null;
  /** A pull file named as the item: read offline, or null when the input names none (CLI70). */
  pullFile: (
    io: Io,
    verb: AnyVerb,
    input: Input,
    log: DebugLog,
  ) => Promise<{ output: unknown } | null>;
  /** More verbs that reach no host; null for a verb that needs one. */
  offline?: (io: Io, verb: AnyVerb, input: Input, log: DebugLog) => Promise<unknown> | null;
  /** The store of what a verb read, for the next command to compare with (`fileReadCopies`); null where a product's
   *  verbs never do. */
  readCopies: (
    io: Io,
    product: CliProduct,
    profile: string,
    log: DebugLog,
  ) => RunContext<Tab>['copies'];
  /** What a verb reads before its host is asked anything (the repository's links); null for a product with nothing to. */
  prepare: (
    io: Io,
    verb: AnyVerb,
    input: Input,
    profile: Profile,
    config: ConfigFile,
  ) => Promise<Prepared>;
  /** The handlers the CLI supplies for the product's local verbs (CLI55), by verb id. */
  commands: Readonly<
    Record<string, (run: LocalRun<Io, Tab, Prepared>, input: Input) => Promise<unknown>>
  >;
};

// What a command reported to once it knew the host: the telemetry sink and the config that may turn it off.
type Reporting = { sink: TelemetrySink; config: ConfigFile; host: string };

function exitOf(verb: AnyVerb, output: unknown): ExitCode {
  if (verb.id === 'api') {
    const { status: answered } = output as { status: number };
    return answered >= 400 ? exitCodeForStatus(answered) : EXIT.done;
  }
  return (verb.exitCode?.(output) ?? EXIT.done) as ExitCode;
}

export function createRun<Io extends CliIo, Tab, Prepared = null>(
  binding: CliBinding<Io, Tab, Prepared>,
): (argv: readonly string[], io: Io) => Promise<ExitCode> {
  const { product, items, skill } = binding;
  const UPGRADE_HINT = upgradeHint(product.npmPackage);

  // The verbs that read no profile, no credential and no api.
  function runOffline(io: Io, verb: AnyVerb, input: Input, log: DebugLog): Promise<unknown> | null {
    if (verb.id === 'guide')
      return Promise.resolve(guideOf(product, binding.guides, input.topic as string | undefined));
    if (verb.id === 'skill.print') return Promise.resolve({ text: skill.render() });
    if (verb.id === 'skill.install')
      return installSkill(io, product, skill, input.to as string | undefined);
    return binding.offline?.(io, verb, input, log) ?? null;
  }

  async function writeTelemetrySetting(io: Io, on: boolean): Promise<void> {
    const dir = configDir(io, product);
    const path = `${dir}/config.toml`;
    await io.files.mkdir(dir, 0o700);
    await io.files.write(path, withTelemetry((await io.files.read(path)) ?? '', on));
  }

  async function runOnline(
    io: Io,
    verb: AnyVerb,
    input: Input,
    profile: Profile,
    log: DebugLog,
    reporting: (sink: TelemetrySink) => void,
    json: boolean,
    prepared: Prepared,
  ) {
    const caps = await loadCapabilities(io, product, items.formatKey, profile, log);
    const sink: TelemetrySink = { io, product, apiBase: caps.apiBase, log };
    reporting(sink);
    if (verb.id === 'telemetry.on' || verb.id === 'telemetry.off') {
      const on = verb.id === 'telemetry.on';
      return setTelemetry(on, sink, () => writeTelemetrySetting(io, on));
    }
    if (!caps.authEnabled)
      throw new CliError({
        exit: EXIT.auth,
        code: 'auth',
        message: `${profile.host} has no sign-in, so the CLI cannot act there`,
      });
    // A verb that works on the product's files reads and writes them in the bundled format; a host storing a newer one
    // would hand it items it cannot keep (step 6).
    const stored = caps[items.formatKey];
    if (verb.files && typeof stored === 'number' && stored > items.format) {
      log(`format refused ${stored} > ${items.format}`);
      throw new CliError({
        exit: EXIT.rejected,
        code: 'version',
        message: `${profile.host} stores ${items.words} in format ${stored}; this ${product.name} reads format ${items.format}`,
        hint: UPGRADE_HINT,
      });
    }
    const http = transport(io, caps.apiBase, log, product);
    if (verb.id === 'auth.login')
      return login(io, product, profile, http.forToken, input, caps.oauthIssuer, log);
    const credential = await resolveCredential(io, product, profile.name);
    log(`credential ${credential?.source ?? 'none'}`);
    if (!credential)
      throw new CliError({
        exit: EXIT.auth,
        code: 'auth',
        message: `not signed in to ${profile.host}`,
        hint: signInHint(product),
      });
    // `api` writes unless it only reads.
    const writes =
      verb.id === 'api' ? String(input.method).toUpperCase() !== 'GET' : verb.behaviour !== 'read';
    if (writes && caps.minVersion && isBelow(product.version, caps.minVersion)) {
      log(`floor refused ${product.version} < ${caps.minVersion}`);
      throw new CliError({
        exit: EXIT.rejected,
        code: 'version',
        message: `${profile.host} accepts writes from ${product.name} ${caps.minVersion} or later; this is ${product.version}`,
        hint: UPGRADE_HINT,
      });
    }
    // A stored credential is read again if the api refuses it mid-command; an env token cannot change.
    const api = http.forCredential(
      credential.token,
      credential.source === 'env'
        ? null
        : async () => (await resolveCredential(io, product, profile.name))?.token ?? null,
    );
    if (verb.id === 'auth.status') return status(io, product, profile, api, credential.source);
    if (verb.id === 'auth.logout') return logout(io, product, profile, api, credential.source);
    if (verb.id === 'api')
      return callApi(
        io,
        { product, collection: items.collection },
        api,
        input as { method: string; path: string; body?: string },
      );
    if (verb.id === 'workbench.pair' && binding.pairing)
      return pairWorkbench({ product, ...binding.pairing }, io, api, input as PairInput, json, log);
    const ctx: RunContext<Tab> = {
      api,
      host: profile.host,
      useShareCode: http.useShareCode,
      log,
      notice: (line) => io.stderr(`${line}\n`),
      now: io.now,
      newId: () => crypto.randomUUID(),
      sleep: io.sleep,
      readInput: inputReader(io),
      readBytes: bytesReader(io),
      writeBytes: bytesWriter(io),
      copies: binding.readCopies(io, product, profile.name, log),
    };
    const command = Object.hasOwn(binding.commands, verb.id)
      ? binding.commands[verb.id]
      : undefined;
    if (command)
      return command({ io, ctx, api, apiBase: caps.apiBase, profile, json, log, prepared }, input);
    return verb.run!(ctx, input);
  }

  // The verb's input from its words; a verb whose input takes `json` asks the api for JSON under --json.
  function inputOf(verb: AnyVerb, words: string[], globals: Globals): Input {
    const parsed = parseVerbArgs(product.name, verb, words) as Input;
    return globals.mode.json && fieldsOf(verb.input).some((f) => f.key === 'json')
      ? { ...parsed, json: true }
      : parsed;
  }

  return async function run(argv, io) {
    const log = debugLog(io, product);
    let host = 'the host';
    let json = false;
    // Set once the host is known, from inside runOnline.
    const reported: { current: Reporting | null } = { current: null };
    let verbId: string | null = null;
    try {
      const { globals, words } = splitGlobals(argv);
      json = globals.mode.json;
      if (globals.version) {
        io.stdout(`${product.version}\n`);
        return EXIT.done;
      }
      const routed = binding.route(words);
      if (routed.kind !== 'verb' || globals.help) {
        io.stdout(
          routed.kind === 'top'
            ? binding.help.topHelp()
            : routed.kind === 'resource'
              ? binding.help.resourceHelp(routed.resource)
              : binding.help.verbHelp(routed.verb),
        );
        return EXIT.done;
      }
      const { verb } = routed;
      verbId = verb.id;
      log(`command ${verb.id}`);
      const input = inputOf(verb, routed.rest, globals);
      // A pull file named as the item is read here, offline (CLI70).
      const pulled = await binding.pullFile(io, verb, input, log);
      let pending = pulled ? Promise.resolve(pulled.output) : runOffline(io, verb, input, log);
      if (!pending) {
        const config = await readConfig(io, product);
        const profile = resolveProfile(globals, io, config, product);
        host = profile.host;
        log(`profile ${profile.name} host ${profile.host} source ${profile.source}`);
        const prepared = await binding.prepare(io, verb, input, profile, config);
        pending = runOnline(
          io,
          verb,
          input,
          profile,
          log,
          (sink) => {
            reported.current = { sink, config, host: profile.host };
          },
          globals.mode.json,
          prepared,
        );
      }
      const value = await pending;
      if (isFileAnswer(value)) await writeFileAnswer(value, { io, name: product.name, argv, json });
      else io.stdout(render(verb, value, globals.mode));
      const code = exitOf(verb, value);
      log(`exit ${code}`);
      const reporting = reported.current;
      if (code === EXIT.done && reporting && !verb.id.startsWith('telemetry.'))
        await sendCliUsed(
          verb.telemetryType?.(input) ?? verb.id,
          reporting.sink,
          reporting.config,
          reporting.host,
        );
      return code;
    } catch (err) {
      const reporting = reported.current;
      if (reporting && verbId)
        await reportApiFailure(err, verbId, reporting.sink, reporting.config);
      const failure = failureOf(err, host, product, binding.refusal);
      log(`exit ${failure.exit} ${failure.code}`);
      io.stderr(formatError(failure, json, binding.words));
      return failure.exit;
    }
  };
}
