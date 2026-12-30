import { pageMetadata } from '@livesites/ui';
import { TemplatesHub } from '@liveworkspace/marketing-site/components/TemplatesHub';
import { templatesHubTitle } from '@liveworkspace/marketing-site/lib/template-pages';

import { Breadcrumb } from '@liveworkspace/marketing-site/components/Breadcrumb';
import { BreadcrumbJsonLd } from '@/components/BreadcrumbJsonLd';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import {
  NOUN,
  PRODUCT,
  TEMPLATE_GROUPS,
  TEMPLATE_PAGES,
  templatePicture,
} from '@/lib/template-pages';

// The template hub (docs/specs/019-marketing/marketing-site.md "Template pages"): every site template by Start a Site's
// categories, each a tile with its real home page linking to its own page. @liveworkspace/marketing-site's
// TemplatesHub, in this site's shell.

export const metadata = pageMetadata({
  title: templatesHubTitle(NOUN, PRODUCT),
  description: `${TEMPLATE_PAGES.length} free website templates, each a whole site with its own pages, words and theme: a bakery, a software product, an architecture studio, a conference, a blog and a personal site.`,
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
          lede="Each one is a whole website, every page written and laid out at Desktop, Tablet and Phone in a theme of its own. Open one to see what it holds, then make it yours."
          pictureOf={templatePicture}
        />
      </main>
      <Footer />
    </>
  );
}
