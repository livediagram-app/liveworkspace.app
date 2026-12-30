import {
  BreadcrumbJsonLd as SharedJsonLd,
  type BreadcrumbTrailProps,
} from '@liveworkspace/marketing-site/components/BreadcrumbJsonLd';
import { SITE_URL } from '@livedocuments/ui';

/** A subpage's BreadcrumbList structured data, on this product's origin. */
export function BreadcrumbJsonLd(props: BreadcrumbTrailProps) {
  return <SharedJsonLd siteUrl={SITE_URL} {...props} />;
}
