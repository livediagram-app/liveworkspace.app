// @vitest-environment jsdom
import { describeApiClient, stubFetch } from '@liveworkspace/editor-suites/api-client-suite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DOCUMENT_OPEN_HEADER } from '@livehuddle/api-schema';
import * as client from './api-client';
import { apiHeaders } from './api/core';
import { GUEST_TOKEN_STORAGE_KEY } from './guest-token-key';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-client-suite'));
vi.mock('./api/document-grants', async () => (await suite()).grantsMock('document'));
vi.mock('@liveworkspace/workbench/lib/index-client', async () => (await suite()).indexClientMock());

describeApiClient({
  noun: 'document',
  app: 'livehuddle',
  client: {
    ...client,
    apiHeaders,
    apiCreateItem: client.apiCreateDocument,
    apiLoadItem: client.apiLoadDocument,
    apiSaveItemMeta: client.apiSaveDocumentMeta,
  },
  images: client,
  GUEST_TOKEN_STORAGE_KEY,
  opensLinkBy: 'api',
  intent: { sent: { mode: 'pages' }, words: 'pages' },
  openHeader: DOCUMENT_OPEN_HEADER,
  metaAction: 'save document meta',
  keepsDeck: false,
  squaresTables: false,
});

describe('apiLoadTab: a stored table', () => {
  afterEach(() => vi.unstubAllGlobals());

  // docs/specs/002-project-scope/not-in-livehuddle.md "The element engine": a stored table loads as it was saved.
  it('leaves a stored table exactly as it was saved, ragged cells included', async () => {
    const shape = {
      id: 's',
      type: 'shape',
      shape: 'focus-button',
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    };
    const ragged = {
      id: 'tbl',
      type: 'table',
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      cells: [['a', 'b'], ['c']],
    };
    stubFetch(200, { tab: { id: 't1', name: 'T', elements: [shape, ragged] } });
    const tab = await client.apiLoadTab('owner', 'd1', 't-table', null);
    expect(tab!.elements.find((e) => e.id === 'tbl')).toEqual(ragged);
    expect(tab!.elements.find((e) => e.id === 's')).toEqual(shape); // unchanged
  });
});
