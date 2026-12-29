import { describe, expect, it } from 'vitest';
import { siteIdFromPath, isEditorPath } from './legacy-editor-path';

// The editor lived at /diagram/<id> before the container became a site
// (docs/specs/016-platform/router-app.md, "Legacy editor route").
describe('siteIdFromPath', () => {
  it('reads the id from the editor path', () => {
    expect(siteIdFromPath('/site/abc-123')).toEqual({ id: 'abc-123', legacy: false });
  });
  it('reads the id from an old /diagram/ path and says so', () => {
    expect(siteIdFromPath('/diagram/abc-123')).toEqual({ id: 'abc-123', legacy: true });
  });
  it('ignores the static placeholder and other paths', () => {
    expect(siteIdFromPath('/site/placeholder')).toEqual({ id: null, legacy: false });
    // A share link's own address names no site: the code does.
    expect(siteIdFromPath('/site/shared')).toEqual({ id: null, legacy: false });
    expect(siteIdFromPath('/explorer/recent')).toEqual({ id: null, legacy: false });
  });
});

describe('isEditorPath', () => {
  it('matches the editor route and its old name, nothing else', () => {
    for (const p of ['/site', '/site/x', '/diagram', '/diagram/x'])
      expect(isEditorPath(p), p).toBe(true);
    for (const p of ['/sites', '/diagrams/x', '/explorer', '/design-x'])
      expect(isEditorPath(p), p).toBe(false);
  });
});
