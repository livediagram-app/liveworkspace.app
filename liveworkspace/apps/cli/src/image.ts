// `liveworkspace image get <item> [picture]` (docs/specs/023-cli/cli.md "Pictures"): one picture any app's item holds,
// saved by that app's own `image get` on that app's host. The app is the ref's kind (`plan:<id>`, as `find` and the
// MCP answer) or the site a picture's link is on (`https://www.liveplanner.app/api/images/<id>?p=<plan>`); the words
// go to it as they came.

import { CliError } from '@liveworkspace/cli-kit/cli-error';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';
import { SUITE } from '@liveworkspace/cli-kit/suite';
import type { AppSpec } from './apps';
import { FIND_KINDS } from './find';

// The flags image get takes a value after, so the word after one is not the item.
const VALUED = new Set(['-o', '--out', '--host', '--profile']);

// The app a ref or a picture's link names; null when it names none.
function appNamed(word: string, apps: readonly AppSpec[]): AppSpec | null {
  const ref = /^([a-z]+):(?!\/\/)/i.exec(word);
  if (ref) {
    const kind = ref[1]!.toLowerCase();
    const id = Object.entries(FIND_KINDS).find(([, k]) => k.kind === kind)?.[0];
    return apps.find((app) => app.id === id) ?? null;
  }
  let host: string;
  try {
    host = new URL(word).hostname;
  } catch {
    return null;
  }
  return (
    apps.find((app) => host === `${app.command}.app` || host.endsWith(`.${app.command}.app`)) ??
    null
  );
}

/** The app `image <words…>` runs in, and its words; refuses anything but `get` with a ref or a link. */
export function imageRoute(
  words: readonly string[],
  apps: readonly AppSpec[],
): { app: AppSpec; words: string[] } {
  const usage = (message: string) =>
    new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message,
      hint: `${SUITE.name} image get plan:<id> <picture>, or ${SUITE.name} <${apps.map((a) => a.id).join('|')}> image get …`,
    });
  // Flags before `get` may be the suite's, with their values (`--profile local image get …`).
  let verbAt = 0;
  while (verbAt < words.length && words[verbAt]!.startsWith('-'))
    verbAt += VALUED.has(words[verbAt]!) ? 2 : 1;
  if (words[verbAt] !== 'get')
    throw usage('image takes get here; every other image command is an app’s');
  let item: string | undefined;
  for (let i = verbAt + 1; i < words.length; i++) {
    const word = words[i]!;
    if (VALUED.has(word)) i += 1;
    else if (!word.startsWith('-')) {
      item = word;
      break;
    }
  }
  if (item === undefined)
    throw usage('image get takes an item: a ref (plan:<id>) or a picture’s link');
  const app = appNamed(item, apps);
  if (!app)
    throw usage(`${item} is neither a ref (plan:<id>) nor a picture’s link on an app’s site`);
  return { app, words: ['image', ...words] };
}
