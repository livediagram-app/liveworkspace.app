import { expect, it } from 'vitest';

// The page a sign-out opens (background/kept.ts): loading it clears the kept lists, and nothing else kept beside them.
it('clears the kept lists as it loads, and leaves the browser’s own choices', async () => {
  localStorage.setItem('lw-cache:owner', 'u1');
  localStorage.setItem('lw-cache:home:', '["Q1 Launch"]');
  localStorage.setItem('lw-newtab-on', '1');
  await import('./main');
  expect(Object.keys(localStorage)).toEqual(['lw-newtab-on']);
});
