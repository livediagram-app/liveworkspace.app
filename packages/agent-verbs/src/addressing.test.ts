import { describe, expect, it } from 'vitest';
import { AddressError, createAddressing, type AddressFailure } from './addressing';
import { createFind, type FileSummary } from './find';
import {
  DOC_A,
  DOC_B,
  DOC_C,
  fakeApi,
  library,
  TEST_HOST as HOST,
  TEST_PRODUCT,
  WORDED_PRODUCT,
} from './testing/product';

const { listAllFiles, sharedFiles } = createFind<FileSummary, never, 'sketches'>(TEST_PRODUCT);
const {
  parseFileUrl: parseDocumentUrl,
  resolveFile: resolveDocument,
  resolveTab,
} = createAddressing({ product: TEST_PRODUCT, listAllFiles });

async function failureOf(promise: Promise<unknown> | (() => unknown)): Promise<AddressFailure> {
  try {
    await (typeof promise === 'function' ? promise() : promise);
  } catch (err) {
    if (err instanceof AddressError) return err.failure;
    throw err;
  }
  throw new Error('expected an AddressError');
}

describe('parseDocumentUrl', () => {
  it('refuses a link with a broken escape as a link, not with a URIError', async () => {
    expect(await failureOf(() => parseDocumentUrl(`${HOST}/sketch/abc%E0`, HOST))).toMatchObject({
      kind: 'usage',
      what: 'sketch',
      message: `${HOST}/sketch/abc%E0 is not a sketch link`,
    });
  });

  it('reads a document link and a share link, on the host or its www twin', () => {
    expect(parseDocumentUrl(`${HOST}/sketch/${DOC_A}`, HOST)).toEqual({ id: DOC_A });
    expect(parseDocumentUrl(`https://www.acme.example/sketch/${DOC_A}?tab=x`, HOST)).toEqual({
      id: DOC_A,
    });
    expect(parseDocumentUrl(`${HOST}/sketch/shared?s=abc123`, HOST)).toEqual({
      shareCode: 'abc123',
    });
  });

  it('is null for what is not a web URL', () => {
    expect(parseDocumentUrl('Auth flow', HOST)).toBeNull();
    expect(parseDocumentUrl('mailto:a@b.c', HOST)).toBeNull();
  });

  it('refuses another origin, a page that is not a document, and a share link without its code', async () => {
    expect(
      await failureOf(() => parseDocumentUrl(`https://other.example/sketch/${DOC_A}`, HOST)),
    ).toMatchObject({
      kind: 'usage',
      hint: '--host https://other.example',
    });
    expect(await failureOf(() => parseDocumentUrl(`${HOST}/help`, HOST))).toMatchObject({
      kind: 'usage',
      message: `${HOST}/help is not a sketch link`,
    });
    expect(await failureOf(() => parseDocumentUrl(`${HOST}/sketch/shared`, HOST))).toMatchObject({
      kind: 'usage',
      message: `${HOST}/sketch/shared has no share code`,
    });
  });
});

