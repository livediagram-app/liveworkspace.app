// The favicon's and social pictures' own checks (docs/specs/040-publishing/publishing.md "SEO and social"): one that could
// not be fetched, or that is smaller than it is shown, warns and publishes. The editor refuses a small one as it is
// chosen, so these are for a picture an agent set. Pure.

import {
  PICTURE_NEEDS,
  pagesWithOwnPicture,
  pictureTooSmall,
  type Site,
  type SitePictureKind,
} from '@livesites/design/site';
import type { BuildProblem, ImageAsset } from '../types';
import { pageWords } from './pages';

export function checkSitePictures(
  site: Site,
  images: Readonly<Record<string, ImageAsset>>,
): BuildProblem[] {
  const problems: BuildProblem[] = [];
  const check = (
    kind: SitePictureKind,
    address: string | undefined,
    what: string,
    without: string,
    route: string | null,
  ) => {
    if (!address) return;
    const asset = images[address];
    if (!asset) {
      problems.push({
        code: 'picture_missing',
        route,
        message: `${what} couldn’t be fetched, so ${without}. Choose it again.`,
        blocking: false,
      });
      return;
    }
    if (!pictureTooSmall(kind, asset)) return;
    const { min } = PICTURE_NEEDS[kind];
    problems.push({
      code: 'picture_small',
      route,
      message: `${what} is ${asset.width} by ${asset.height}. It needs ${min.width} by ${min.height} or more, or it blurs.`,
      blocking: false,
    });
  };
  const { favicon, socialImage } = site.settings;
  check('favicon', favicon, 'The favicon', 'the site’s initial is used', null);
  check('social', socialImage, 'The social picture', 'shared links show words only', null);
  for (const page of pagesWithOwnPicture(site))
    check(
      'social',
      page.seo?.image,
      `The social picture of ${pageWords(page.route)}`,
      'its links use the site’s',
      page.route,
    );
  return problems;
}
