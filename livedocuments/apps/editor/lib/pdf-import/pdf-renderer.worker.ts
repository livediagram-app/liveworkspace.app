// PDF.js's renderer worker (docs/specs/020-import-export/pdf-import.md "Performance"): where the browser can draw in a
// worker, pages are drawn here on an OffscreenCanvas and handed back as pictures. Importing it is all it takes.
import 'pdfjs-dist/legacy/build/pdf.renderer.mjs';
