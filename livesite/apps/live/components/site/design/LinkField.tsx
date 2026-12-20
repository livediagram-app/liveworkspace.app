'use client';
// Where a button or link goes (site-editor.md "Design panel"): one of the site's pages, a web address or an email.
import type { Site, SiteLink } from '@livesite/design/site';

const FIELD =
  'w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

export function LinkField({
  site,
  value,
  onChange,
}: {
  site: Site;
  value: SiteLink | undefined;
  onChange: (link: SiteLink | undefined) => void;
}) {
  const kind = value?.kind ?? 'none';
  return (
    <div className="space-y-1.5">
      <select
        aria-label="Link Kind"
        className={`${FIELD} cursor-pointer`}
        value={kind === 'page' ? `page:${(value as { pageId: string }).pageId}` : kind}
        onChange={(e) => {
          const v = e.currentTarget.value;
          if (v === 'none') onChange(undefined);
          else if (v.startsWith('page:')) onChange({ kind: 'page', pageId: v.slice(5) });
          else if (v === 'url') onChange({ kind: 'url', url: 'https://' });
          else if (v === 'email') onChange({ kind: 'email', email: '' });
        }}
      >
        <option value="none">Nowhere</option>
        <optgroup label="Pages">
          {site.pages.map((p) => (
            <option key={p.id} value={`page:${p.id}`}>
              {p.title} ({p.route})
            </option>
          ))}
        </optgroup>
        <option value="url">A Web Address</option>
        <option value="email">An Email</option>
      </select>
      {value?.kind === 'url' || value?.kind === 'email' ? (
        <input
          key={value.kind}
          className={FIELD}
          defaultValue={value.kind === 'url' ? value.url : value.email}
          placeholder={value.kind === 'url' ? 'https://example.com' : 'hello@example.com'}
          onBlur={(e) => {
            const v = e.currentTarget.value.trim();
            onChange(value.kind === 'url' ? { kind: 'url', url: v } : { kind: 'email', email: v });
          }}
        />
      ) : null}
    </div>
  );
}
