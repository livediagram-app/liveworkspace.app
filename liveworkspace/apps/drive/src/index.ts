// liveworkspace's Google Drive mirror (liveworkspace/docs/specs/005-drive/drive.md): one Worker on liveworkspace.app/api/drive (and
// each app's /api/drive through its router), and a Durable Object per connected space that keeps its work, from every app,
// copied to one Google Drive folder. The browser's routes are routes.ts and team-routes.ts; the index's and accounts'
// calls are app-routes.ts; the mirror itself is mirror/.

import { handle, routeDeps } from './dispatch';
import type { Env } from './env';

export { DriveMirror } from './mirror/durable-object';

const worker = {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env, routeDeps(env));
  },
};

export default worker;
