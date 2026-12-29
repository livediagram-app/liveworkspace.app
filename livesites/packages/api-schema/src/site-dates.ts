// A site's own dates on create (docs/specs/015-api/api.md "Design dates"): liveworkspace's rule
// (@liveworkspace/api-schema/document-dates), under this product's noun.
export {
  DOCUMENT_DATE_MIN as SITE_DATE_MIN,
  DOCUMENT_DATE_SKEW_MS as SITE_DATE_SKEW_MS,
  documentDates as siteDates,
} from '@liveworkspace/api-schema/document-dates';
