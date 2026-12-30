// The host's own files in a build, `_host/<name>.json` (docs/specs/040-publishing/blueprints/host.md): what the
// publish wrote for the host to read and never serves (paths.ts answers `/_host/...` as hidden).

/** A host file, parsed, or null when the build has none or it can't be read. */
export async function readHostFile<T>(
  bucket: R2Bucket,
  site: { siteId: string; buildId: string },
  name: 'forms' | 'contact' | 'challenge',
): Promise<Partial<T> | null> {
  const object = await bucket.get(`sites/${site.siteId}/${site.buildId}/_host/${name}.json`);
  if (!object) return null;
  try {
    return JSON.parse(await new Response(object.body).text()) as Partial<T> | null;
  } catch {
    return null;
  }
}
