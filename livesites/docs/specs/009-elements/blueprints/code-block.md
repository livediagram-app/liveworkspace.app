# Code block: blueprint

Derived from [Code block](../code-block.md). The spec decides; this file only adds engineering
precision. Defaults applied where the spec is silent are ledgered in [DEFAULTS.md](DEFAULTS.md) and
cited as `Dn`.

Scope, by file:

| File                                                | Role                                                                                          |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `../packages/element-model/src/data-shapes.ts`      | `CODE_LANGUAGES`, `CodeLanguage`, `CODE_MAX_LENGTH`, `isCodeBlockShape`                       |
| `../packages/model-core/src/code-themes.ts`         | `CodeThemeId`, `CodeTheme`, `CODE_THEMES`, `DEFAULT_CODE_THEME`, `codeTheme`, `isCodeThemeId` |
| `packages/design/src/element-types.ts`              | `code`, `codeLanguage`, `codeTheme`, `codeWrap`                                               |
| `../packages/design-model/src/shape-factory.ts`     | Size 320 × 180; seeds `codeLanguage: 'plain'`                                                 |
| `../packages/design-model/src/colors.ts`            | `supportsColours` false; `SELF_PAINTING_SHAPES` membership                                    |
| `../packages/design-model/src/validate.ts`          | Snippet length, closed language set, closed scheme ids                                        |
| `../packages/design-model/src/svg-render-shapes.ts` | `svgCodeBlockShape`, `wrapLine`: the headless render                                          |

## Domain and naming

| Term       | Identifier                            | Meaning                                             |
| ---------- | ------------------------------------- | --------------------------------------------------- |
| Code block | `ShapeKind` `'code-block'`            | The snippet card                                    |
| Snippet    | `ShapeElement.code`                   | Up to `CODE_MAX_LENGTH` characters                  |
| Language   | `ShapeElement.codeLanguage`           | One of `CODE_LANGUAGES`; absent = `'plain'`         |
| Scheme     | `ShapeElement.codeTheme: CodeThemeId` | The card's complete colour set; absent = `midnight` |
| Wrap       | `ShapeElement.codeWrap`               | Long-line wrapping; absent = on                     |
| Badge      | the top-right language text           | Hidden for `plain`                                  |

Banned synonyms: "code theme" in UI copy (say colour scheme), "syntax theme", "snippet language".

## Behaviour and state

### Create

`createShape('code-block', x, y)`: 320 × 180, `codeLanguage: 'plain'`, no `code`. Telemetry
`track('Element', 'Added', 'CodeBlock')` (`SHAPE_TOKENS['code-block']`).

## Interfaces and contracts

```ts
export const CODE_LANGUAGES = [
  'plain',
  'ts',
  'js',
  'python',
  'json',
  'bash',
  'sql',
  'html',
  'css',
  'yaml',
] as const;
export type CodeLanguage = (typeof CODE_LANGUAGES)[number];
export const CODE_MAX_LENGTH = 4000;
export type CodeThemeId =
  'midnight' | 'graphite' | 'ocean' | 'forest' | 'plum' | 'contrast' | 'paper' | 'parchment';
export function codeTheme(id: string | undefined): CodeTheme;
export function isCodeThemeId(id: string | undefined): id is CodeThemeId;
export function svgCodeBlockShape(el: BoxedElement & { type: 'shape' }): string;
// apps/live
export type CodeTokenKind = 'plain' | 'keyword' | 'string' | 'comment' | 'number';
export function tokenizeCode(code: string, language: CodeLanguage): CodeToken[][];
export function tokenizeLoaded(code: string, language: CodeLanguage): CodeToken[][] | undefined;
export function useCodeTokenizer(): boolean;
```

Validation rejections (`isValidElement` returns false): `code` not a string or longer than 4 000;
`codeLanguage` outside `CODE_LANGUAGES`; `codeTheme` failing `isCodeThemeId`. `codeWrap` is not
checked [GE5]. Writers also truncate: the dialog `maxLength`, `save` and `setCodeSelected` slice
to 4 000.

