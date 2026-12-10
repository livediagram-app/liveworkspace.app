import { describe, expect, it } from 'vitest';
import {
  DOCUMENT_SEND_NAME_MAX,
  DOCUMENT_SEND_WORDS_MAX,
  documentSendFragment,
  documentSendName,
  isDocumentSendKind,
  readDocumentSendAsk,
  readDocumentSendFragment,
  withoutDocumentSend,
} from './document-sends';

describe('the ask', () => {
  it('reads a kind, a name and a source', () => {
    expect(readDocumentSendAsk({ kind: 'slides', name: '  Retro Deck ', sourceId: 'abc' })).toEqual(
      { kind: 'slides', name: 'Retro Deck', sourceId: 'abc' },
    );
    expect(isDocumentSendKind('infographic')).toBe(true);
    expect(isDocumentSendKind('article')).toBe(false);
  });

  it('refuses anything out of bounds', () => {
    for (const bad of [
      null,
      [],
      'x',
      { kind: 'article', name: 'A', sourceId: 'abc' },
      { kind: 'slides', name: '', sourceId: 'abc' },
      { kind: 'slides', name: 'x'.repeat(DOCUMENT_SEND_NAME_MAX + 1), sourceId: 'abc' },
      { kind: 'slides', name: 'A', sourceId: '' },
      { kind: 'slides', name: 'A', sourceId: 'x'.repeat(201) },
      { kind: 'slides', name: 'A', sourceId: 7 },
    ])
      expect(readDocumentSendAsk(bad)).toBeNull();
  });
});

describe('the name', () => {
  it('follows the source, cut so the whole fits', () => {
    expect(documentSendName('Retro', 'slides')).toBe('Retro Deck');
    expect(documentSendName('  ', 'infographic')).toBe('Infographic');
    const long = documentSendName('y'.repeat(400), 'infographic');
    expect(long.length).toBe(DOCUMENT_SEND_NAME_MAX);
    expect(long.endsWith(' Infographic')).toBe(true);
  });
});

describe('the fragment', () => {
  it('carries the kind and the words, any script, there and back', () => {
    const prompt = '# Launch: plan ½\n- Café ☕ “quotes” 日本語\n- A → B';
    const fragment = documentSendFragment({ kind: 'infographic', prompt });
    expect(fragment.startsWith('send=')).toBe(true);
    expect(fragment).not.toMatch(/[+/=]$/);
    expect(readDocumentSendFragment(`#${fragment}`)).toEqual({ kind: 'infographic', prompt });
    expect(readDocumentSendFragment(`t=tab1&${fragment}`)).toEqual({ kind: 'infographic', prompt });
  });

  it('cuts the words to the cap', () => {
    const fragment = documentSendFragment({
      kind: 'slides',
      prompt: 'w'.repeat(DOCUMENT_SEND_WORDS_MAX + 50),
    });
    expect(readDocumentSendFragment(fragment)?.prompt.length).toBe(DOCUMENT_SEND_WORDS_MAX);
  });

  it('reads nothing from a fragment that is not a send', () => {
    const encode = (v: unknown) =>
      `send=${btoa(JSON.stringify(v)).replace(/\+/g, '-').replace(/\//g, '_')}`;
    expect(readDocumentSendFragment('')).toBeNull();
    expect(readDocumentSendFragment('#t=tab1')).toBeNull();
    expect(readDocumentSendFragment('#send=%%%')).toBeNull();
    expect(readDocumentSendFragment(`#send=${btoa('not json')}`)).toBeNull();
    expect(readDocumentSendFragment(`#send=${btoa('\xff\xfe')}`)).toBeNull();
    expect(readDocumentSendFragment(encode(null))).toBeNull();
    expect(readDocumentSendFragment(encode({ v: 2, kind: 'slides', prompt: 'x' }))).toBeNull();
    expect(readDocumentSendFragment(encode({ v: 1, kind: 'article', prompt: 'x' }))).toBeNull();
    expect(readDocumentSendFragment(encode({ v: 1, kind: 'slides', prompt: '  ' }))).toBeNull();
    expect(readDocumentSendFragment(encode({ v: 1, kind: 'slides', prompt: 3 }))).toBeNull();
    expect(
      readDocumentSendFragment(
        encode({ v: 1, kind: 'slides', prompt: 'x'.repeat(DOCUMENT_SEND_WORDS_MAX + 1) }),
      ),
    ).toBeNull();
  });

  it('comes out of the address, the rest kept', () => {
    const at = 'https://livedocuments.app/document/d1';
    const fragment = documentSendFragment({ kind: 'slides', prompt: 'x' });
    expect(withoutDocumentSend(`${at}#${fragment}`)).toBe(at);
    expect(withoutDocumentSend(`${at}?a=1#t=tab1&${fragment}`)).toBe(`${at}?a=1#t=tab1`);
    expect(withoutDocumentSend(`${at}#t=tab1`)).toBe(`${at}#t=tab1`);
  });
});
