# The close button: blueprint

Derived from [The close button](../close-button.md). Paths start at the repo root.

## The component

`packages/ui/src/dialog/DialogCloseButton.tsx`, exported as `DialogCloseButton` from `@liveworkspace/ui` (and through
each product's `@<product>/ui` and the Explorer's `ui/Dialog.tsx`, which re-exports it):

- Props: `onClick`, `label` ("Close" unless given), `tone` (`light`, the default, or `dark` over a dark bar).
- `size-11 rounded-full`, the lucide X at 18 px. The light well is `bg-slate-900/[0.055]` (hover `/10`, pressed
  `/15`), dark mode `bg-white/[0.08]` (hover `/[0.14]`, pressed `/20`); text slate-700, dark slate-200. The dark tone
  is `bg-white/10` (hover `/20`, pressed `/25`) in white, its focus outline white. The light tones'
  is `focus-visible:outline-brand-600` (dark mode brand-400, [The focus ring](../focus-ring.md)). `cursor-pointer`,
  `motion-reduce:transition-none`. `data-dialog-close` marks it.
- Wrapped in the shared `Tooltip` with its label.
- Closes through `useDialogDismiss()` (a phone sheet slides out first); `useDialogInline()` (a dialog drawn in Tools)
  renders nothing.
- The old `compact` shape is gone: every caller draws the one circle.

## Header rows

- `DialogHeader` (`packages/ui/src/dialog/DialogHeader.tsx`): the actions slot is `-my-2` (a 28 px title line) and
  `gap-1`, so the 44 px circle centres on the title without growing the row.
