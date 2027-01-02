// oxlint-disable-next-line typescript/triple-slash-reference -- an ambient declaration reaches a package importing this one no other way
/// <reference path="./pdfjs-worker-modules.d.ts" />
// PDF.js's own worker (liveworkspace/docs/specs/006-media/blueprints/file-viewer.md "The PDF"): it reads and parses a file
// off the main thread. Importing the module is all it takes: it answers on `self` when loaded in a worker.
import 'pdfjs-dist/legacy/build/pdf.worker.mjs';
