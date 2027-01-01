import { accountFetch } from './token';

/** The question asked of someone out of the space their new files went to, as they make one here (liveworkspace/docs/specs/
 *  003-accounts/ending-a-space.md "The default space"). Fetched only then. */
export async function pickDefaultSpace(): Promise<boolean> {
  const [{ askDefaultSpace }, { createTeamsHost }] = await Promise.all([
    import('@liveworkspace/explorer/default-space'),
    import('@liveworkspace/explorer'),
  ]);
  return askDefaultSpace(createTeamsHost({ fetch: accountFetch }));
}
