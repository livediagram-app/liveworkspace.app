// liveworkspace's media service (liveworkspace/docs/specs/006-media/media.md): one Worker holding every app's uploaded
// images, on liveworkspace.app/api/media, so a person's pictures follow them from app to app. It answers
// only the apps' own Workers. Each app still decides who may see a picture, from its own documents and
// shares, and serves the bytes it fetches here.
//
// It also serves every app's previews on liveworkspace.app/api/previews (liveworkspace/docs/specs/006-media/previews.md): the
// pictures of items, to browsers, behind the index's access rule.

import { FILES_API_PATH } from '@liveworkspace/files';
import { handleInternalFiles, INTERNAL_FILES_PATH } from './files/internal';
import { handleFiles } from './files/routes';
import { serviceKeysHandler } from '@liveworkspace/api-kit/service-keys';
import { API_PATH, PREVIEWS_PATH, UNUSED_IMAGE_AGE_MS } from './config';
import { mediaEnabled, type Env } from './env';
import { json, notFound, unavailable } from './http';
import { sweepUnusedImages } from './retention';
import { handleSharedWalkthrough, sweepPendingWalkthroughs } from './walkthroughs';
import { handleTour } from './tours';
import { handleModel } from './models';
import { sweepDeletedTeams } from './library/deleted-teams';
import { followFilesDaily } from './picture-moves/run';

const SHARED_WALKTHROUGHS_PATH = '/walkthroughs/shared';
const TOURS_PATH = '/tours';
const MODELS_PATH = '/models';
import { handlePreviews } from './previews/routes';
import { handleApp, readJson } from './routes';
import { handleOwnSpace, OWN_SPACE_PATH } from './own-space/route';
import { under } from '@liveworkspace/platform-kit/worker-http';
import { guardRequest } from '@liveworkspace/api-kit/request-failure';
import { createApiRouteLabel } from '@liveworkspace/telemetry/error-tokens';
import { reportMediaFailure } from './telemetry';

// The route words a failure is logged under (`Get.Media.App.Images.Bytes`), never an id.
const routeLabel = createApiRouteLabel(
  new Set(['media', 'previews']),
  new Set([
    'app',
    'images',
    'bytes',
    'previews',
    'usage',
    'unused',
    'refs',
    'owners',
    'merge',
    'library',
    'list',
    'save',
    'place',
    'rename',
    'rename-folder',
    'delete',
    'walkthroughs',
    'media',
    'share',
    'shared',
    'tours',
    'models',
    'embeds',
    'moves',
    'held',
    'internal',
    'own-space',
    'files',
    'thumb',
    'ticket',
    'content',
    'copy-to',
  ]),
);

async function serve(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  if (under(url.pathname, PREVIEWS_PATH)) {
    if (!mediaEnabled(env)) return notFound();
    // Files in the Explorer, under the one path of this service every app's router forwards (files/routes.ts).
    if (under(url.pathname, FILES_API_PATH))
      return handleFiles(request, env, url, url.pathname.slice(FILES_API_PATH.length));
    const defer = (work: Promise<unknown>) => (ctx ? ctx.waitUntil(work) : void work);
    return handlePreviews(request, env, url, url.pathname.slice(PREVIEWS_PATH.length), defer);
  }
  if (!under(url.pathname, API_PATH)) return new Response('Not found', { status: 404 });
  const path = url.pathname.slice(API_PATH.length);
  // A walkthrough's public link (no app key): the liveworkspace site's /walkthrough/<code> page reads it.
  if (mediaEnabled(env) && env.MEDIA && under(path, SHARED_WALKTHROUGHS_PATH)) {
    let segments: string[];
    try {
      segments = path
        .slice(SHARED_WALKTHROUGHS_PATH.length)
        .split('/')
        .filter(Boolean)
        .map(decodeURIComponent);
    } catch {
      return notFound();
    }
    return handleSharedWalkthrough(request, env, env.MEDIA, segments);
  }
  // An app's tour (liveworkspace/docs/specs/006-media/tours.md "The route"): its landing hero plays it, no key.
  if (mediaEnabled(env) && under(path, TOURS_PATH)) {
    if (!env.MEDIA) return unavailable();
    return handleTour(request, env.MEDIA, path.slice(TOURS_PATH.length + 1));
  }
  // An app's in-browser model (liveworkspace/docs/specs/006-media/models.md "The route"): its editor downloads it, no key.
  if (mediaEnabled(env) && under(path, MODELS_PATH)) {
    if (!env.MEDIA) return unavailable();
    return handleModel(request, env.MEDIA, path.slice(MODELS_PATH.length + 1));
  }
  // The index passing on accounts' word about a person's own space.
  if (mediaEnabled(env) && path === OWN_SPACE_PATH) return handleOwnSpace(request, env, readJson);
  // The index copying and purging an uploaded file's bytes.
  if (mediaEnabled(env) && under(path, INTERNAL_FILES_PATH))
    return handleInternalFiles(request, env, path.slice(INTERNAL_FILES_PATH.length), readJson);
  if (!mediaEnabled(env) || !under(path, '/app')) return notFound();
  const defer = (work: Promise<unknown>) => (ctx ? ctx.waitUntil(work) : void work);
  return handleApp(request, env, url, path.slice('/app'.length), defer);
}

const worker = {
  // One guard for the whole request (liveworkspace/docs/specs/002-architecture/architecture.md "When a request fails").
  fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    return guardRequest(
      () => serve(request, env, ctx),
      () => {
        const route = routeLabel(request.method, request.url);
        // Counts its own failures, under the app that called (media.md "Telemetry", Work Tracker 2011).
        return {
          route,
          json,
          reportCrash: () => reportMediaFailure(env, ctx, request, 'Internal', route),
          reportOutage: () => reportMediaFailure(env, ctx, request, 'Unavailable', route),
        };
      },
    );
  },

  // Once a day: walkthroughs whose media never arrived, deleted teams' Libraries, pictures that follow their files, then
  // the unused-image sweep.
  async scheduled(_event: ScheduledController, env: Env): Promise<void> {
    if (!mediaEnabled(env)) return;
    await sweepPendingWalkthroughs(env);
    await sweepDeletedTeams(env);
    await followFilesDaily(env);
    const cutoff = Date.now() - UNUSED_IMAGE_AGE_MS;
    const deleted = await sweepUnusedImages(env, cutoff);
    console.info(
      `[media] sweep: deleted ${deleted} images older than ${new Date(cutoff).toISOString()}`,
    );
  },
};

// Through the service keys' wrapper (liveworkspace/docs/specs/001-platform-scope/service-keys.md): while a rotation
// switches this Worker's senders, its handlers and Durable Objects read each key's new value.
export default serviceKeysHandler(worker);
