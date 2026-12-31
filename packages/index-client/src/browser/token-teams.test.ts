import { describe, expect, it } from 'vitest';
import { ownSpaceOfToken, teamsOfToken } from './token-teams';

const tokenWith = (claims: unknown) => `h.${btoa(JSON.stringify(claims))}.s`;

describe('teamsOfToken', () => {
  it("reads the teams claim's well-formed entries", () => {
    const token = tokenWith({ teams: [{ id: 't1', name: 'One' }, { id: 2 }, null] });
    expect(teamsOfToken(token)).toEqual([{ id: 't1', name: 'One' }]);
  });

  it('reads a name with any letter in it', () => {
    const json = new TextEncoder().encode(
      JSON.stringify({ teams: [{ id: 't1', name: 'Équipe 🎨' }] }),
    );
    const payload = btoa(String.fromCharCode(...json))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(teamsOfToken(`h.${payload}.s`)).toEqual([{ id: 't1', name: 'Équipe 🎨' }]);
  });

  it('answers none for no token, a guest, or anything unreadable', () => {
    expect(teamsOfToken(null)).toEqual([]);
    expect(teamsOfToken(tokenWith({ kind: 'guest' }))).toEqual([]);
    expect(teamsOfToken('x.!!!.y')).toEqual([]);
  });
});

describe('ownSpaceOfToken', () => {
  const own = { id: 'my_user_a', name: 'Ada’s Space', role: 'member', own: true };
  const utf8 = (claims: unknown) =>
    `h.${btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(claims))))}.s`;

  it('reads the person’s own space, which is no team of the list', () => {
    const token = utf8({ teams: [own, { id: 't1', name: 'One', role: 'admin' }] });
    expect(ownSpaceOfToken(token)).toEqual({ id: own.id, name: own.name, role: 'member' });
    expect(teamsOfToken(token)).toEqual([{ id: 't1', name: 'One' }]);
  });

  it('is null for a guest, and for an account whose My Work isn’t one yet', () => {
    expect(ownSpaceOfToken(null)).toBeNull();
    expect(ownSpaceOfToken(tokenWith({ kind: 'guest' }))).toBeNull();
    expect(ownSpaceOfToken(tokenWith({ teams: [{ id: 'my_user_b', name: 'Bo' }] }))).toBeNull();
  });
});
