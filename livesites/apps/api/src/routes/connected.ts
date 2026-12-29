// Connected content's doors (docs/specs/050-connected-content/blueprints/reads-and-publish.md "The api's doors"),
// under /api/connected, for the editor's Connect Content sheet, its canvas and Start a Site: the person's items of a
// kind, a plan's forms, a design's pages, a read of one source, and a wireframe page's elements. Every read is the
// person's own (their grant from the index); a caller without their own token is asked to sign in. Nothing is kept.
// One door makes something: a plan for a Contact form's answers, as the signed-in person (connected/contact-plan.ts).
import {
  CONNECTED_KIND_LIST,
  fixturePicture,
  ReadFailure,
  type ConnectedKind,
  type SourceRef,
} from '@liveworkspace/connected-content';
import { handleContactPlan } from '../connected/contact-plan';
import { connectedFixturesOn, readerFor } from '../connected/reader-env';
import { wireframeElements } from '../connected/wireframe';
import { mediaClient } from '../media';
import { CORS_HEADERS, json, methodNotAllowed, notFound } from '../responses';
import type { RouteContext } from './context';

const ID = /^[A-Za-z0-9_.:-]{1,100}$/;
const FORM_CODE = /^[A-Za-z0-9]{22}$/;
const BODY_MAX = 8 * 1024;

const refuse = (status: number, error: string, message: string) =>
  json({ error, message }, { status, headers: { 'Cache-Control': 'no-store' } });
const answer = (body: unknown) => json(body, { headers: { 'Cache-Control': 'no-store' } });

const idOf = (v: unknown) => (typeof v === 'string' && ID.test(v) ? v : null);

/** A read's source from the editor, checked: the same bounds as the link on a section. */
export function sourceOf(v: unknown): (SourceRef & { name?: string }) | null {
  if (typeof v !== 'object' || v === null) return null;
  const s = v as Record<string, unknown>;
  const itemId = idOf(s.itemId);
  if (!itemId) return null;
  const name = typeof s.name === 'string' ? s.name.slice(0, 80) : '';
  switch (s.kind) {
    case 'articles':
      return { kind: 'articles', itemId, ...(s.folder === true ? { folder: true } : {}), name };
    case 'docs':
      return { kind: 'docs', itemId, name };
    case 'form': {
      const tabId = idOf(s.tabId);
      if (!tabId || typeof s.code !== 'string' || !FORM_CODE.test(s.code)) return null;
      return { kind: 'form', itemId, tabId, code: s.code, name };
    }
    case 'design': {
      const tabId = idOf(s.tabId);
      const pages = Array.isArray(s.pages) ? s.pages.filter((p): p is string => !!idOf(p)) : [];
      if (!tabId || pages.length > 12) return null;
      return { kind: 'design', itemId, tabId, pages, name };
    }
    case 'diagram': {
      const tabs = Array.isArray(s.tabs) ? s.tabs.filter((p): p is string => !!idOf(p)) : [];
      if (tabs.length < 1 || tabs.length > 12) return null;
      return { kind: 'diagram', itemId, tabs, name };
    }
    case 'cards': {
      const board = idOf(s.board);
      const type = idOf(s.type);
      const column =
        typeof s.column === 'string' && s.column.length > 0 && s.column.length <= 100
          ? s.column
          : null;
      return {
        kind: 'cards',
        itemId,
        ...(board ? { board } : {}),
        ...(column ? { column } : {}),
        ...(type ? { type } : {}),
        ...(s.hideDone === true ? { hideDone: true } : {}),
        name,
      };
    }
    case 'deck':
      // Notes are read only for Featured, the one Show that draws them.
      return {
        kind: 'deck',
        itemId,
        ...(s.featured === true || s.show === 'featured' ? { featured: true } : {}),
        name,
      };
    case 'infographic':
      return { kind: 'infographic', itemId, name };
    default:
      return null;
  }
}

/** A fixed source's picture, in a local run with CONNECTED_FIXTURES. */
async function fixtureObject(image: string) {
  const bytes = await fixturePicture(image);
  return bytes ? { body: bytes, contentType: 'image/png' } : null;
}

async function bodyOf(request: Request): Promise<unknown> {
  try {
    const text = await request.text();
    return text.length > BODY_MAX ? null : (JSON.parse(text) as unknown);
  } catch {
    return null;
  }
}

