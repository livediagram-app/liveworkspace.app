# Elements

Follow the references below only as needed; never upfront.

The element kinds a Plan tab places are the board, its cards, plan views, the Sheet, the Form and the Dashboard's
charts, metrics and notes ([Plan tabs](../026-plan/plan-tabs.md)); the charts are specified here because Dashboards
draw them. liveplanner was forked from a diagram editor, and the diagram kinds it carried (mind maps, flowcharts,
sequence diagrams, entities, cards, concept graphics and the rest) are retired entirely: no shape kind of
liveplanner's names them, nothing makes, edits or draws one, and a stored one is dropped on load
([Diagram kinds Plan has no](retired-kinds.md)). Their specs below say so and point there. The plain elements
(shapes, text, stickies, images, annotations, link cards, videos) stay model kinds a paste or an import may bring.

- ./retired-kinds.md - when a stored element of a diagram kind Plan has no turns up, or when asking which kinds Plan keeps and why
- ./blueprints/README.md - when implementing or changing an element from its blueprint
- ./annotations.md - when working on Annotations: Palette marker (themed circle + note glyph): hover to read its note, click to edit
- ./link-cards.md - when working on Link cards: Bookmark element: URL via the element link, drawing its cached preview (liveplanner fetches none)
- ./progress.md - when a stored progress bar or ring turns up: Plan has none; they are retired diagram kinds, dropped on load
- ./shape-markers.md - when working on Shape markers: Status glyph inside a shape (traffic-light dots + checkbox), left of the label; Markers context-menu band
- ./timeline-rail.md - when a stored Timeline turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./rating.md - when a stored rating element turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./pie-chart.md - when working on Data charts (pie + bar + line): the chart kinds a Sheet or Dashboard draws, their rows, key and animations
- ./code-block.md - when a stored code block turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./checklist.md - when a stored checklist element turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./rich-text-notes.md - when working on Rich-text notes: The per-element note becomes a small rich-text project: a 416px popover with an always-visible toolbar (bold / italic / underline, heading + subheading, bullet / numbered lists, links), stored as `noteRich` runs beside the unchanged `note` plain-text mirror, reusing the label runs model so no HTML is ever stored or rendered
- ./page-element.md - when a stored Page element turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./block-type-picker.md - when working on The block-type picker: One dropdown in both rich-text toolbars (Paragraph / Heading 1-3 / Bullet point / Numbered point) replacing the separate heading + list buttons, so heading level and list style read as the single decision a writer actually makes
- ./portal-element.md - when a stored portal turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./youtube-video.md - when working on YouTube video element: A 16:9 Video element in the Media category: a YouTube poster frame that plays inline. The URL lives in the normal element `link` and the id is parsed on render, never stored; the iframe mounts only on play, on the no-cookie origin, and is pointer-inert so the canvas stays draggable
- ./mind-node.md - when a stored mind node turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./flowchart.md - when a stored flowchart turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./lane.md - when a stored lane turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./sankey.md - when a stored Sankey turns up: Plan has no Sankey diagram; a stored one is dropped on load with the other retired kinds
- ./entity.md - when a stored entity turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./embed-providers.md - when working on More than YouTube: The video element embeds Vimeo, Loom, Figma and Google Docs / Sheets / Slides as well. The provider is derived from the link rather than stored; only YouTube publishes a poster, so the rest show a named card with a Load button; nothing third-party loads until asked
- ./website-embed.md - when working on The Website embed: An Embed provider that frames ANY https address on the canvas, alongside the named services. A last-resort catch-all in embedTargetFor: named providers still win their own hosts, a malformed link for a host we know still errors rather than framing its 404, and javascript:/data: are refused before it. Sandboxed without allow-top-navigation, so a framed page cannot navigate the editor tab
- ./web-components-and-no-groups.md - when working on why groups are gone (no `groupId`, Group / Ungroup or `pinned-group` ends; stored ones stripped on read), or a stored web component (Banner, Callout, Stat row, Process, Header) turns up: Plan has none, dropped on load
- ./card.md - when a stored diagram card turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./badge.md - when a stored badge turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./step-number.md - when a stored step number turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./pointer-note.md - when a stored pointer note turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./tag-colours.md - when a stored tab carries tag colours: Plan has none; they went with the diagram card and are ignored
- ./diagram-key.md - when a stored diagram key turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./stack.md - when a stored stack turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./org-chart.md - when a stored org chart turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./sequence-diagram.md - when a stored sequence diagram turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./boundary.md - when a stored boundary turns up: Plan has none; it is a retired diagram kind, dropped on load
- ./concept-graphics.md - when a stored concept graphic turns up: Plan has none; they are retired diagram kinds, dropped on load
- ./tab-window.md - when a stored tab window turns up: Plan has none; it is a retired diagram kind, dropped on load
