import { describeApiCore } from '@liveworkspace/editor-suites/api-core-suite';
import { describe, expect, it, vi } from 'vitest';
import { BUILD_ID_HEADER, DOCUMENT_FORMAT, DOCUMENT_FORMAT_HEADER } from '@livediagram/api-schema';
import type { Tab } from '@livediagram/document';
import { onGithubRefusal } from '../github-keep-store';
import * as core from './core';
import * as reporters from './error-report';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-core-suite'));
vi.mock('../guest-token', async () => (await suite()).guestTokenMock());

describeApiCore({
  noun: 'document',
  core,
  confinement: core,
  reporters,
  itemFormat: { number: DOCUMENT_FORMAT, header: DOCUMENT_FORMAT_HEADER },
  BUILD_ID_HEADER,
  stampsKind: true,
});

const { API_BASE, apiFetch, tabForWire } = core;

describe('tabForWire: a specialised kind', () => {
  const tab = (over: Partial<Tab> = {}): Tab => ({ id: 't', name: 'T', elements: [], ...over });

  it('keeps a specialised kind', () => {
    expect(tabForWire(tab({ kind: 'event-storming' })).kind).toBe('event-storming');
  });

  it('resolves a legacy board by its layer instead of branding it a diagram', () => {
    const legacy = tab({ layers: [{ id: 'layer:es:big-picture', name: 'Big picture' }] });
    expect(tabForWire(legacy).kind).toBe('event-storming');
  });
});

describe('a write refused because GitHub keeps the diagram', () => {
  it('is told of, by diagram', async () => {
    const told = vi.fn();
    const off = onGithubRefusal(told);
    const answer = (status: number, path: string) => {
      const res = new Response('{}', { status });
      Object.defineProperty(res, 'url', { value: `https://x.test${path}` });
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => res),
      );
    };
    answer(423, '/api/documents/d1/tabs/t1');
    await apiFetch(`${API_BASE}/documents/d1/tabs/t1`, { method: 'PUT' });
    answer(423, '/api/folders');
    await apiFetch(`${API_BASE}/folders`);
    answer(409, '/api/documents/d1');
    await apiFetch(`${API_BASE}/documents/d1`);
    expect(told.mock.calls).toEqual([['d1']]);
    off();
    vi.unstubAllGlobals();
  });
});
