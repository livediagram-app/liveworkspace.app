// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadImage, savedImageName } from './image-open';

// docs/specs/026-plan/plan-board.md "Viewing a card's pictures": Download saves the original under its name.

const original = vi.hoisted(() => vi.fn<(scope: unknown, id: string) => Promise<Blob | null>>());
vi.mock('@/lib/api/images', () => ({ apiImageOriginal: original }));
const saved = vi.hoisted(() => vi.fn<(blob: Blob, name: string) => void>());
vi.mock('@liveworkspace/ui/download-blob', () => ({ downloadBlob: saved }));

const SCOPE = { ownerId: 'o', projectId: 'p', shareCode: null };
afterEach(() => {
  original.mockReset();
  saved.mockReset();
});

describe('savedImageName', () => {
  it('adds the type’s extension to a name with none, and keeps one that has it', () => {
    expect(savedImageName('Screenshot', 'image/png')).toBe('Screenshot.png');
    expect(savedImageName('Designs 2', 'image/jpeg')).toBe('Designs 2.jpg');
    expect(savedImageName('mock.webp', 'image/webp')).toBe('mock.webp');
    expect(savedImageName('Quote', 'application/pdf')).toBe('Quote');
  });
});

describe('downloadImage', () => {
  it('saves the original read through the checked route, and nothing when it cannot be read', async () => {
    const blob = new Blob(['x'], { type: 'image/gif' });
    original.mockResolvedValueOnce(blob);
    await downloadImage(SCOPE, 'img-1', 'Screenshot');
    expect(original).toHaveBeenCalledWith(SCOPE, 'img-1');
    expect(saved).toHaveBeenCalledWith(blob, 'Screenshot.gif');
    original.mockResolvedValueOnce(null);
    await downloadImage(SCOPE, 'img-2', 'Gone');
    expect(saved).toHaveBeenCalledTimes(1);
  });
});
