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
7. **A day later, count again.** `status`: `left` is 0 and `services_to_tell` is 0. Then `off job`.

Keep the output of `alone`: files archived before spaces had an Archive, which only their owner sees. The job leaves them
as they are and Thomas decides what becomes of them.

## Putting accounts back

```sh
node scripts/own-spaces.ts put-back user_... $ENV
```

- It needs the job on. `clear` first if others are waiting to convert that shouldn't: it forgets what was asked for and
  hasn't started moving.
- What was converted and hasn't changed since goes back as it was. What is new, or somebody else's, stays, with the
  folders it is in, and everyone who could open it still can.
- An account whose first person has since been removed from the space, or is no longer one of its admins, is refused
  (`not_theirs_to_put_back`): the old form would give the space back to them alone.
- Their plan, usage and Stripe customer go back with it. Nobody is charged for either way.

## How long production takes

```
minutes = 30 + 15 x (accounts / accounts in one run)
accounts in one run = the smaller of 240,000 / average_ms and what staging managed between two runs
```

A run works for 4 minutes of every 15. It is the pauses above that take the days, not the job.
