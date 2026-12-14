# Tab bar touch targets: blueprint

Derived from [tab-bar-touch-targets.md](../tab-bar-touch-targets.md).

## Domain and naming

- **Pad**: the invisible `::before` a `touch-target*` utility draws under `(pointer: coarse)`.
- **Strip foot**: the bottom edge of the tab strip (`TAB_STRIP_CLASS`, `overflow-y-hidden`), where a 40px tab stands.
- **Stack target**: the one button over a tab's avatar stack on a touch screen (`data-presence-touch`).

## The parts

| Part                                 | File                                                    | Under a coarse pointer                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------ | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `touch-target-foot`                  | `packages/tailwind-config/theme.css`                    | `::before` at `inset-inline: min(0px, 50% - 22px)`, `top: min(0px, 50% - 24px)`, `bottom: min(0px, 50% - 20px)`: 44px wide, 44px tall from 20px below the box's centre up                                                                                                                                                                                                                                                     |
| Touch-target guard                   | `packages/style-guards/src/touch-target-guard.ts`       | `PAD` matches `touch-target-foot` too, so its host must be positioned                                                                                                                                                                                                                                                                                                                                                         |
| `TAB_MENU_BUTTON_CLASS`              | `packages/workbench/src/components/chrome/tab-shape.ts` | The `⋯` square, `relative h-6 w-6 touch-target-foot`; every product's `EllipsisMenuButton` uses it                                                                                                                                                                                                                                                                                                                            |
| `TAB_ADD_CLASS`, `TAB_CONNECT_CLASS` | same                                                    | `touch-target-foot`; Connect a File `pointer-coarse:ml-4`                                                                                                                                                                                                                                                                                                                                                                     |
| Menu slot                            | `TabFrame.tsx`                                          | `pointer-coarse:pl-2.5 pointer-coarse:pr-2.5` (10px either side of the 24px button: its pad's reach)                                                                                                                                                                                                                                                                                                                          |
| Presence stack                       | `TabPresenceStack.tsx`                                  | Container `relative`, `pointer-coarse:ml-0 min-w-11 justify-center`; each face's slot and the `+N` button `pointer-events-none`; faces keep their `-mr-0.5` overlap; the stack target `absolute inset-0 z-10 hidden pointer-coarse:block touch-target-foot`, `tabIndex=-1`, `aria-hidden`, opening `onOpenCollaborators(only)` (the one active participant's id, else `null`); drawn only when `onOpenCollaborators` is given |
| `CHROME_TOUCH_GAP`                   | `chrome-button.tsx`                                     | `pointer-coarse:ml-2 sm:pointer-coarse:ml-4`, in `CHROME_BTN` (Tools, Settings, the bell, the switch, liveknowledge's footer buttons) and `TourOfferButton`                                                                                                                                                                                                                                                                   |

## Geometry

- A tab: `h-10` at the foot of a 48px strip. A control centred on it has its centre 20px above the foot, so
  `touch-target-foot` spans foot minus 44 to the foot: 4px of the 8px above the tab.
- Add tab: `size-7 mb-1.5`, centre 20px above the foot, same pad.
- Chrome cluster: 28px boxes, pad reach 8px each side; 16px between boxes puts neighbouring pads edge to edge. Get
  Started (about 32px) reaches 6px, so its gap is 2px wider than it needs.
- The menu: 24px box, pad reach 10px; the slot's 10px each side puts the pad edge to edge with the stack target (which
  ends at the stack's box) and 4px (the tab's `pr-1`) short of the tab's end.

## Behaviour and state

- Mouse (fine pointer): no class above applies; the stack target is `display: none`; each face's button opens the
  modal on its person, the `+N` on everyone.
- Touch: faces and `+N` take no hit; the stack target takes every tap on the stack's box and pad.
- A leaving face (exit hold) stays under the target; `only` counts only active faces.
- A collapsed folder's chip shows the same stack (`hiddenPresence`), so it gets the same target.

## Accessibility

- The stack target is `aria-hidden` and `tabIndex=-1`: assistive tech and the keyboard keep the per-face buttons and
  their names ("Collaborators, showing Ada"). A screen reader's activation presses the face's own button.
- Nothing visible changes under a mouse; on a phone only the spacing does.

## Errors and edge cases

- No `onOpenCollaborators` (a surface with no room): no stack target, faces are plain indicators as before.
- Three faces and `+N` (58px): the target is the stack's width, wider than 44.

## Testing

- `packages/style-guards/src/touch-target-guard.test.ts`: `touch-target-foot` needs a positioned host.
- `packages/workbench/src/components/chrome/TabPresenceStack.test.tsx`: the stack target opens the modal on the one
  person, on everyone with two or more, is hidden from assistive tech and out of the tab order, and is absent without
  `onOpenCollaborators`.
- `packages/workbench/src/components/chrome/tab-shape.test.ts`: the menu button, Add tab and Connect a File carry
  `touch-target-foot` and a position.
- In the browser: the hit-box script in the PR (elementFromPoint over each control at 390 and 360px).

## Performance

Classes and one absolutely positioned button per stack: no script, no layout reads, no new renders.
