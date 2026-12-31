# livepeople

A private file for each person you work with: catchups, performance, meetings and comments on one timeline.
Read [docs/README.md](docs/README.md) and the root AGENTS.md first. Paths here are relative to `livepeople/`.

## Rules

- **Specs first.** A change updates `docs/specs/` before its code. Specs are in the present tense, with no checkboxes.
- **These are private records about real people.** Every read and write is checked on the server
  ([Privacy](docs/specs/013-workspace/privacy.md)). A new door out of a person's file (a notification, a preview, a
  search, an AI tool, a telemetry event) is refused by default and gets a test that proves what it leaves out.
- **Thin by design.** livepeople isn't a fork. What another app also needs goes in `packages/`, and this folder keeps only
  what is about people ([Source layout](docs/specs/003-system-architecture/source-layout.md)).
- Ports 3800 to 3899 ([Platform registration](docs/specs/016-platform/platform-registration.md)).
- Fixtures, screenshots and help articles name invented people only.
