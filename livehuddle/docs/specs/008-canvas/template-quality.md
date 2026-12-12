# Template quality

Status: shipped (Work Tracker 1725)

Every livehuddle template scores **at least 8.5 out of 10** on the shared
[template quality guide](../../../../liveworkspace/docs/specs/022-interface-design/template-quality.md): five criteria
(First screen, Economy, Layout, Content, Finish), two points each, scored from screenshots of the template as the
editor opens it on a 1440x900 desktop, in light and dark. livediagram's pass (Work Tracker 1721) is the reference; this
spec adds what is particular to livehuddle, whose templates are **Spaces to walk round**: rooms, halls, gardens and
buildings of floors, always drawn in the [3D view](3d-view.md), not boards to read. Each Space's own content is in
[Virtual Office and space templates](../012-collaboration/virtual-office-template.md),
[The immersive pass](../012-collaboration/immersive-templates.md) and
[New Space templates](../012-collaboration/new-space-templates.md).

## How a template is looked at

- Through the real path: `/new?template=<kind>` on the router, as a person following a template link or picking it on
  Start a Space. The Space **opens walking**: the character arrives on the Avatar Pad and the camera centres it at
  180% ([Avatar mode](avatar-mode.md) "The camera"). That arrival is the **first screen**.
- Then **Edit**, which frames the whole tab ([Avatar mode](avatar-mode.md) "Edit frames the whole tab"): the
  **plan view**, what an Editor sees of the whole Space before changing it, and what a Space's size is judged on.
- A building's other floors are looked at from their tabs, the same two ways.
- Blank Space is not scored: it is one Avatar Pad on purpose.

## The criteria, read for Spaces

The shared guide's five criteria hold as written. For a Space to walk round they read:

| Criterion        | What it asks of a livehuddle template                                                                                                                                                                                                                                                                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **First screen** | The arrival shows what the Space is for: the character stands among the people's places (the desks, the stage, the bar) with the room's heart in view, not facing a bare wall or a stretch of empty floor. In Edit the whole plan frames at a zoom where its pieces read (about 45% and up for one building; a whole site or town may open lower).                                          |
| **Economy**      | Rooms are as big as what happens in them: an aisle to walk between seats (`TEMPLATE_AISLE`) and the clear floor before every Door, and no more. No room is a hall of bare floor round a few pieces, and no piece is there only to fill a corner. A pod is small, a campus is big: size is judged against the Space's purpose, never one hard limit.                                         |
| **Layout**       | Rooms share wall lines and the plan's outline is tidy (rows of rooms the same depth, edges lined up); furniture stands in rows and groups, against its wall and facing what it belongs to; doors open onto paths or open floor; nothing stands on anything; the arrival and every room's way in are clear ([Made for 3D](../007-editor/templates-by-mode.md#made-for-3d), `template3dFit`). |
| **Content**      | Each room has a reason to walk to it, named for what it is, with the pieces that place really has (a ward has beds and a nurses' station, a gallery has pictures); Notice Board notes read like the place's own words.                                                                                                                                                                      |
| **Finish**       | Floors, rugs and walls in a palette that suits the place, lamps where people sit, glass where people should see in; it reads in light and dark, and its walls never hide the arrival.                                                                                                                                                                                                       |

## Keeping it there

- The Spaces' own tests hold every layout rule above that code can check: walkable, roomy aisles, doors clear, signs,
  `template3dFit` on every tab ([Templates by mode](../007-editor/templates-by-mode.md) "Testing").
- A change to a template is rescored from fresh screenshots of the arrival and the plan, light and dark, against the
  guide before it ships.

## What it took (Work Tracker 1725)

Round 0 scored the 41 Spaces from 6 to 8.5 (mean 7.9); 18 were under the bar. Four rounds of changes, each rescored from
fresh shots, brought every one to 8.5 or more; no template was removed or merged, and no round lowered a score. The
faults, most costly first:

- **Open floor with no walls** (6/10): the Hotel's lobby, the Co-working Tower's ground floor, the Interview Suite's
  waiting area and the Client Lounge's lounge were bare ground between closed rooms, their sofas and desks floating.
  Each became a room of its own, its back wall the rooms' front wall and its Door the building's front door.
- **Rooms bigger than what happens in them**: the shared quarter-bigger pass (`TEMPLATE_ROOMY`) left the Team Pod,
  Focus Library, All-Hands Hall and Virtual Office as halls of bare floor round their pieces. Each now opens out by its
  own smaller share (`ROOMY_BY_KIND`). The Training Room, the Games Night Den's hall, the Arcade Floor, the Sprint
  Studio's Team Floor and the two lounges were made smaller, their front pieces moving with their front walls.
- **A ragged outline**: rooms of different depths side by side (the Coworking Space's glass rooms, the Client Lounge's
  row) were made one depth; the Startup HQ's road runs along the whole front.
- **Pieces that read as left behind**: the Cafe's pair of chairs with no table, the Virtual Office's lone desk, the
  Beach Offsite's truck on the walk's edge and its hammocks at odd angles, the All-Hands foyer's lamps out on the floor.

The scores per round, each with its reason, and the before and after shots are in Work Tracker 1725's PR.