## Data and persistence

| Field          | Class     | Absent means          |
| -------------- | --------- | --------------------- |
| `code`         | persisted | empty (placeholder)   |
| `codeLanguage` | persisted | `plain`               |
| `codeTheme`    | persisted | `midnight`            |
| `codeWrap`     | persisted | wrap on               |
| token arrays   | derived   | recomputed per render |

Scheme ids are permanent. An unknown stored id renders as `midnight` but cannot be written.

## Errors and edge cases

| #   | Case                          | Handling                                                                     |
| --- | ----------------------------- | ---------------------------------------------------------------------------- |
| E1  | Tokenizer chunk fails to load | Plain text; `console.error` and a retry on the next mount                    |
| E2  | Snippet over 4 000 chars      | Truncated by every writer; rejected by validation                            |
| E3  | Unterminated block comment    | Comment to the end of the snippet                                            |
| E4  | Unterminated backtick string  | String carries to later lines                                                |
| E5  | Very long unbroken token      | Wrap on: broken anywhere (canvas), mid-token fallback (export) [GE8]         |
| E6  | More lines than fit           | Clipped by the card on the canvas; export draws `floor((h - 24) / 16)` lines |

## Security and trust

The snippet is untrusted text. The canvas renders it as React text nodes; the export escapes it
with `xmlEscape` inside `xml:space="preserve"` `<text>`. The language and scheme are closed sets
validated on write, so neither reaches markup as a free string. The tokenizer is linear in the
snippet length with no regular expression over the whole input.

## Presentation and UX

- Fixed identity: theme switches never recolour it; eight schemes, dark first.

## Testing

| Rule                                            | Test                                               | File                                               |
| ----------------------------------------------- | -------------------------------------------------- | -------------------------------------------------- |
| Guard matches only `code-block`                 | code block matches only its own kind               | `../packages/design-model/src/data-shapes.test.ts` |
| Bounded snippet, closed language set            | bounds the code block + checklist fields           | `../packages/design-model/src/validate.test.ts`    |
| Every scheme complete, unique, default midnight | code themes cases                                  | `../packages/design-model/src/code-themes.test.ts` |
| Unknown scheme falls back                       | falls back rather than returning undefined         | `../packages/design-model/src/code-themes.test.ts` |
| Headless render: card, lines, badge             | renders a code block as the dark card + mono lines | `../packages/design-model/src/svg-render.test.ts`  |
| Headless wraps word-first; off keeps one line   | code block wrapping cases                          | `../packages/design-model/src/code-themes.test.ts` |
| Tokenizer classes per language                  | none [GE11]                                        |                                                    |
| Degrades to plain until loaded                  | none [GE11]                                        |                                                    |
| Tab inserts two spaces; Save is one undo step   | none [GE11]                                        |                                                    |

## Constants and configuration

| Name                 | Value                       | Provenance / safe range                       |
| -------------------- | --------------------------- | --------------------------------------------- |
| `CODE_MAX_LENGTH`    | 4 000                       | Spec                                          |
| `CODE_LANGUAGES`     | 10 ids                      | Spec                                          |
| `DEFAULT_CODE_THEME` | `'midnight'`                | Spec                                          |
| `CODE_THEMES`        | 8 schemes × 8 colours       | Spec                                          |
| `CODE_FONT_SIZE`     | 12                          | Matches `text-xs` on the canvas               |
| `CODE_LINE_HEIGHT`   | 16                          | Matches `leading-4`                           |
| `CODE_PAD`           | 12                          | Matches `p-3`                                 |
| Export char width    | 7.2 px per char             | Inline estimate in `svgCodeBlockShape` [GE13] |
| Wrap word threshold  | a space past half the width | `wrapLine`                                    |
| Tab width            | 2 spaces                    | Spec                                          |
| Size                 | 320 × 180                   | Spec                                          |
