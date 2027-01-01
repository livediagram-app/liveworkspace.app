# Interface design

Follow the references below only as needed; never upfront.

- ./action-parity.md - when adding, renaming or moving an action every app shares (share, rename, duplicate, move to
  the Trash, restore, export, search, open recent, copy link): where each one lives in every app, its label, its
  shortcut and how it says it worked, the one tab menu every editor binds, and the rule that keeps them the same
- ./close-button.md - when adding or changing a modal's or a drawer's header: the one circled X close every modal and
  drawer wears, on a phone and a desktop, and what keeps its own (popovers, search fields, bars)
- ./error-words.md - when writing what an error says: the voice (what happened, then what to do), the classes
  (offline, signed out, no access, not found, conflict, rate limited, server) and their words, and when Try Again shows
- ./focus-ring.md - when giving a shared control its keyboard focus ring, or adding or changing an app's brand colour:
  the 3 to 1 every ring reaches, its colour in light and in dark mode, and the test that measures it
- ./linked-text.md - when drawing text a person or an assistant wrote (a comment, a reply, a form's description), or
  changing which addresses in it become links: what is safe, what stays text, how a link looks and behaves, and where
- ./tab-bar-touch-targets.md - when changing a control on any editor's footer tab bar: its 44 x 44 tap area on a
  touch screen, the avatar stack as one target, the spacing that keeps pads apart, and `touch-target-foot`
- ./template-quality.md - when making, changing or reviewing any app's templates: the 8.5 of 10 bar, the five
  criteria and how to score them from a screenshot, the rounds method, and the lessons from livediagram's pass
- ./undo-not-confirm.md - when adding or changing a destructive action in any app: restorable actions act at once
  with an Undo toast, permanent ones keep a confirm, and every confirm sorted into one or the other
- ./voice-input.md - when adding or changing a field where a person writes to an AI: the microphone every AI prompt
  field wears, where it sits, how listening starts and stops, what it says when it can't, and who hears the sound
- ./blueprints/README.md - when implementing an interface design spec: the blueprints hold the engineering detail derived from it
