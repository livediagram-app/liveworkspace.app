# Text styles: blueprint

Derived from [Canvas and palette](../canvas-and-palette.md#text-element) "Text styles" and "Text Style". The spec
decides; this file only adds engineering precision. Defaults applied where the spec is silent are ledgered in
[DEFAULTS.md](DEFAULTS.md) and cited as `Dn`.

Scope, by file:

| File                                                       | Role                                                                                                     |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `../packages/element-model/src/text-presets.ts` (monorepo) | Shared: `TextPreset`, `presetTextFields`, `restyleText`, `textPresetOf`, `textBoxFor`, `splitTextPx`     |
| `packages/design/src/text-presets.ts`                      | livesites's table (`TEXT_PRESETS`, `TEXT_PRESET_LIST`), `createPresetText`, `applyTextPreset`, read-back |
| `packages/agent-verbs/src/mcp/element-docs.ts`             | Names the styles' sizes and weights for agents, from `TEXT_PRESET_LIST`                                  |

## Domain and naming

- **Text style** is the domain term (`TextPreset` in code, after livedocuments' identifier); its ids are
  `TextPresetId`: `title`, `subtitle`, `heading`, `subheading`, `paragraph`, `quote`, `caption`. "Text type" and "block type" are not synonyms: the block type is a rich-text run's heading
  level, a different control.

## Behaviour and state

- No style is stored. A text wears a style when `textPresetOf` finds a row of `TEXT_PRESET_LIST` with the same drawn
  px (`labelFontPx(textSize) * (textScale ?? 1)`, rounded), `textBold === true` and `textItalic === true`; else none.
- `presetTextFields(preset)`: `width` = `wrapWidth` or `ceil(name.length * px * 0.6) + 8`; `height` =
  `ceil(px * 1.25) + 4`; `label` = the name; `splitTextPx(px)`; `textBold` / `textItalic` only when true;
  `textAlignX: 'left'`, `textAlignY: 'top'`; `sizing` `wrap` with a wrap width, else `fit`.
- `restyleText(el, preset)` on a text: `splitTextPx(px)`; `textScale` deleted when `px <= 48`; `textBold` set or
  deleted; `textItalic` set or deleted; `fontWeight` deleted; a wrapping style sets `sizing: 'wrap'` and
  `width = wrapWidth` only when `sizing !== 'wrap'`; a fitting style sets `sizing: 'fit'`. Any other kind is
  returned as it was (the same object).

## Data and persistence

- Only existing `TextElement` fields are written (`textSize`, `textScale`, `textBold`, `textItalic`, `fontWeight`,
  `sizing`, `width`, `height`, `textAlignX`, `textAlignY`, `label`), so the stored-data validators, the room's
  element-op gate, snapshots and every export need no change.

## Errors and edge cases

- A text with rich-text runs keeps its runs: a run's own size or weight still wins over the whole text's, as with
  the Size slider.
- A text made before text hugged (no `sizing`) takes the style's sizing and hugs from then on.

## Testing

- `../packages/element-model/src/text-presets.test.ts`: fields, split, box for words, restyle, read-back.
- `packages/design/src/text-presets.test.ts`: the table's order, sizes on the slider, distinct looks, factory, restyle.
- `packages/agent-verbs/src/mcp/schema.test.ts`.

## Constants and configuration

- `TEXT_STYLE_WRAP_WIDTH = 320` (a 390 px phone screen less a 35 px margin each side, D128).
- The sizes in the spec's table.

## Defaults ledger

- D128.
