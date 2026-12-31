# @liveworkspace/document-editor

The editor code livedocuments and liveknowledge share that reads the document model they share
(`@liveworkspace/document-model`; liveworkspace/docs/specs/002-architecture/architecture.md "The shared document
model"): canvas components, hooks, palette sections, Word import and export, and the writing editor's helpers.

## What belongs here

- Editor code both document editors run word for word and that takes the shared `Element` or `Tab`. A product adds only
  optional fields to those types, so its own elements and tabs pass in and come back out as they are.
- Code that names no product: no `@livedocuments/*` or `@liveknowledge/*` import, no storage key, no product copy
  (`exports.test.ts` holds the imports).
- Its tests come with it and run here once. An editor keeps a test only for what it binds.

What it does not hold: code other editors also run and that reads no document type (`@liveworkspace/workbench`), and
code that reads a product's own fields (pages, knowledge fields), which stays in that editor.

## Use

Every module is its own subpath, named after its path under `src/`, with no barrel, so an editor bundles only what it
imports:

```ts
import { useMapSetters } from '@liveworkspace/document-editor/hooks/canvas/useMapSetters';
```

The folders keep the editors' layout, so a module's place says where it came from; what sat in `app/document/[id]` is in
`hooks/editor` and `lib`. Each editor's `app/globals.css` points Tailwind at `src`, and its repo-scan guards read `src`
beside the workbench's.

## Telemetry

`lib/telemetry` exports `track`, typed on the events this package sends. It calls the `track` the editor binds to the
workbench (`packages/workbench/README.md` "Bindings"). Each editor's `lib/workbench-bindings.ts` passes its own through
`documentTrack`, so typecheck fails if a product's vocabulary drops an event used here. A new event joins the two unions
in `lib/telemetry.ts` on the commit that sends it.
