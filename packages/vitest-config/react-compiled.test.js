import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { compileReact, reactCompiled } from './react-compiled.js';

// `?compiled` (each product's docs/specs/003-system-architecture/react-state-and-effects.md, "Tests that run the
// compiler"): a module as the editors' build writes it.
const HOOK = (suppress) => `import { useMemo } from 'react';
export function useRow(store: { row(id: string): number }, id: string, at: number) {
  ${suppress === 'next' ? '// oxlint-disable-next-line react/exhaustive-deps -- at says when\n  ' : ''}const row = useMemo(() => store.row(id), [store, id${suppress ? ', at' : ''}]);${suppress === 'line' ? ' // oxlint-disable-line react/exhaustive-deps -- at says when' : ''}
  return row + at;
}
export function Name({ name }: { name: string }) {
  return <b>{name}</b>;
}
`;

describe('compileReact', () => {
  it('memoises a component and keeps its JSX for Vite', async () => {
    const { code } = await compileReact(HOOK(null), '/x/Name.tsx');
    expect(code).toContain('react/compiler-runtime');
    expect(code).toContain('<b>{name}</b>');
    expect(code).not.toContain('useMemo(');
  });

  // The Rust port leaves such a function as written, or its extra dependency (a store's version) would be dropped.
  it.each(['next', 'line'])(
    "leaves a function whose dependencies oxlint's comment suppresses (%s-line) alone",
    async (suppress) => {
      const { code } = await compileReact(HOOK(suppress), '/x/Name.tsx');
      expect(code).toContain('useMemo(() => store.row(id), [store, id, at])');
      // The next function in the file is still compiled.
      expect(code).toContain('react/compiler-runtime');
    },
  );

  it('fails when the compiler compiled nothing, rather than pass on plain React', async () => {
    await expect(compileReact('export const one = 1;\n', '/x/one.ts')).rejects.toThrow(
      /compiled nothing/,
    );
    await expect(
      compileReact(
        "export function Bar() {\n  'use no memo';\n  return <b>hi</b>;\n}\n",
        '/x/Bar.tsx',
      ),
    ).rejects.toThrow(/compiled nothing/);
  });
});

describe('reactCompiled', () => {
  // Coverage skips a module whose name is no file; under the source's own, the copy's counts fell on the source.
  it('names a compiled copy so that coverage leaves it out', () => {
    const last = reactCompiled().at(-1);
    const { code } = last.transform.handler('export {};', '/x/Name.tsx?compiled');
    const name = code.split('//# sourceURL=')[1];
    expect(name).toContain('/x/Name.tsx');
    expect(() => fileURLToPath(name)).toThrow();
  });
});
