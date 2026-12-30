'use client';
// An icon node's glyph (docs/specs/004-interface-design/site-editor.md "Node controls"): the site's icon set as one
// compact grid of the panel's picture tiles, the current one raised. Each glyph is drawn once at module load.
import { SITE_ICONS, SITE_ICON_IDS } from '@livesites/design/site';
import { lucideGlyph } from '@livesites/ui';
import { PictureChoice } from './fields';

/** "arrow-right" reads "Arrow Right". */
export function iconLabel(id: string): string {
  return id.replace(
    /(^|-)([a-z])/g,
    (_m, dash: string, c: string) => `${dash ? ' ' : ''}${c.toUpperCase()}`,
  );
}

const OPTIONS = SITE_ICON_IDS.map((id) => {
  const Glyph = lucideGlyph(SITE_ICONS[id]!, 16);
  return { value: id, label: iconLabel(id), picture: <Glyph /> };
});

export function IconChoice(props: { value: string | undefined; onChange: (id: string) => void }) {
  const current = props.value && SITE_ICONS[props.value] ? props.value : 'sparkles';
  return (
    <PictureChoice
      label="Icon"
      value={current}
      options={OPTIONS}
      columns={6}
      onChange={props.onChange}
    />
  );
}
