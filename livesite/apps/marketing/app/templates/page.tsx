import { pageMetadata } from '@livesite/ui';
import { TemplatesHub } from '@liveworkspace/marketing-site/components/TemplatesHub';
import { templatesHubTitle } from '@liveworkspace/marketing-site/lib/template-pages';

import { Breadcrumb } from '@/components/Breadcrumb';
import { BreadcrumbJsonLd } from '@/components/BreadcrumbJsonLd';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { NOUN, PRODUCT, TEMPLATE_GROUPS, TEMPLATE_PAGES } from '@/lib/template-pages';

// The template hub (docs/specs/019-marketing/marketing-site.md "Template pages"): every listed template by
// category, each a tile linking to its own page. @liveworkspace/marketing-site's TemplatesHub, in this site's shell.

export const metadata = pageMetadata({
  title: templatesHubTitle(NOUN, PRODUCT),
  description: `${TEMPLATE_PAGES.length} free website templates: product, launch, company, store, portfolio, event and blog sites, laid out at every breakpoint and ready to change together.`,
  path: '/templates',
  type: 'website',
});

export default function TemplatesPage() {
  return (
    <>
      <BreadcrumbJsonLd name="Templates" path="/templates" />
      <Header surface="Template" />
      <Breadcrumb items={[{ label: 'Templates' }]} />
      <main>
        <TemplatesHub
          groups={TEMPLATE_GROUPS}
          title={`${TEMPLATE_PAGES.length} free website templates`}
          lede="Every template opens as a new site already laid out, ready to change and share. Pick a category, or open one to see what it holds."
        />
      </main>
      <Footer />
    </>
  );
}
