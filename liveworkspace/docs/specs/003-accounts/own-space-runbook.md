# Runbook: converting people's own spaces

How [own-space.md](own-space.md) is turned on, first on staging and then on production. Everything is off when the code
goes live, so merging and deploying change nothing for anyone. Each step says what good looks like and how to undo it.

Every command is run from `liveworkspace/apps/accounts` by someone signed in to wrangler on the liveworkspace account. It
only writes rows to the accounts database: the accounts Worker's cron, every 15 minutes, does the work. So a command
takes effect **within 15 minutes**, and an account asked for converts about **30 to 45 minutes** after, as the job waits
20 minutes for the tokens people already hold to run out. Nobody is signed out and nothing is down meanwhile.

`$ENV` below is `--staging` or `--production`. There is no default.

```sh
node scripts/own-spaces.ts status $ENV
```

## To stop everything

```sh
node scripts/own-spaces.ts off job $ENV
```

The job stops before its next account, and nothing part way is harmed: that account goes on from its last step when the
job is on again, and until then its files open as before.

The job also turns **itself** off, puts the account back and logs an error (`[own-space] counts differ`) when a count is
lower after than before. `status` then lists it under `problems` with what differed. Don't turn the job on again until
that is understood.

## To take back what was asked for

```sh
node scripts/own-spaces.ts clear $ENV
```

It takes back every account that hasn't started moving. One still waiting has had its space made already, so it is kept
as `cleared`, with the name its My Work had, and works as before. `status` counts those under `left`, as
`space_made_and_nothing_asked`, and the next `convert --next` takes them with the rest. An account put back on purpose is
not among them: only its id asks for it again.

Every command says how many accounts it really asked for. `convert`, `dry-run` and `put-back` name those they left alone,
which are part way through.

## Deploy order

Nothing is deployed by hand or in a special order. The index, media, subscription and every product's API deploy
together, and accounts after them. Meanwhile a new Worker may ask the old subscription Worker about `t:my_<id>`: it answers
with the same person's plan and usage, so nobody is refused or read as Free. Until accounts is deployed the new
subscription Worker can't ask how a payer stands, so Manage Billing on a space may say to try again and nobody's leaving is
noticed; its next sweep makes up for that.

- **Turn no switch on until every one of these deploys has succeeded.** The old subscription Worker answers `404` to a
  conversion, which accounts takes to mean that Pro is off.
- **Once an account is converted, or a sign-up has made a space, never roll the index, media or subscription back to before
  this change.** The old code looks only in the old form, so a converted person would read as Free with no files. Put the
  accounts back first, or fix forward.

## 1. Before anything

1. The accounts, index, media and subscription Workers, and every product's, are deployed from this change. A Worker from
   before doesn't know the new form.
2. `status` answers, with no switch on.

## 2. Staging, the whole way

1. **Count.** `on job`, then `dry-run --next 5000`. Wait for the next run or two.
   Good: every account is `counted`, `problems` is empty. Keep the output.
2. **Convert everyone.** `convert --next 5000`. Repeat until `left` says no account is left.
   Good: every account is `done`, `problems` is empty.
3. **Time it.** From `status`: `average_ms`, `longest_ms`, and `first_done` to `last_done` against how many accounts.
   [How long production takes](#how-long-production-takes) turns that into an estimate. **Tell Thomas before step 4.**
4. **Compare.** `show <id>` for a few accounts, one of them shared, one with Pro and one with much in its Trash and
   Archive: `before` and `after` match but for `old`, which is 0. Open each in the browser.
5. **Undo.** `put-back <id>...` for those. Good: `put_back`. An `error` of `left 3` is not a fault: three things made
   since stay where they are, and everyone still opens them. Open them again.
6. **Convert again.** `convert <id>...` for the same ones, `on signups`, make a new account, and look at both.
7. **Guests.** `on guests`, then `convert --next 5000 --guests`. As a guest, make a file; sign up; the file is there.

## 3. Production

Wait after each step, a day where it says so. `status` between them: `problems` stays empty.

1. **New sign-ups.** `on signups`. Good: a new account's space is named after it, and what it makes is there after a
   reload. Undo: `off signups`. Those made keep their space, which works either way.
2. **Thomas's own account.** `on job`, `dry-run <id>`, then `convert <id>`. Good: `done`, and every product looks right to
   him, on a phone too. **Pause a day.** Undo: `put-back <id>`.
3. **Ten accounts.** `convert --next 10`. `show` each. Pause a day.
4. **Small batches, growing only while every one is `done`:** 50, 200, 1,000, then up to 5,000 at a time. `--next` takes the
   oldest accounts that nothing has been asked for.
5. **Those who gave up.** `problems` names any that stopped after five tries (a service was away). `retry`.
6. **Guests, last.** `on guests`, then `convert --next 5000 --guests` until none is left.
7. **A day later, count again.** `status`: every number under `left` is 0, `space_made_and_nothing_asked` and
   `services_to_tell` included. Then `off job`.

`alone` counts files archived before spaces had an Archive, which only their owner saw. They join their space's Archive as
it is converted, and the index's cron moves the rest, so the number falls to 0 by itself.

## Putting accounts back

```sh
node scripts/own-spaces.ts put-back user_... $ENV
```

- It needs the job on. `clear` first if others are waiting to convert that shouldn't
  ([above](#to-take-back-what-was-asked-for)).
- One part way through can be put back once it has given up (`tries` is 5). Before that it is left to finish.
- What was converted and hasn't changed since goes back as it was. What is new, or somebody else's, stays, with the
  folders it is in, and everyone who could open it still can.
- The old name comes back each time, unless an admin has changed the space since it last converted.
- An account whose first person has since been removed from the space, or is no longer one of its admins, is refused
  (`not_theirs_to_put_back`): the old form would give the space back to them alone.
- Their plan, usage and Stripe customer go back with it. Nobody is charged for either way.

## How long production takes

```
minutes = 30 + 15 x (accounts / accounts in one run)
accounts in one run = the smaller of 240,000 / average_ms and what staging managed between two runs
```

Guests go five at a time: 1,200,000 / average_ms in one run, and never more than 600.

A run works for 4 minutes of every 15. It is the pauses above that take the days, not the job.
