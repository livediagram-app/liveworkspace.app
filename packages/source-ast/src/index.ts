import type { SourceFile } from 'typescript/ast';
import { API, JsxEmit, type RawCompilerOptions } from 'typescript/sync';

// The repo's static guards read its own TypeScript (docs/specs/003-system-architecture/source-scanners.md).
// TypeScript 7 parses in its native compiler, reached through its API: the files are opened as one
// throwaway program, and the compiler hands back their trees.

/** The program's options: just the files, no lib, no imports followed, nothing type-checked. */
const compilerOptions: RawCompilerOptions = {
  noLib: true,
  noResolve: true,
  types: [],
  jsx: JsxEmit.Preserve,
  allowJs: true,
};

/**
 * Parses each file on disk into a TypeScript syntax tree, in the order given. Every node knows its
 * parent; `.tsx` files parse as JSX. One compiler process serves the whole batch.
 */
export function parseSourceFiles(paths: readonly string[]): SourceFile[] {
  if (paths.length === 0) return [];
  const api = new API({ cwd: process.cwd() });
  try {
    const program = api.createProgram(paths, compilerOptions);
    return paths.map((path) => {
      const sourceFile = program.getSourceFile(path);
      if (!sourceFile) throw new Error(`[source-ast] the compiler did not parse ${path}`);
      return sourceFile;
    });
  } finally {
    api.close();
  }
}