describe('resolveDocument', () => {
  it('takes a name ignoring case, or an id prefix of four or more', async () => {
    const api = fakeApi(library);
    expect(await resolveDocument(api, 'auth FLOW', HOST)).toEqual({ id: DOC_A, name: 'Auth flow' });
    expect(await resolveDocument(api, 'aaaa2', HOST)).toEqual({ id: DOC_B, name: 'Auth flow v2' });
  });

  it('finds a 36-character name by name, never reading it as an id', async () => {
    const name = 'Quarterly platform migration plan v2';
    expect(name).toHaveLength(36);
    const api = fakeApi({
      ...library,
      '/sketches': {
        sketches: [{ id: DOC_C, name, savedAt: Date.UTC(2026, 9, 2), ownerId: 'u' }],
      },
    });
    expect(await resolveDocument(api, name, HOST)).toEqual({ id: DOC_C, name });
  });

  it('reads a full id and a document link directly, without the list', async () => {
    const api = fakeApi({
      [`/sketches/${DOC_A}`]: { sketch: { id: DOC_A, name: 'Auth flow' } },
    });
    expect(await resolveDocument(api, DOC_A, HOST)).toEqual({ id: DOC_A, name: 'Auth flow' });
    expect(await resolveDocument(api, `${HOST}/sketch/${DOC_A}`, HOST)).toEqual({
      id: DOC_A,
      name: 'Auth flow',
    });
    expect(api.calls).toEqual([`/sketches/${DOC_A}`, `/sketches/${DOC_A}`]);
  });

  it('reads an MCP ref of its own kind as the id, and points another kind at its app', async () => {
    const api = fakeApi({ [`/sketches/${DOC_A}`]: { sketch: { id: DOC_A, name: 'Auth flow' } } });
    const diagrams = createAddressing({
      product: { ...TEST_PRODUCT, cli: 'livediagram' },
      listAllFiles,
    });
    expect(await diagrams.resolveFile(api, `diagram:${DOC_A}`, HOST)).toEqual({
      id: DOC_A,
      name: 'Auth flow',
    });
    expect(await failureOf(diagrams.resolveFile(api, `plan:${DOC_A}`, HOST))).toMatchObject({
      kind: 'usage',
      message: `plan:${DOC_A} is a plan, not one of livediagram's sketches`,
      hint: 'liveplanner --help',
    });
  });

  it('lets the api answer an unknown full id', async () => {
    await expect(resolveDocument(fakeApi({}), DOC_A, HOST)).rejects.toMatchObject({
      status: 404,
      code: 'not_found',
    });
  });

  it('resolves a share link to its document and keeps the code', async () => {
    const api = fakeApi({ '/share/abc123': { sketch: { id: DOC_A, name: 'Auth flow' } } });
    expect(await resolveDocument(api, `${HOST}/sketch/shared?s=abc123`, HOST)).toEqual({
      id: DOC_A,
      name: 'Auth flow',
      shareCode: 'abc123',
    });
  });

  it('refuses no match with the nearest names, and several with the candidates', async () => {
    const api = fakeApi(library);
    expect(await failureOf(resolveDocument(api, 'Auth', HOST))).toMatchObject({
      kind: 'not-found',
      message: 'no sketch matches "Auth"',
      candidates: [
        { ref: 'aaaa2', name: 'Auth flow v2', detail: 'personal' },
        { ref: 'aaaa1', name: 'Auth flow', detail: 'personal' },
      ],
    });
    expect(await failureOf(resolveDocument(api, 'aaaa', HOST))).toMatchObject({
      kind: 'ambiguous',
      message: '"aaaa" matches 2 sketches',
      hint: 'aaaa2',
    });
  });

  it('never treats a prefix shorter than four as an id', async () => {
    expect(await failureOf(resolveDocument(fakeApi(library), 'aaa', HOST))).toMatchObject({
      kind: 'not-found',
      candidates: [],
    });
  });
});

describe('a product whose messages use other words than its noun', () => {
  const worded = createAddressing({ product: WORDED_PRODUCT, listAllFiles });

  it('words the refusals with them, and keeps the noun for links, hints and the log', async () => {
    const logs: string[] = [];
    const api = fakeApi(library);
    expect(await failureOf(() => worded.parseFileUrl(`${HOST}/help`, HOST))).toMatchObject({
      what: 'sketch',
      message: `${HOST}/help is not a drawing link`,
      hint: 'acme sketch ls',
    });
    expect(
      await failureOf(worded.resolveFile(api, 'Auth', HOST, (l) => void logs.push(l))),
    ).toMatchObject({
      message: 'no drawing matches "Auth"',
      hint: 'acme sketch ls',
    });
    expect(await failureOf(worded.resolveFile(api, 'aaaa', HOST))).toMatchObject({
      message: '"aaaa" matches 2 drawings',
    });
    expect(logs).toEqual(['address sketch name 0 matches']);
  });
});

