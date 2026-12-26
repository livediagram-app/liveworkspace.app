import { describe, expect, it } from 'vitest';
import { reservedNameRefusal } from './oauth-names';

// Names a registered client may not take (liveworkspace/docs/specs/003-accounts/blueprints/oauth.md "Registered
// clients").

const EVIL = ['https://evil.test/cb'];
const LOOPBACK = [
  'http://127.0.0.1:9/callback',
  'http://[::1]:9/callback',
  'http://localhost:9/cb',
];

describe('reservedNameRefusal', () => {
  it('finds one of our apps at any word start, in any case or width, across punctuation and camel case', () => {
    for (const name of [
      'livediagram',
      'LiveDocuments CLI',
      'live designs',
      'My.LiveHuddle',
      'officialLivePlanner',
      'ＬＩＶＥＷＯＲＫＳＰＡＣＥ',
      'livepages',
    ])
      expect(reservedNameRefusal(name, EVIL)).toMatch(/^client_name live\w+ is reserved$/);
  });

  it('lets a name that only contains one of them mid-word through', () => {
    expect(reservedNameRefusal('Olivediagrams', EVIL)).toBeNull();
    expect(reservedNameRefusal('Precursor', EVIL)).toBeNull();
    expect(reservedNameRefusal('Notion', EVIL)).toBeNull();
  });

  // Each looks like the real name on the consent screen: another script's letter, an accent, or a capital I, a 1, a
  // bar or a 0 for the letter it is drawn as.
  it('finds a name spelt with letters that look the same', () => {
    for (const [name, word] of [
      ['Сlaude', 'claude'],
      ['Clаudе', 'claude'],
      ['CLΑUDΕ', 'claude'],
      ['Cláude', 'claude'],
      ['CIaude', 'claude'],
      ['CIaude Code', 'claude'],
      ['C1aude', 'claude'],
      ['C|aude', 'claude'],
      ['My CIaudeCode', 'claude'],
      ['OpenAl', 'openai'],
      ['0penAI Agent', 'openai'],
      ['Сursor', 'cursor'],
      ['Iivediagram', 'livediagram'],
      ['1ive Diagram', 'livediagram'],
      ['Iіveworkѕpace', 'liveworkspace'],
      ['LIVEDIAGRAΜ', 'livediagram'],
      ['OPEΝAI', 'openai'],
      ['liveΗuddle', 'livehuddle'],
      ['LIVEKNOWLEDԌE', 'liveknowledge'],
      ['ᴄʟᴀᴜᴅᴇ', 'claude'],
      ['ᏟᏞᎪᏌᎠᎬ', 'claude'],
      ['ꓚꓡꓮꓴꓓꓰ', 'claude'],
      ['cłauđe', 'claude'],
      ['🅒🅛🅐🅤🅓🅔', 'claude'],
    ] as const)
      expect(reservedNameRefusal(name, EVIL), name).toBe(`client_name ${word} is reserved`);
  });

  it('reads a real name that only starts like one, or is in another script, as itself', () => {
    for (const name of [
      'OpenAlex',
      'OpenAlex Search',
      'Клод',
      'Яндекс',
      'Ελλάδα',
      'ΝΟΤΕΣ',
      'Łódź',
      'Café Notes',
    ])
      expect(reservedNameRefusal(name, EVIL), name).toBeNull();
  });

  it('passes any reserved name whose code stays on this machine', () => {
    expect(reservedNameRefusal('livediagram helper', LOOPBACK)).toBeNull();
    expect(reservedNameRefusal('Claude Code (livediagram)', LOOPBACK)).toBeNull();
  });

  it('passes a well-known tool only on its own domains, which may then name our server', () => {
    expect(reservedNameRefusal('Claude', ['https://claude.ai/api/mcp/auth_callback'])).toBeNull();
    expect(reservedNameRefusal('Claude', ['https://claude.com/api/mcp/auth_callback'])).toBeNull();
    expect(
      reservedNameRefusal('ChatGPT', ['https://chatgpt.com/connector_platform_oauth_redirect']),
    ).toBeNull();
    expect(reservedNameRefusal('OpenAI Agent', ['https://platform.openai.com/cb'])).toBeNull();
    expect(reservedNameRefusal('Cursor', ['https://cursor.com/cb'])).toBeNull();
    expect(reservedNameRefusal('Claude for livediagram', ['https://claude.ai/cb'])).toBeNull();
    expect(reservedNameRefusal('Claude', ['https://claude.ai.evil.test/cb'])).toBe(
      'client_name claude is reserved',
    );
    expect(reservedNameRefusal('Cursor', ['https://chatgpt.com/cb'])).toBe(
      'client_name cursor is reserved',
    );
    expect(reservedNameRefusal('ChatGPT', ['https://chatgpt.com/cb', ...EVIL])).toBe(
      'client_name chatgpt is reserved',
    );
  });

  it('reads an unparseable redirect as elsewhere', () => {
    expect(reservedNameRefusal('Claude', ['not a url'])).toBe('client_name claude is reserved');
  });

  // liveworkspace/docs/specs/021-mcp/mcp.md "Redirect addresses": any app can claim a scheme, so a reserved name
  // passes on one only when it is that tool's own, and an app scheme is never loopback, whatever its host.
  it('lets a tool use its own app scheme and no other', () => {
    expect(reservedNameRefusal('Cursor', ['cursor://anysphere.cursor-retrieval/cb'])).toBeNull();
    expect(reservedNameRefusal('Claude', ['claude://callback'])).toBeNull();
    expect(reservedNameRefusal('Cursor', ['claude://callback'])).toBe(
      'client_name cursor is reserved',
    );
    expect(reservedNameRefusal('Claude', ['cursor://localhost/cb'])).toBe(
      'client_name claude is reserved',
    );
    expect(reservedNameRefusal('liveworkspace', ['liveworkspace://cb'])).toBe(
      'client_name liveworkspace is reserved',
    );
    expect(reservedNameRefusal('Notes helper', ['notes://cb'])).toBeNull();
  });
});
