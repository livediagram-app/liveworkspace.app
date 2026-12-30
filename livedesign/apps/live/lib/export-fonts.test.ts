import { expect, it, vi } from 'vitest';
import { embeddedFontFaces } from './export-fonts';

// What this editor binds (the embedder's own tests are in packages/workbench): its display faces, by their label.
it('knows a display face as well as a shared one', async () => {
  const dead = vi.fn(async () => new Response('down', { status: 503 })) as unknown as typeof fetch;
  expect((await embeddedFontFaces(['inter', 'lobster'], dead)).missing).toEqual([
    'Inter',
    'Lobster',
  ]);
});
