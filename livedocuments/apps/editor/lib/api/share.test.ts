import { IndexError } from '@liveworkspace/index-client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// A share link's resolve when the index refuses it, and when the index gives no answer
// (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants").

const grants = vi.hoisted(() => ({
  documentGrant: vi.fn(async () => null),
  documentGrantRefusal: vi.fn(),
  documentGrantRefusalDomains: vi.fn(() => null),
}));
const index = vi.hoisted(() => ({ resolveShare: vi.fn() }));

vi.mock('./document-grants', () => grants);
vi.mock('@liveworkspace/workbench/lib/index-client', () => ({ indexClient: index }));

const { apiLoadShared } = await import('./share');

beforeEach(() => vi.clearAllMocks());

describe('apiLoadShared', () => {
  it('opens nothing for a link the index does not know or turned off', async () => {
    grants.documentGrantRefusal.mockReturnValue('not_found');
    expect(await apiLoadShared('CODE1', 'u1', 'D1')).toBeNull();
    index.resolveShare.mockRejectedValue(new IndexError(404, 'not_found'));
    expect(await apiLoadShared('CODE2', 'u1')).toBeNull();
  });

  it('throws when the index gave no answer, so the editor shows its load error, not Link Not Valid', async () => {
    grants.documentGrantRefusal.mockReturnValue(null);
    await expect(apiLoadShared('CODE9', 'u1', 'D1')).rejects.toThrow('no answer');
    index.resolveShare.mockRejectedValue(new IndexError(503, 'unknown'));
    await expect(apiLoadShared('CODE10', 'u1')).rejects.toThrow('503');
  });
});