describe('resolveTab', () => {
  const tabs = [
    { id: 'tab-two-0000', name: 'Details', orderIndex: 1 },
    { id: 'tab-one-0000', name: 'Overview', orderIndex: 0 },
    { id: 'tab-thr-0000', name: 'overview', orderIndex: 2 },
  ];

  it('is the first tab by order when none is named', () => {
    expect(resolveTab(tabs, undefined, 'Auth')).toMatchObject({ name: 'Overview' });
  });

  it('neither finds nor offers a tab a one-tab share link keeps back', async () => {
    const hidden = { id: 'tab-hid-0000', name: '', orderIndex: -1, outOfScope: true };
    const all = [hidden, ...tabs];
    expect(resolveTab(all, undefined, 'Auth')).toMatchObject({ name: 'Overview' });
    for (const given of [hidden.id, 'tab-hid'])
      expect(await failureOf(() => resolveTab(all, given, 'Auth'))).toEqual(
        await failureOf(() => resolveTab(tabs, given, 'Auth')),
      );
  });

  it('is past a connected tab when none is named', () => {
    const joined = {
      id: 'tab-con-0000',
      name: 'Roadmap',
      orderIndex: -1,
      connection: { id: 'c1' },
    };
    expect(resolveTab([joined, ...tabs], undefined, 'Auth')).toMatchObject({ name: 'Overview' });
    expect(resolveTab([joined, ...tabs], 'Roadmap', 'Auth')).toMatchObject({ id: joined.id });
  });

  it('takes a name ignoring case, or an id prefix', () => {
    expect(resolveTab(tabs, 'DETAILS', 'Auth')).toMatchObject({ id: 'tab-two-0000' });
    expect(resolveTab(tabs, 'tab-thr', 'Auth')).toMatchObject({ id: 'tab-thr-0000' });
  });

  it('refuses none and several with the tab list, and a document without tabs', async () => {
    expect(await failureOf(() => resolveTab(tabs, 'Nope', 'Auth'))).toMatchObject({
      kind: 'not-found',
      message: 'no tab matches "Nope"',
      hint: 'acme tab ls Auth',
      candidates: [
        { ref: 'tab-o', name: 'Overview', detail: 'tab 1' },
        { ref: 'tab-tw', name: 'Details', detail: 'tab 2' },
        { ref: 'tab-th', name: 'overview', detail: 'tab 3' },
      ],
    });
    expect(await failureOf(() => resolveTab(tabs, 'overview', 'Auth'))).toMatchObject({
      kind: 'ambiguous',
      message: '"overview" matches 2 tabs',
    });
    expect(await failureOf(() => resolveTab([], undefined, 'Auth'))).toMatchObject({
      kind: 'not-found',
      message: 'Auth has no tabs',
      hint: 'acme tab add Auth <name>',
    });
  });
});

describe('the address log', () => {
  it('names how each address resolved and how many matched', async () => {
    const logs: string[] = [];
    const log = (line: string) => void logs.push(line);
    const api = fakeApi({
      ...library,
      [`/sketches/${DOC_A}`]: { sketch: { id: DOC_A, name: 'Auth flow' } },
      '/share/abc123': { sketch: { id: DOC_A, name: 'Auth flow' } },
    });
    await resolveDocument(api, 'Auth flow', HOST, log);
    await resolveDocument(api, 'aaaa2', HOST, log);
    await failureOf(resolveDocument(api, 'Nope', HOST, log));
    await resolveDocument(api, DOC_A, HOST, log);
    await resolveDocument(api, `${HOST}/sketch/${DOC_A}`, HOST, log);
    await resolveDocument(api, `${HOST}/sketch/shared?s=abc123`, HOST, log);
    const tabs = [{ id: 'tab-one-0000', name: 'Overview', orderIndex: 0 }];
    resolveTab(tabs, undefined, 'Auth', log);
    resolveTab(tabs, 'overview', 'Auth', log);
    resolveTab(tabs, 'tab-o', 'Auth', log);
    await failureOf(() => resolveTab([], undefined, 'Auth', log));
    expect(logs).toEqual([
      'address sketch name 1 matches',
      'address sketch prefix 1 matches',
      'address sketch name 0 matches',
      'address sketch exact 1 matches',
      'address sketch url 1 matches',
      'address sketch url 1 matches',
      'address tab first 1 matches',
      'address tab name 1 matches',
      'address tab prefix 1 matches',
      'address tab first 0 matches',
    ]);
  });
});

describe('a name none of the caller’s libraries holds', () => {
  const { resolveFile } = createAddressing({ product: TEST_PRODUCT, listAllFiles, sharedFiles });
  const SHARED = '/sketches?shared=1&limit=200';
  const theirs = { id: 'cccc3333', name: 'Team budget', savedAt: 1, role: 'view' };
  const routes = { ...library, [SHARED]: { sketches: [theirs] } };

  it('is looked for in what is shared with them, by name or prefix, only then', async () => {
    const api = fakeApi(routes);
    const found = { id: theirs.id, name: theirs.name };
    expect(await resolveFile(api, 'team BUDGET', HOST)).toEqual(found);
    expect(await resolveFile(api, 'cccc', HOST)).toEqual(found);
    const own = fakeApi(routes);
    expect((await resolveFile(own, 'Shop', HOST)).id).toBe(DOC_C);
    expect(own.calls).not.toContain(SHARED);
  });

  it('is not found when nothing there has it either, or the api cannot list it', async () => {
    const failing = { ...library, [SHARED]: () => new Response('down', { status: 503 }) };
    for (const api of [fakeApi(routes), fakeApi(library), fakeApi(failing)])
      expect(await failureOf(resolveFile(api, 'Nothing', HOST))).toMatchObject({
        kind: 'not-found',
      });
    // What is shared is among the nearest names offered.
    expect(
      (await failureOf(resolveFile(fakeApi(routes), 'budget', HOST))).candidates,
    ).toMatchObject([{ name: 'Team budget', detail: 'shared' }]);
  });
});
