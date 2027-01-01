// The host's bindings (docs/specs/040-publishing/blueprints/host.md "Bindings").

import type { SiteCountsRpc } from '@livesites/api-schema/site-visits';

/** The slice of the Images binding the host uses (hosting.md "Pictures"). */
export type ImagesBinding = {
  input(stream: ReadableStream): {
    transform(options: {
      width?: number;
      height?: number;
      fit?: 'scale-down' | 'cover';
      background?: string;
    }): {
      output(options: { format: string; quality?: number }): Promise<{
        response(): Response;
        contentType(): string;
      }>;
    };
  };
};

export type Env = {
  /** The api's `SiteCounts` entrypoint, which takes the visits counted (count.ts); absent, nothing is counted. */
  COUNTS?: SiteCountsRpc;
  SITES_BUCKET: R2Bucket;
  SITES_KV: KVNamespace;
  /** The domain free addresses' internal keys are under (`<name>.livesites.app`, free-address.ts). */
  SITES_DOMAIN: string;
  /** The app's own host, where free addresses are paths (`www.livesites.app`, staging `staging.livesites.app`). */
  APP_HOST?: string;
  IMAGES?: ImagesBinding;
  API?: Fetcher;
  API_ORIGIN?: string;
  /** Local development only: the app's origin, where the check page is (check.ts); deployed, `https://<APP_HOST>`. */
  APP_ORIGIN?: string;
  /** How many checks a network may start a minute (hosting.md "The person check"); absent, no limit. */
  CHECK_RATE_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  /** liveplanner's api, where a Form section's answers go (forms.ts): its Worker bound, else its origin. */
  PLANNER_API?: Fetcher;
  FORMS_API_ORIGIN?: string;
  /** Local development only: any host's `/live/<name>` is that free address (`wrangler dev` rewrites Host), and a
   *  free address never redirects to a custom domain. */
  LOCAL_HOSTS?: string;
};

export function localHostsOn(env: Pick<Env, 'LOCAL_HOSTS'>): boolean {
  return /^(1|true|on|yes)$/i.test(env.LOCAL_HOSTS ?? '');
}
