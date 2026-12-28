// A module run through the React Compiler for a test (each product's docs/specs/003-system-architecture/
// react-state-and-effects.md, "Tests that run the compiler"). Vitest runs source uncompiled, so a render-time read the
// compiler freezes in production passes every ordinary test. A test that needs the compiler's own behaviour imports the
// module under test with `?compiled` (`vi.importActual<typeof import('./x')>('./x?compiled')`); that module alone is
// compiled, and what it imports is shared with the test.
//
// It costs nothing elsewhere: Babel loads on the first `?compiled` import, and no other file is looked at.

const COMPILED = /\?compiled$/;

// The editors build with the Rust port, which leaves alone a function whose hook dependencies are suppressed, oxlint's
// comment included; the Babel plugin knows only ESLint's.
const SUPPRESSIONS = ['react/exhaustive-deps', 'react-hooks/exhaustive-deps'];
const asEslint = (code) =>
  code
    .replace(/oxlint-disable(?:-next)?-line/g, 'eslint-disable-next-line')
    .replace(/oxlint-disable/g, 'eslint-disable');

let babel;
const tools = () =>
  (babel ??= Promise.all([
    import('@babel/core'),
    import('babel-plugin-react-compiler'),
    import('@babel/plugin-syntax-typescript'),
    import('@babel/plugin-syntax-jsx'),
  ]).then((modules) => modules.map((m) => m.default?.default ?? m.default ?? m)));

/** `code` as the React Compiler writes it, its JSX left for Vite. A component or hook the compiler cannot
 *  compile throws: a test that asks for the compiler must not pass on plain React. */
export async function compileReact(code, filename) {
  const [core, compiler, typescript, jsx] = await tools();
  const failed = [];
  let compiled = 0;
  const logger = {
    logEvent: (_file, event) => {
      if (event.kind === 'CompileSuccess') compiled++;
      else if (event.kind === 'CompileError' || event.kind === 'PipelineError')
        failed.push(String(event.detail?.options?.reason ?? event.detail?.reason ?? event.data));
    },
  };
  const out = await core.transformAsync(asEslint(code), {
    filename,
    babelrc: false,
    configFile: false,
    sourceMaps: true,
    plugins: [
      [typescript, { isTSX: /x$/.test(filename) }],
      jsx,
      [compiler, { panicThreshold: 'none', eslintSuppressionRules: SUPPRESSIONS, logger }],
    ],
  });
  if (compiled === 0)
    throw new Error(
      `${filename}: the React Compiler compiled nothing in it${failed.length ? ` (${failed.join('; ')})` : ''}`,
    );
  return { code: out.code, map: out.map };
}

/** The Vite plugins behind `?compiled` (in `baseConfig`). */
export function reactCompiled() {
  return [
    {
      name: 'liveworkspace:react-compiled',
      enforce: 'pre',
      transform: {
        filter: { id: COMPILED },
        handler(code, id) {
          return compileReact(code, id.replace(COMPILED, ''));
        },
      },
    },
    {
      // Coverage finds a module by its file and drops the query, so it laid the compiled copy's counts over the
      // source's own lines, and a file held at 100% failed. Under a name that is no file, the copy is left out: the
      // ordinary tests cover the source. Last, as Vite's own transform drops comments.
      name: 'liveworkspace:react-compiled-uncovered',
      enforce: 'post',
      transform: {
        filter: { id: COMPILED },
        handler(code, id) {
          return { code: `${code}\n//# sourceURL=react-compiled:${id}`, map: null };
        },
      },
    },
  ];
}