/** Answers /api/connected/…. */
export async function handleConnected(ctx: RouteContext): Promise<Response> {
  const { request, segments, env } = ctx;
  const door = segments[2] ?? '';
  const url = new URL(request.url);
  // A plan made for a Contact form's answers (section-library.md "A plan made for the answers"): it reads nothing, and
  // says in its own words who may make one.
  if (segments[2] === 'contact-plan' && segments.length === 3) {
    if (request.method !== 'POST') return methodNotAllowed();
    return handleContactPlan(ctx, await bodyOf(request));
  }
  const reader = readerFor(env, ctx.token || ctx.workbench ? null : ctx.bearer);
  if (!reader) return refuse(401, 'signed_out', 'Sign in to connect content.');
  try {
    switch (door) {
      case 'items': {
        if (request.method !== 'GET') return methodNotAllowed();
        const kind = url.searchParams.get('kind') as ConnectedKind;
        if (!CONNECTED_KIND_LIST.includes(kind)) return refuse(400, 'invalid', 'Choose a kind.');
        const q = url.searchParams.get('q') ?? undefined;
        const folder = idOf(url.searchParams.get('folder')) ?? undefined;
        return answer({
          items: await reader.list(kind, { ...(q ? { q } : {}), ...(folder ? { folder } : {}) }),
        });
      }
      case 'forms': {
        if (request.method !== 'GET') return methodNotAllowed();
        const planId = idOf(url.searchParams.get('planId'));
        if (!planId) return refuse(400, 'invalid', 'Choose a plan.');
        return answer({ forms: await reader.forms(planId) });
      }
      // A plan's card types and columns, for a Contact form's Send Answers To Plan (section-library.md "Contact").
      case 'card-targets': {
        if (request.method !== 'GET') return methodNotAllowed();
        const planId = idOf(url.searchParams.get('planId'));
        if (!planId) return refuse(400, 'invalid', 'Choose a plan.');
        return answer({ types: await reader.cardTargets(planId) });
      }
      case 'design-pages': {
        if (request.method !== 'GET') return methodNotAllowed();
        const designId = idOf(url.searchParams.get('designId'));
        if (!designId) return refuse(400, 'invalid', 'Choose a design.');
        return answer(await reader.designPages(designId));
      }
      case 'diagram-tabs': {
        if (request.method !== 'GET') return methodNotAllowed();
        const diagramId = idOf(url.searchParams.get('diagramId'));
        if (!diagramId) return refuse(400, 'invalid', 'Choose a diagram.');
        return answer({ tabs: await reader.diagramTabs(diagramId) });
      }
      // A plan's boards, card types and the fields a Cards section may show (connected-content.md "Cards").
      case 'plan-cards': {
        if (request.method !== 'GET') return methodNotAllowed();
        const planId = idOf(url.searchParams.get('planId'));
        if (!planId) return refuse(400, 'invalid', 'Choose a plan.');
        return answer(await reader.cardsOutline(planId));
      }
      case 'wireframe': {
        if (request.method !== 'GET') return methodNotAllowed();
        const designId = idOf(url.searchParams.get('designId'));
        const pageId = idOf(url.searchParams.get('pageId'));
        if (!designId || !pageId) return refuse(400, 'invalid', 'Choose a wireframe page.');
        const { tab } = await reader.designTab(designId);
        const elements = wireframeElements(tab, pageId);
        if (!elements)
          return refuse(404, 'gone', "That page isn't in the design any more. Choose another.");
        return answer({ elements });
      }
      // A picture for the editor's canvas: only one the article places (its cover or its writing's), or the
      // knowledgebase's page `tab`, read with the person's grant on it. The published site serves its own copy
      // (publish-connected.ts).
      case 'picture': {
        if (request.method !== 'GET') return methodNotAllowed();
        const plan = url.searchParams.has('plan') ? idOf(url.searchParams.get('plan')) : undefined;
        const item = plan ?? idOf(url.searchParams.get('item'));
        const image = idOf(url.searchParams.get('image'));
        const tab = url.searchParams.has('tab') ? idOf(url.searchParams.get('tab')) : undefined;
        if (!item || !image || tab === null || plan === null || (plan && tab))
          return refuse(400, 'invalid', 'Name the article and its picture.');
        // A card's picture: only one the plan's cards show (cardPictureIds).
        const placed = plan
          ? await reader.cardPictureIds(plan)
          : await reader.pictureIds(item, tab);
        if (!placed.includes(image)) return notFound();
        const object = connectedFixturesOn(env)
          ? await fixtureObject(image)
          : await mediaClient(env)?.bytes(image);
        if (!object?.body) return notFound();
        const headers = new Headers(CORS_HEADERS);
        headers.set('Content-Type', object.contentType);
        headers.set('Cache-Control', 'private, max-age=3600');
        headers.set('X-Content-Type-Options', 'nosniff');
        return new Response(object.body, { headers });
      }
      case 'read': {
        if (request.method !== 'POST') return methodNotAllowed();
        const body = (await bodyOf(request)) as { source?: unknown } | null;
        const source = sourceOf(body?.source);
        if (!source) return refuse(400, 'invalid', "That source can't be read.");
        return answer({ content: await reader.read(source) });
      }
      default:
        return notFound();
    }
  } catch (err) {
    if (err instanceof ReadFailure) return refuse(err.status, err.code, err.message);
    throw err;
  }
}
