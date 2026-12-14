// An Offline Mode conversion (docs/specs/006-document/offline-mode.md), declared by the editor on the request
// that performs it, so the feed can say what actually happened: the header, the values and their reading are
// liveworkspace's (@liveworkspace/api-schema/document-conversion).
export {
  DOCUMENT_CONVERSION_HEADER,
  readDocumentConversion,
  type DocumentConversion,
} from '@liveworkspace/api-schema/document-conversion';
