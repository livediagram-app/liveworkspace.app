import { BrowserWindow } from '@liveworkspace/marketing-site/components/BrowserWindow';
import { galleryTemplate } from '@/lib/template-gallery';
import { TEMPLATE_SHOT_SIZE, templateShot, templateShotSrcSet } from '@/lib/template-shots';

// A template page's picture, drawn large in its hero (docs/specs/019-marketing/marketing-site.md "Template pages"):
// the template's home page at Desktop in a browser window at its own free address, its Phone page standing in
// front at the corner, both photographs of the real site in its theme (lib/template-shots.ts). One picture to
// assistive tech, named for what it shows. Above the fold, so it loads at once.

/** The address a template's site would publish at: its name, in the form a free address takes
 *  (`livesites.app/live/<name>`). */
export const templateAddress = (name: string): string =>
  `livesites.app/live/${name
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}`;

export function TemplateHeroPicture({ kind }: { kind: string }) {
  const t = galleryTemplate(kind);
  if (!t) return null;
  return (
    <span className="relative block pr-[9%] pb-[7%]">
      <BrowserWindow
        label={`${t.name}, the ${t.title.toLowerCase()} template, at Desktop and Phone`}
        address={`${templateAddress(t.name)}/`}
      >
        <img
          src={templateShot(t.id, 'desktop')}
          srcSet={templateShotSrcSet(t.id)}
          sizes="(min-width: 1024px) 34rem, 92vw"
          alt=""
          width={TEMPLATE_SHOT_SIZE.desktop.width}
          height={TEMPLATE_SHOT_SIZE.desktop.height}
          fetchPriority="high"
          className="block aspect-[8/5] w-full bg-white object-cover object-top"
        />
      </BrowserWindow>
      <span
        aria-hidden
        className="absolute right-0 bottom-0 block w-[26%] overflow-hidden rounded-[0.9rem] bg-slate-900 p-[3px] shadow-[0_24px_48px_-16px_rgb(15_23_42/0.45)] ring-1 ring-slate-900/20 sm:rounded-[1.25rem] sm:p-1 dark:ring-white/15"
      >
        <img
          src={templateShot(t.id, 'phone')}
          alt=""
          width={TEMPLATE_SHOT_SIZE.phone.width}
          height={TEMPLATE_SHOT_SIZE.phone.height}
          className="block aspect-[402/600] w-full rounded-[0.7rem] bg-white object-cover object-top sm:rounded-[1rem]"
        />
      </span>
    </span>
  );
}
