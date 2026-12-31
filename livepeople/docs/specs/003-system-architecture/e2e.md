# End-to-end tests

Playwright drives livepeople's real build against its real API Worker and liveworkspace's index, all on this machine.
`livepeople/scripts/e2e-stack.mjs` holds livepeople's settings for the stack every product shares
(`scripts/e2e-stack/stack.mjs`). Nothing leaves the machine, and everyone in the tests is made up.

## Two runs

| Run       | Build                  | Command                   | What it covers                                                                      |
| --------- | ---------------------- | ------------------------- | ----------------------------------------------------------------------------------- |
| Smoke     | `pnpm build`           | `pnpm test:e2e`           | Someone kept in this browser while signed out; a stranger's address asks to sign in |
| Signed in | `pnpm build:signed-in` | `pnpm test:e2e:signed-in` | Catchups, summary preview, reviews, conflicts, Trash, Offline and the five roles    |

Run them from `livepeople/apps/editor`. The signed-in run has ports of its own (3815, 3816, 8820, 9488), so a stack
already up on 3802 is never mistaken for it. Set `E2E_BASE_URL` to run against a stack that is already up.

The signed-in build takes its session from the browser's storage in place of the accounts Worker, a switch only that
build has. The stack stands in for the accounts Worker and signs each token, so the API checks a real signature and a
real person. It does not cover the sign-in pages, email being delivered, or the community and media services.

## What a spec must hold

- Each makes its own account and its own person, so they can run side by side and in any order.
- `roles.spec.ts` checks each role twice: what the page offers, and what the API answers when asked anyway.
- An outsider is told the same for someone who exists as for someone who doesn't, and no name reaches the page.
- Any uncaught error in the page fails the test (`e2e/fixtures.ts`).
