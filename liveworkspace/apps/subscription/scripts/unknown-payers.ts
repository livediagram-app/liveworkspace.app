// Lists the subscriptions whose payer could not be worked out, or whose payer's start isn't known, and any whose payer
// has gone and is not stopped yet
// (liveworkspace/docs/specs/019-subscription/subscription.md "Whose card pays"). It only reads: one SELECT, through
// wrangler, signed in as whoever runs it.
//
//   node scripts/unknown-payers.ts              # production
//   node scripts/unknown-payers.ts --staging
//   node scripts/unknown-payers.ts --local      # this machine's database
//
// To settle one: in Stripe, open the subscription and add `payer` to its metadata, the account's id. The sweep reads it
// within a day. For a payer whose start isn't known, add `paying_since` there too, a day (2026-11-03): until then they are
// not taken to have left while they run the space's organisation. For one the safety stop holds, check at accounts that
// they really left; to stop it yourself, have Stripe cancel it at the end of its period.

import { spawnSync } from 'node:child_process';

const SQL = `SELECT s.owner, s.provider_ref AS subscription, s.state, s.subscribed_by AS started_by,
  date(s.period_end / 1000, 'unixepoch') AS paid_to,
  CASE WHEN p.left_at IS NOT NULL THEN 'left, and not confirmed stopped'
    WHEN p.held_at IS NOT NULL THEN 'reads as gone, and held: too many did at once'
    WHEN p.subscription IS NULL THEN 'not looked at yet'
    WHEN p.account IS NOT NULL THEN 'when their card began paying is not known'
    WHEN p.unknown_why = 'card_changed' THEN 'the card was changed after the checkout'
    WHEN p.unknown_why = 'left_unconfirmed' THEN 'whoever started it has left, and the card can not be confirmed as theirs'
    ELSE 'nobody is named on it' END AS why
  FROM subscriptions s LEFT JOIN subscription_payers p ON p.subscription = s.provider_ref
  WHERE s.provider = 'stripe' AND s.state != 'ended'
    AND (p.subscription IS NULL OR p.account IS NULL OR (p.left_at IS NOT NULL AND p.stopped_at IS NULL)
      OR p.held_at IS NOT NULL OR (p.paying_since IS NULL AND p.left_at IS NULL AND s.owner LIKE 't:%'))
  ORDER BY s.owner`.replace(/\s+/g, ' ');

const args = new Set(process.argv.slice(2));
const staging = args.has('--staging');
const run = spawnSync(
  'wrangler',
  [
    'd1',
    'execute',
    staging ? 'liveworkspace-subscription-staging' : 'liveworkspace-subscription',
    ...(staging ? ['--env', 'staging'] : []),
    args.has('--local') ? '--local' : '--remote',
    '--json',
    '--command',
    SQL,
  ],
  { encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] },
);
if (run.error) throw run.error;
if (run.status !== 0) {
  console.error(run.stdout);
  process.exit(run.status ?? 1);
}
const [answer] = JSON.parse(run.stdout) as { results: Record<string, string | null>[] }[];
const found = answer?.results ?? [];
if (found.length === 0)
  console.log(
    'Every subscription has a known payer and start, and nobody who left is still to be stopped.',
  );
else {
  console.table(found);
  console.log(`${found.length} to look at.`);
}
