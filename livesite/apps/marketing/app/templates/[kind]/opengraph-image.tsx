import { readFileSync } from 'node:fs';
import { ImageResponse } from 'next/og';

import { cardSubtitle, renderSocialCard } from '@livesite/ui';
import { TEMPLATE_PAGES, templatePage } from '@/lib/template-pages';
import { TEMPLATE_SHOTS_DIR, TEMPLATE_SHOT_SIZE, templateShotFile } from '@/lib/template-shots';

// Each template page's own social card (docs/specs/019-marketing/marketing-site.md "Template pages"): the site's
// branded card with the template's category, name and line, its real home page beside them (the Desktop picture,
// lib/template-shots.ts, read from public/ at build time). A static PNG per template; the page's metadata leaves the
// brand card off (pageMetadata `ownOgImage`) so this is the one attached.

export const dynamic = 'force-static';
export const alt = 'A livesite template';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export function generateStaticParams() {
  return TEMPLATE_PAGES.map((p) => ({ kind: p.kind }));
}

/** The template's Desktop picture as a data URI, for the card's renderer, which reads no files of its own. */
function pictureUri(id: string): string {
  const file = new URL(
    `../../../public/${TEMPLATE_SHOTS_DIR}/${templateShotFile(id, 'desktop-720')}`,
    import.meta.url,
  );
  return `data:image/jpeg;base64,${readFileSync(file).toString('base64')}`;
}

export default async function TemplateOpenGraphImage({
  params,
}: {
  params: Promise<{ kind: string }>;
}) {
  const page = templatePage((await params).kind)!;
  const { width, height } = TEMPLATE_SHOT_SIZE.desktop;
  const category = page.categories[0]?.label;
  return new ImageResponse(
    renderSocialCard({
      kicker: category ? `${category} template` : 'Template',
      title: page.title,
      subtitle: cardSubtitle(page.line) || undefined,
      art: { src: pictureUri(page.kind), aspect: width / height },
    }),
    { ...size },
  );
}
