import { describe, expect, it } from 'vitest';
import { buildOpenApi, type DocumentedRoute } from './openapi-document';

// How one manifest entry reads in the document. Each product's manifest and its document are checked against its real
// dispatch (testing/manifest-suite.ts, testing/route-parity-suite.ts).

const route = (over: Partial<DocumentedRoute> = {}): DocumentedRoute => ({
  method: 'GET',
  path: '/plans/{id}',
  segment: 'plans',
  tag: 'Plans',
  summary: 'Read a plan',
  auth: 'account',
  statuses: [200, 404],
  ...over,
});
type Operation = {
  operationId: string;
  security: object[];
  responses: Record<string, { description: string; content?: object }>;
  parameters?: object[];
  requestBody?: { content: object };
};
const build = (over: Partial<DocumentedRoute> = {}) => {
  const document = buildOpenApi({
    manifest: [route(over), route({ method: 'DELETE', statuses: [204] })],
    componentSchemas: { Plan: { type: 'object' } },
    info: { title: 'API' },
    servers: [{ url: '/api' }],
    tags: [{ name: 'Plans' }],
    unlimitedWrites: ['post /events'],
  });
  const r = route(over);
  return {
    document,
    op: document.paths[r.path]![r.method.toLowerCase()] as Operation & Record<string, unknown>,
  };
};

describe('the document', () => {
  it('holds every route by path and method, and what the product hands it', () => {
    const { document, op } = build();
    expect(Object.keys(document.paths['/plans/{id}']!)).toEqual(['get', 'delete']);
    expect(document).toMatchObject({ openapi: '3.1.0', info: { title: 'API' } });
    expect(Object.keys(document.components.schemas)).toEqual(['Plan', 'Error']);
    expect(op).toMatchObject({
      tags: ['Plans'],
      operationId: 'get-plans-id',
      security: [{ Bearer: [] }],
      parameters: [{ name: 'id', in: 'path', required: true }],
    });
    for (const field of ['x-token-usable', 'deprecated', 'requestBody']) {
      expect(op).not.toHaveProperty(field);
    }
  });

  it('says who may call, with what, and what a query takes', () => {
    const { op } = build({
      path: '/events',
      method: 'POST',
      auth: 'public',
      tokenUsable: true,
      deprecated: true,
      query: [{ name: 'q', required: false, description: 'Words' }],
      requestSchema: 'Plan',
    });
    expect(op).toMatchObject({
      security: [],
      'x-token-usable': true,
      deprecated: true,
      parameters: [{ name: 'q', in: 'query', required: false }],
      requestBody: {
        content: { 'application/json': { schema: { $ref: '#/components/schemas/Plan' } } },
      },
    });
    const binary = build({ method: 'PUT', requestSchema: { type: 'string', format: 'binary' } });
    expect(Object.keys(binary.op.requestBody!.content)).toEqual(['application/octet-stream']);
    expect(build({ path: '/plans' }).op).not.toHaveProperty('parameters');
  });

  it('names a 429 only where one is ever answered', () => {
    const limited = (over: Partial<DocumentedRoute>) => '429' in build(over).op.responses;
    expect(limited({})).toBe(false);
    expect(limited({ tokenUsable: true })).toBe(true);
    expect(limited({ segment: 'share' })).toBe(true);
    expect(limited({ method: 'POST' })).toBe(true);
    expect(limited({ method: 'POST', path: '/events' })).toBe(false);
    const own = build({ method: 'POST', statuses: [200, 429] }).op.responses;
    expect(own['429']!.description).toBe('Error.');
  });

  it('describes each answer', () => {
    const { responses } = build({
      statuses: [200, 101, 302, 404],
      responseSchema: { type: 'object' },
      textResponse: { description: 'As text with `?view=`.' },
      responseMediaType: 'image/svg+xml',
    }).op;
    expect(Object.keys(responses['200']!.content!)).toEqual(['image/svg+xml', 'text/plain']);
    expect(responses['200']!.description).toBe('Success. As text with `?view=`.');
    expect(responses['101']!.description).toContain('WebSocket');
    expect(responses['302']!.description).toContain('redirect');
    expect(responses['404']!.content).toBeDefined();
    const plain = build({ responseSchema: 'Plan' }).op.responses['200']!;
    expect(Object.keys(plain.content!)).toEqual(['application/json']);
    expect(build().op.responses['200']).toEqual({ description: 'Success.' });
  });
});
