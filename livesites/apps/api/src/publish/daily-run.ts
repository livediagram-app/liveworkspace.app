// Publishing's share of the api's daily run (blueprint publish-api.md "The daily run"): old reports, hostnames left at
// Cloudflare, emails still owed, and the published files of sites unpublished for 30 days. Each by itself, so one that
// fails leaves the rest to go on, and all of it may run twice.

import { siteRoom } from '../site-client';
import type { Env } from '../types';
import { removeLeftHostnames } from './domain-sweep';
import { sweepPublishedFiles } from './files-sweep';
import { sendOwedMail } from './moderation-mail';
import { publishingOn } from './publish-env';
import { saasOf } from './publish-routes';
import type { RegistryApi } from './publish-service';
import { siteRegistry } from './site-registry';

export async function publishUpkeep(env: Env): Promise<void> {
  const registry = siteRegistry(env) as unknown as RegistryApi | null;
  if (!registry) return;
  const steps: [string, () => Promise<unknown>][] = [
    ['reports', () => registry.dropOldReports()],
    ['hostnames', () => removeLeftHostnames(registry, saasOf(env))],
    ['mail', () => sendOwedMail(env, registry)],
    [
      'files',
      async () =>
        publishingOn(env)
          ? sweepPublishedFiles(registry, (id) => siteRoom(env, id).clearPublished())
          : null,
    ],
  ];
  for (const [step, run] of steps)
    try {
      console.info('[publish] daily', { step, done: await run() });
    } catch (err) {
      console.error('[publish] daily step failed', { step, reason: String(err) });
    }
}
