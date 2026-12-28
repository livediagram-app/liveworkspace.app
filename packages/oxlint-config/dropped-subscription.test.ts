import { beforeAll, describe, expect, it } from 'vitest';
import { findingsOf, lintFixtures, type Finding } from './lint-fixtures';

// A subscription whose value is dropped while rendering (each product's docs/specs/003-system-architecture/linting.md,
// `no-dropped-subscription`): the React Compiler keeps what is read beside it, so the re-render shows the old value.
const RULE = 'liveworkspace(no-dropped-subscription)';
const REACT = "import { useEffect, useMemo, useSyncExternalStore } from 'react';\n";

const FIXTURES = {
  'store.tsx': `${REACT}export function Bar({ s }) { useSyncExternalStore(s.subscribe, s.version); return <b>{s.name()}</b>; }`,
  'react-store.tsx':
    "import * as React from 'react';\nexport function Bar({ s }) { React.useSyncExternalStore(s.subscribe, s.version); return <b>{s.name()}</b>; }",
  'icons.tsx':
    "import { useIconCatalogs } from './icons';\nexport function Glyph({ id, draw }) { useIconCatalogs(); return <b>{draw(id)}</b>; }",
  'hook.ts':
    "import { useNow } from './now';\nexport const useAge = (at, read) => { useNow(); return read(at); };",
  'void-version.tsx':
    "import { useVersion } from './v';\nexport function Bar({ draw }) { const version = useVersion(); void version; return <b>{draw()}</b>; }",
  'void-memo.tsx': `${REACT}export function Bar({ draw, v }) { const d = useMemo(() => { void v; return draw(); }, [draw, v]); return <b>{d}</b>; }`,
  'used.tsx': `${REACT}export function Bar({ s }) { const name = useSyncExternalStore(s.subscribe, s.name); return <b>{name}</b>; }`,
  'effect-hook.tsx':
    "import { useEscape } from './escape';\nexport function Bar({ close }) { useEscape(close); return null; }",
  'void-call.tsx': 'export function Bar({ save }) { void save(); return null; }',
  'void-rest.ts':
    'export const useRest = (o) => { const { a: _a, ...rest } = o; void _a; return rest; };',
  'void-effect.tsx': `${REACT}export function Bar({ v }) { useEffect(() => { void v; }, [v]); return null; }`,
  'void-layout.tsx':
    'export function Bar({ el }) { return <button type="button" onClick={() => { void el.offsetWidth; }}>Go</button>; }',
  'helper.ts': 'export function read(version, draw) { void version; return draw(); }',
  'no-memo-function.tsx': `${REACT}export function Bar({ s }) {\n  'use no memo';\n  useSyncExternalStore(s.subscribe, s.version);\n  return <b>{s.name()}</b>;\n}`,
  'no-memo-file.tsx': `'use client';\n'use no memo';\n${REACT}export function Bar({ s }) { useSyncExternalStore(s.subscribe, s.version); return <b>{s.name()}</b>; }`,
  'bar.test.tsx': `${REACT}export function Bar({ s }) { useSyncExternalStore(s.subscribe, s.version); return <b>{s.name()}</b>; }`,
};

let findings: Finding[];
beforeAll(() => {
  findings = lintFixtures(FIXTURES);
});

const errors = (file: keyof typeof FIXTURES) => findingsOf(findings, file, RULE);

describe('dropped subscription rule', () => {
  it.each(['store.tsx', 'react-store.tsx', 'icons.tsx', 'hook.ts'] as const)(
    'rejects a subscription called as a statement (%s)',
    (file) => {
      expect(errors(file)).toHaveLength(1);
      expect(errors(file)[0]?.message).toMatch(/React Compiler.*readAt/);
    },
  );

  it.each(['void-version.tsx', 'void-memo.tsx'] as const)(
    'rejects a value named only to be a dependency (%s)',
    (file) => expect(errors(file)).toHaveLength(1),
  );

  it.each([
    'used.tsx',
    'effect-hook.tsx',
    'void-call.tsx',
    'void-rest.ts',
    'void-effect.tsx',
    'void-layout.tsx',
    'helper.ts',
    'no-memo-function.tsx',
    'no-memo-file.tsx',
    'bar.test.tsx',
  ] as const)('allows a value used, an effect’s hook and what no compiler keeps (%s)', (file) =>
    expect(errors(file)).toEqual([]),
  );
});
