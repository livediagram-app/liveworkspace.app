// The api's way into a GitHub App installation's Durable Object (github-installation.ts): one typed stub per
// installation id. Null where the binding is absent, which is the feature off.
import type { GithubConnectionView } from '@livediagram/api-schema';
import type { Env } from '../types';
import type { ConnectInput, InstallationHint, SyncNow } from './github-installation';

export type InstallationClient = {
  connectPerson(input: ConnectInput): Promise<'ok' | 'full'>;
  disconnect(personId: string): Promise<void>;
  view(personId: string): Promise<GithubConnectionView | null>;
  hint(hint: InstallationHint): Promise<void>;
  syncNow(repositoryId: number): Promise<SyncNow>;
  noted(repositoryId: number, documentId: string, pull: number | null): Promise<void>;
};

export function githubInstallation(
  env: Pick<Env, 'GITHUB_INSTALLATION'>,
  installationId: number,
): InstallationClient | null {
  const ns = env.GITHUB_INSTALLATION;
  if (!ns) return null;
  return ns.get(ns.idFromName(String(installationId)));
}
