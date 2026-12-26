// The host's bindings (docs/specs/040-publishing/blueprints/host.md "Bindings").

/** The slice of the Images binding the host uses (hosting.md "Pictures"). */
export type ImagesBinding = {
  input(stream: ReadableStream): {
    transform(options: { width?: number; fit?: 'scale-down' }): {
      output(options: { format: string; quality?: number }): Promise<{
        response(): Response;
        contentType(): string;
      }>;
    };
  };
};

export type Env = {
  SITES_BUCKET: R2Bucket;
  SITES_KV: KVNamespace;
  SITES_DOMAIN: string;
  IMAGES?: ImagesBinding;
  API?: Fetcher;
  API_ORIGIN?: string;
  /** liveplanner's api, where a Form section's answers go (forms.ts): its Worker bound, else its origin. */
  PLANNER_API?: Fetcher;
  FORMS_API_ORIGIN?: string;
  /** `<name>.localhost` and `?site=` (local development only). */
  LOCAL_HOSTS?: string;
};

export function localHostsOn(env: Pick<Env, 'LOCAL_HOSTS'>): boolean {
  return /^(1|true|on|yes)$/i.test(env.LOCAL_HOSTS ?? '');
}
