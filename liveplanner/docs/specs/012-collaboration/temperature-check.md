# Temperature check

**Plan has no temperature check.** A temperature check (a fist-of-five gauge everyone in the room answers 1 to 5) is a
diagramming element of the other liveworkspace apps; a Plan tab is a Board, Sheet, Dashboard or Form, and none of them
places, edits or draws one.

It is one of the [diagram kinds Plan has no](../009-elements/retired-kinds.md): `temperature`. Nothing makes, edits,
draws or exports one, and an agent cannot write one. A stored one is dropped on load (`dropRetiredKinds`), an arrow
pinned to it freed where it was drawn, so its tab still loads. The per-participant `responses` primitive it read
([Participant responses](participant-responses.md)) stays.
