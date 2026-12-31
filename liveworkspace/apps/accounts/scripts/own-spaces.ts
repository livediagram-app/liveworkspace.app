// Turns people's own spaces on and off, and runs the conversion of the accounts from before
// (liveworkspace/docs/specs/003-accounts/own-space-runbook.md, which says when to run each and what good looks like). It
// only writes rows to the accounts database, through wrangler, signed in as whoever runs it: the Worker's 15-minute cron
// does the work.
//
//   node scripts/own-spaces.ts status
//   node scripts/own-spaces.ts on|off signups|guests|job
//   node scripts/own-spaces.ts dry-run <id>... | dry-run --next 100
//   node scripts/own-spaces.ts convert <id>... | convert --next 100 [--guests]
//   node scripts/own-spaces.ts show <id>
//   node scripts/own-spaces.ts put-back <id>...
//   node scripts/own-spaces.ts clear        # take back what was asked for and hasn't started moving
//   node scripts/own-spaces.ts retry        # try again what gave up
//
// Which database is always named: --local, --staging or --production.

import { spawnSync } from 'node:child_process';
import {
  type Action,
  askedFor,
  askNextSql,
  askSql,
  CLEAR_SQL,
  RETRY_SQL,
  showSql,
  STATUS_SQL,
  switchSql,
} from '../src/own-spaces/control.ts';

const args: string[] = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const where = ['--local', '--staging', '--production'].filter((f) => flags.has(f));
const nextAt = args.indexOf('--next');
const words = args.filter((a, i) => !a.startsWith('--') && (nextAt < 0 || i !== nextAt + 1));
const [command, ...rest] = words;

function stop(message: string): never {
  console.error(message);
  return process.exit(1) as never;
}
if (where.length !== 1) stop('Say which database: --local, --staging or --production.');

function ask(sql: string): Record<string, unknown>[] {
  const staging = where[0] === '--staging';
  const run = spawnSync(
    'wrangler',
    [
      'd1',
      'execute',
      staging ? 'liveworkspace-accounts-staging' : 'liveworkspace-accounts',
      ...(staging ? ['--env', 'staging'] : []),
      where[0] === '--local' ? '--local' : '--remote',
      '--json',
      '--command',
      sql.replace(/\s+/g, ' ').trim(),
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['inherit', 'pipe', 'inherit'] },
  );
  if (run.error) throw run.error;
  if (run.status !== 0) stop(run.stdout);
  const [answer] = JSON.parse(run.stdout) as { results: Record<string, unknown>[] }[];
  return answer?.results ?? [];
}

function asks(action: Action): void {
  const now = Date.now();
  const next = Number(args[nextAt + 1]);
  const asked = ask(
    nextAt < 0 ? askSql(rest, action, now) : askNextSql(next, flags.has('--guests'), action, now),
  );
  console.log(askedFor(asked, nextAt < 0 ? rest : next));
  console.log('The cron takes it up within 15 minutes while the job is on.');
  console.table(ask(STATUS_SQL.job));
}

const COMMANDS: Record<string, () => void> = {
  status() {
    for (const [title, sql] of Object.entries(STATUS_SQL)) {
      console.log(`\n${title}`);
      console.table(ask(sql));
    }
  },
  on: () => turn(true),
  off: () => turn(false),
  'dry-run': () => asks('dry_run'),
  convert: () => asks('convert'),
  'put-back': () => asks('put_back'),
  show() {
    const rows = ask(showSql(rest[0] ?? ''));
    if (rows.length === 0) console.log('Nothing was asked for that account.');
    for (const row of rows) console.log(JSON.stringify(row, null, 2));
  },
  clear() {
    const cleared = CLEAR_SQL.flatMap((sql) => ask(sql));
    console.log(`Took back ${cleared.length}.`);
    console.table(ask(STATUS_SQL.job));
  },
  retry() {
    console.log(`Trying ${ask(RETRY_SQL).length} again.`);
    console.table(ask(STATUS_SQL.job));
  },
};
function turn(on: boolean): void {
  ask(switchSql(rest[0] ?? '', on, Date.now()));
  console.table(ask(STATUS_SQL.switches));
}

const run = COMMANDS[command ?? ''];
if (run) run();
else stop(`Commands: ${Object.keys(COMMANDS).join(', ')}.`);
