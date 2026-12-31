# Repositories

Follow the references below only as needed; never upfront.

A code repository linked to livediagram: its diagrams found with `rg`, read and changed by agents through the CLI,
snapshotted into git when wanted, and its existing diagram-as-code brought in. livediagram stays the single source of
truth for every diagram, except those a repository is put in charge of: those are locked in livediagram and changed by
pull request.

- ./repository-link.md - when working on `livediagram.toml`, mirror levels, mirror and outline files, sync states, the merge, git hooks, the merge driver, or `link review` and its GitHub Action
- ./diagram-sources.md - when binding Mermaid, PlantUML, DOT, draw.io or Excalidraw files to tabs (bridges, directions, markers, strict and relaxed compatibility, residue), or working on a tab's sources record and the re-read that merges a changed source into an edited tab
- ./github-diagrams.md - when working on diagrams kept in GitHub: `in_charge`, the livediagram GitHub App, connecting a repository, locking, unlocking, the pull request, its clash, or what is refused while a diagram is locked
- ./blueprints/README.md - when implementing a repositories spec from its blueprint
