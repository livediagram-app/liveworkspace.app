// PDF.js's own worker (docs/specs/020-import-export/pdf-import.md "Performance"): it reads and parses the file off
// the main thread. Importing the module is all it takes: it answers on `self` when loaded in a worker.
import 'pdfjs-dist/legacy/build/pdf.worker.mjs';
