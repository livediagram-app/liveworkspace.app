import {
  BreadcrumbJsonLd as SharedJsonLd,
  type BreadcrumbTrailProps,
} from '@liveworkspace/marketing-site/components/BreadcrumbJsonLd';
import { SITE_URL } from '@/site';

export function BreadcrumbJsonLd(props: BreadcrumbTrailProps) {
  return <SharedJsonLd siteUrl={SITE_URL} {...props} />;
}
