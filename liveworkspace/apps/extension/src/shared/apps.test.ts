import { describe, expect, it } from 'vitest';
import { APPS, appNoun, appOfHost, appWord, itemUrl, newItemUrl, parseItemLink } from './apps';
import { appOrigin, indexBase, siteOrigin, workspaceOrigin } from './env';

describe('env', () => {
  it('reaches www in production and the port blocks locally', () => {
    expect(siteOrigin('livediagram.app', 'production')).toBe('https://www.livediagram.app');
    expect(siteOrigin('livediagram.app', 'development')).toBe('http://localhost:3100');
    expect(workspaceOrigin('development')).toBe('http://localhost:3000');
    expect(appOrigin('liveplanner', 'production')).toBe('https://www.liveplanner.app');
    expect(indexBase('production')).toBe('https://www.liveworkspace.app/api/index');
  });
});

describe('apps', () => {
  it('lists the eight apps with their words and nouns', () => {
    expect(APPS).toHaveLength(8);
    expect(appWord('livediagram')).toBe('diagram');
    expect(appWord('livesites')).toBe('sites');
    expect(appWord('livepeople')).toBe('people');
    expect(typeof appNoun('liveplanner')).toBe('string');
  });

  it('builds item and new links, with the team when one is chosen', () => {
    const url = itemUrl('livediagram', 'abc123', 'production');
    expect(url.startsWith('https://www.livediagram.app/')).toBe(true);
    expect(url.endsWith('abc123')).toBe(true);
    expect(new URL(newItemUrl('liveplanner', 'team1', 'production')).searchParams.get('team')).toBe(
      'team1',
    );
    expect(new URL(newItemUrl('liveplanner', null, 'production')).searchParams.has('team')).toBe(
      false,
    );
  });

  it('knows each site’s hosts and port block', () => {
    expect(appOfHost('www.livediagram.app')).toBe('livediagram');
    expect(appOfHost('livediagram.app')).toBe('livediagram');
    expect(appOfHost('staging.liveplanner.app')).toBe('liveplanner');
    expect(appOfHost('localhost:3101')).toBe('livediagram');
    expect(appOfHost('127.0.0.1:3205')).toBe('liveplanner');
    expect(appOfHost('localhost:3000')).toBeNull();
    expect(appOfHost('localhost:9999')).toBeNull();
    expect(appOfHost('example.com')).toBeNull();
  });
});

describe('parseItemLink', () => {
  it('reads an item link back, with its tab', () => {
    const href = `${itemUrl('livediagram', 'abc123', 'production')}#t=tab9`;
    expect(parseItemLink(href)).toEqual({ app: 'livediagram', id: 'abc123', tab: 'tab9' });
    expect(parseItemLink(itemUrl('liveknowledge', 'k_1234', 'development'))).toEqual({
      app: 'liveknowledge',
      id: 'k_1234',
      tab: null,
    });
  });

  it('refuses everything else', () => {
    expect(parseItemLink('not a url')).toBeNull();
    expect(parseItemLink('mailto:sam@example.com')).toBeNull();
    expect(parseItemLink('https://example.com/d/abc123')).toBeNull();
    expect(parseItemLink('https://www.livediagram.app/pricing')).toBeNull();
    const base = itemUrl('livediagram', 'x', 'production').slice(0, -1);
    expect(parseItemLink(`${base}ab`)).toBeNull();
    expect(parseItemLink(`${base}shared`)).toBeNull();
    expect(parseItemLink(`${base}a b c d`)).toBeNull();
    // A malformed escape never throws: one such link on a page would stop Live links there.
    expect(parseItemLink(`${base}50%off`)).toBeNull();
  });
});