- The Explorer's `DialogHeader` (`packages/explorer/src/ui/Dialog.tsx`): `-my-2.5` (a 24 px title line).
- Hand-built rows (IdentityPrompt in each editor, liveknowledge's AssignActionDialog) wrap it in `-my-2`.
- `HeroDialogHeader` already centres its actions down its 100 px band. Headers that set `--hero-centre-end` grew by
  1.5rem, the circle's extra width: Settings with its switch 18.5rem, Automations with GitHub 19.5rem, Upgrade
  15.5rem, the tile picker 6rem.
- Tools (`ToolsView.tsx`) pins the close in the corner: its hero header keeps `max-sm:pr-16` so a phone's title stops
  short of it. Learn (`LearnModal.tsx`) is a `Dialog`, its close drawn by `HeroDialogHeader`'s `onClose` as every
  dialog's is.
- The start panel (`packages/workbench/src/components/start/StartPanel.tsx`): Help and the close sit `right-3`,
  centred down the band from `sm` (`sm:top-1/2 sm:-translate-y-1/2`), beside the title's row on a phone; the header
  keeps `pr-28` and the title row `max-sm:pr-24`.
- Version History (livedocuments, liveknowledge): its bar is `h-14` for the circle, which leads it.

## The ⋯ in the pill

- `HeaderCloseWell` (`packages/ui/src/dialog/HeaderCloseWell.tsx`) takes `menu?: ReactNode` (default size only). Without
  it every branch renders as before (the two-part pill, Help alone, the close alone), so no existing header changes.
  With it the pill draws each part in a `data-header-well-part` span: Help, a hairline, the menu, a hairline, the close
  (a part left out takes its hairline with it). A hairline hides while the part before it (`[:hover+&]`,
  `[:active+&]`) or after it (`[&:has(+:hover)]`) is lit, or while an open menu's trigger (`[aria-expanded=true]`)
  sits beside it. The pill rounds the menu's end that is the pill's (`rounded-l-full` first, `rounded-r-full` last).
- `HeaderMenuButton` (`packages/ui/src/dialog/HeaderMenuButton.tsx`, exported from `@liveworkspace/ui`): a forwardRef
  `button` (the caller anchors its menu to it), `size-11`, square, the 18 px ellipsis glyph, the tone from
  `HeaderWellToneContext` (the light tone's hover `/[0.07]`, press and open `/[0.12]`; the dark tone's `white/20`,
  `white/25`), `aria-haspopup="menu"`, `aria-expanded`, `data-header-menu`, wrapped in the shared `Tooltip`.
- `HeroDialogHeader` takes `menu` and hands it to the pill; drawn inside Tools it joins the inline header's actions.
- Inside Tools (`useDialogInline()`) the pill renders the menu alone, rounded whole.
- liveplanner's `ItemPanelMenu` takes `inPill` (draws `HeaderMenuButton` rather than `EllipsisTriggerButton`) and
  `askAi` (`{ label, onAsk }`: the Ask AI row first, the sparkle, then a separator), which `ItemPanel` passes on a
  phone in place of its header button.

## Maximise in the pill

- `HeaderCloseWell` takes `maximise?: ReactNode` (default size only) beside `menu`. Either one draws the parts path:
  Help, the menu, the maximise, the close, each in a `data-header-well-part` span with a hairline between (a part left
  out takes its hairline with it). The first part rounds its `[data-header-well-button]` left when there is no Help,
  the last its right when there is no close (`rounded-l-full`, `rounded-r-full` on the part's span).
- `HeaderMaximiseButton` (`packages/ui/src/dialog/HeaderMaximiseButton.tsx`, exported from `@liveworkspace/ui`):
  `label`, `onClick`, `maximised?` (set: `aria-pressed`, the Minimise glyph), `tooltip?` (default on), `tone?`. A
  `size-11` square, the 16 px lucide maximize-2 / minimize-2 glyph, the ⋯'s tones, `data-header-maximise` and
  `data-header-well-button` (which `HeaderMenuButton` carries too).
- `HeroDialogHeader` takes `maximise` and hands it to the pill; inside Tools the pill renders the menu and the
  maximise alone, each rounded whole, `gap-2` apart.
- `VideoDialog` hands its Full Screen (no tooltip) as `maximise`; liveplanner's `ItemPanel` hands Maximise Card /
  Minimise Card (`maximised`) on a desktop, keeping the loose `ItemMaximiseButton` only where the panel has no pill.

## The guard

`packages/ui/src/dialog/close-button-guard.test.ts` reads every `.tsx` under `packages`, `liveworkspace/apps` and each
product's `apps`. A file that draws a modal, a sheet or a drawer (`<Dialog`, `<HeroDialogHeader`, `<DialogHeader`,
`<PhoneDrawer`, `<BottomSheet`, `<SheetHandle`, `aria-modal`, `useModalGuard(`, `useSheet(`) and also names a button
"Close" or "Close <what>" fails, unless it is on the allow list with why (the search panels' Esc key, livehuddle
ReaderShell's backdrop, Page Info's popover card, the widget gallery's popover header). A second test fails an
allowed file that no longer has what it was allowed for. Popovers (`role="dialog"` without `aria-modal`) are not
modals and are not read.

`packages/ui/src/dialog/header-help-guard.test.ts` also fails a file that draws the pill (`<HeaderCloseWell`,
`<HeroDialogHeader`) and a ⋯ menu (`<EllipsisTriggerButton`, `<EllipsisMenuButton`, the ellipsis glyph, or a component
exported from a file that draws one) without a `menu=` on the pill, or with the ⋯ menu in a hero header's `actions`.
It fails, the same way, a file that draws the pill and a maximise glyph (`MaximizeIcon`, `MinimizeIcon`,
`lucideMaximize2`, `HeaderMaximiseButton`, `ItemMaximiseButton`) without a `maximise=` on the pill, or with one in a
hero header's `actions`.

`<product>/packages/ui/src/touch-targets.test.tsx` holds the circle's `size-11 rounded-full`.

## Performance

No new work on a hot path: one `Tooltip` (its hint hook, idle until hovered) per open dialog's close. The glyph is a
module constant. No bundle growth beyond the Tooltip every dialog already loads with `@liveworkspace/ui`.
