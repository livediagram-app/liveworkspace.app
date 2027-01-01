# The focus ring

Someone moving by keyboard sees which control is selected by the ring around it. Every shared control
(`packages/ui`) draws one: 2 px, shown for the keyboard alone (`focus-visible`), never for a press.

## Its colour

- **At least 3 to 1** against what is behind it (WCAG 1.4.11), in every app's brand colour. A ring set 2 px off its
  control is seen against the surface the control stands on, not against the control's own fill.
- **In dark mode** a control that rings itself in a deep brand step (600 or 700) in light mode takes **brand 400**, the
  step the menus' ring already uses. The deep steps are made to sit under white text, so on the dark surfaces they fall
  as low as 1.6 to 1; brand 400 is 6 to 1 or more on the page, a card and a dialog in every app. Brand 500 holds 3
  to 1 there too, and a control that uses it keeps it.
- **In light mode** nothing changed with this: a main button's ring is brand 700.
- **A quiet button's ring** (outlined, ghost, or filled in a colour of the caller's) is slate 400, 6 to 1 or more in
  dark mode.
- **On a coloured card** (the highlight toast) the ring is white in both modes.

`packages/ui/src/focus-ring-contrast.test.ts` holds it: it reads every app's brand ramps and the dark surfaces from their
stylesheets and measures each shared control's ring, so a new app, a new brand colour or a new control is held to it.
