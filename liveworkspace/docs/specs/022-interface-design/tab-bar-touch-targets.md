# Tab bar touch targets

Status: shipped (Work Tracker 1815)

Every editor's footer tab bar (livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge, livesites) is drawn
by the same shared parts: the tab (`TabFrame`), the avatars on it (`TabPresenceStack`), Add tab and Connect a File
(`TabStrip`), and the controls on its right (`CHROME_BTN`, Tools, Settings, Learn). On a touch screen each of
them is a tap area of at least **44 x 44 px** (on a phone's bar, Add tab, Connect a File and the right-hand controls
36 x 44, below), and no two of those areas overlap, so a thumb meant for one control
never opens its neighbour. Each product's touch-targets spec (`docs/specs/004-interface-design/touch-targets.md`) holds
the general rule (the pad grows, not the control); this spec is the tab bar's part of it, once for every app.

## What

- **The tap area grows, the drawing does not.** Under a mouse the bar looks and measures exactly as before. Under a
  coarse pointer each control gets its 44px through an invisible pad, and where two pads would meet the controls
  stand further apart. No glyph, button or tab is drawn larger.
- **The avatars on a tab are one target.** Two 16px faces side by side can't be told apart under a thumb, so on a touch
  screen the whole stack is a single target at least 44px wide (its faces centred in it, overlapping as they do under
  a mouse) and 44px tall. A tap opens the Collaborators modal: on the one person there, or on everyone when there are
  more. A mouse still picks a face, and a screen reader still reads and presses each face's own button.
- **The Tab menu stands clear.** On a touch screen the open tab's `⋯` keeps 10px either side of its 24px square, the
  room its pad reaches into, so the pad takes no tap meant for the avatars, the tab's name or the next tab.
- **Pads stand on the strip's foot.** A tab is 40px tall in a 48px strip that clips at its foot (the screen's edge on a
  phone), so a pad centred on a tab's control would lose its bottom 2px there. The tab's controls (the avatars, the
  Tab menu) and Add tab and Connect a File carry `touch-target-foot`, a pad 44px tall from the foot up and 44px wide.
- **The right-hand controls stand 16px apart, 8px on a phone.** Learn, Tools and Settings are 28px boxes. From `sm` up
  their pads reach 8px past them and the cluster's own margin stands them 16px apart, so their pads meet edge to edge;
  the bell and the light and dark switch, shown on a tablet, keep the same spacing, and Connect a File stands 16px off
  Add tab. A phone's bar gives its tabs that room instead (owner, 2026-12-17: "the spacing between items is too wide,
  meaning less space for tabs"): its controls, Add tab and Connect a File stand 8px apart, each pad 36px wide and 44px
  tall, so pads still meet edge to edge and never overlap.
- **One line on a phone.** Below `sm` the right-hand controls sit 4px lower than the bar's middle, level with the tabs'
  names, Add tab and Connect a File, which all stand on the strip's foot.
- **The strip still scrolls.** The extra room makes the open tab a little wider on a phone (about 16px with its menu,
  and the avatars' 44px); the strip scrolls sideways as before, and the bar never scrolls the page.

## Measured

On a 390 and a 360px phone, light and dark, with one tab and with eight, avatars on the open tab: every control's hit
region (the points where `document.elementFromPoint` lands on it) is at least 44 x 44 and a full rectangle, no
neighbour taking a bite of it. Before this, the Tab menu took 34 x 42, Add tab 45 x 42 and Tools 38 x 44, each bitten
by a neighbour or clipped by the strip.

## Non-goals

- A bigger drawn tab, glyph or button on a phone.
- The tab's name: it is the tab's full height and its own width already, and nothing overlaps it now.
- The Explorer's bottom bar on the site, which is not a tab bar.
