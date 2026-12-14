# Sequence text

liveplanner takes no Mermaid: its MCP server, CLI and public API accept no Mermaid text and no node/edge `graph`, and
nothing exports one.

It keeps no sequence model either. The sequence diagram element is one of the
[diagram kinds Plan has no](../009-elements/retired-kinds.md), so the sequence types, the Mermaid `sequenceDiagram`
parser, the sequence layout and the header and key it drew above itself are gone from `packages/project`. The text
width estimate chart values measure with is the shared `@liveworkspace/element-model/glyph-width`.
