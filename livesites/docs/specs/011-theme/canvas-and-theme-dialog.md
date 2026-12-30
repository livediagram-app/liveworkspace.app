> **Not in livesites's editor.** A site's look is set in Style ([Site editor](../004-interface-design/site-editor.md)). The dialog is gone; the theme catalogue and its rules stay for the stored tab. See [Not in livesites](../002-project-scope/not-in-livesites.md).

# Tab style

A tab stores a **theme**, a **finish**, a **font** and a **canvas**. These are the rules for what a change of theme does to its elements, and for how the editor's own chrome follows it.

## Element colours

A theme change keeps every colour someone chose and moves every colour still on the old theme's to
the new one, **arrows included**: a site's hand-coloured connector is part of the site, so it is no longer reset
to the theme's stroke (livediagram's rule; owner, 2026-11-19).
Two rules are possible:

- **Follow the Theme** (the default): the rule above.
- **Keep as They Are**: no element changes colour; the theme still sets the tab's backdrop, its pages' theme fills
  and the colours new elements take.

The choice is the tab's, stored on it as `keepElementColours` (`true` for Keep as They Are; absent, Follow the
Theme). It is saved with the tab and reaches everyone on the site as a `tab-meta` patch.

## Agents

An agent changes a tab's theme, finish and font after the tab is made with `style_site`
([MCP server](../015-api/mcp-server.md#49g-restyling-a-tab-style_site)), one tab or every tab of the site. Its theme
is applied by one pure transform, `tabWithTheme(tab, id, appearance, options)` with
`isTabThemeId(id)` (`../packages/design-model/src/tab-theme-apply.ts`), which the server runs in the light half, as every agent's change paints. The tab's `keepElementColours`
holds for it. It reaches everyone with the site open as a `tab-meta` patch and the changeset of
its recoloured elements ([Restyling](../024-agents/site-for-agents.md#restyling-style_site)).

## Editor chrome follows the active theme

The editor chrome **follows the active tab's theme** so it matches the diagram you're editing, in two ways. Both the brand accent and the neutral slate surfaces are Tailwind v4 CSS variables (`--color-brand-50..950`, `--color-slate-*`), so `useEditorAccent` retargets those variables for the editor session by injecting one `<style>` element:

- **Accent (both modes).** The active theme's accent (its `elementStroke`) is spun into an 11-stop ramp anchored at `600` (a pale dark-theme stroke is darkened first so white-on-`600` keeps contrast) and emitted as `html:root { --color-brand-* }`, so every `brand-*` utility (buttons, rings, focus outlines) takes the theme colour.
- **Dark mode (a darker version of the theme).** Plain dark mode is the blue-slate dark palette. The hook also emits `html.dark { --color-slate-600..950 }`, a muted-then-shaded ramp of the theme hue (the accent pulled toward neutral slate so it's a tint, not a garish saturated dark), so dark-mode panels / borders / deep backgrounds read as a dark version of the chosen theme. Only the surface stops (600–950) are retargeted; the lighter stops stay neutral so dark-mode text keeps its readable greys. The override is `.dark`-scoped, so CSS handles the mode switch with no JS detection.
- **Both halves in one sheet.** The hook is handed the theme's stroke in its light half AND in its dark half, both
  named outright (`getTheme(id, 'light')`, `getTheme(id, 'dark')`), never the stroke in the viewer's current
  appearance. `html:root` carries the light half's ramp and `html.dark` the dark half's surfaces and, when it differs,
  its ramp, so the sheet is the same whatever the appearance and CSS alone follows a flip. A stroke read in the viewer's
  appearance was memoised on the theme id (the React Compiler cannot see the appearance store), so a System
  appearance the OS flipped at sunset left the header, toolbars and every hover in the old half until a reload (Work
  Tracker 1942).
- **The tint outranks the base by selector.** Dark mode's own palette ([Colour scheme](../004-interface-design/color-scheme.md#dark-palette-steel)) also retargets `--color-brand-*` and the surface stops under `.dark`, so the hook's rules are written as `html:root` (brand) and `html.dark` (surfaces): one element-type step more specific than the base, so the theme's tint wins whatever order the stylesheets load in.
- The `<style>` lives in `<head>` so body-portaled UI (context menus, dialogs, popovers, toasts) inherits both. The **Default** (`brand`) scheme and an unthemed tab have no `elementStroke`, so nothing is injected: the built-in brand stands (sky in light mode, Steel in dark) on the built-in surfaces. Switching tabs re-resolves it; leaving the editor removes the `<style>` so the rest of the app (Explorer, marketing) keeps the defaults.
- The header, the tab bar and the logo opt out ([The app's chrome](#the-apps-chrome)).
- Only the chrome retargets: element colours come from the theme applied to the elements themselves ([Multi-colour (rainbow) themes](multicolour-themes.md)), unaffected.

## The app's chrome

A tab's style tints the canvas side of the editor, never the app around it: the **header, the tab bar and the logo
keep the app's own colours** whatever the active tab's style. The logo takes no colour from the tab, and the header
and tab bar carry `data-app-chrome`, which re-declares the app's brand ramp (light and dark) and dark-mode surfaces
from its theme (the surfaces from `../packages/tailwind-config/theme.css`, the ramp from this product's `packages/tailwind-config/theme.css`), so the tint from `useEditorAccent` stops at their edge.
Custom properties inherit, so the re-declaration on the element wins over the root's tint without any selector
contest. A test (`theme-budget.test.ts`) keeps the block equal to `@theme` and `.dark`. Menus and popovers opened
from them are portaled to the body, so they follow the tab like the rest of the editor's panels.
