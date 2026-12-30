'use client';
// Renaming the site carries the new name into its header and footer where they still read the old one
// (followSiteName, docs/specs/030-site/section-library.md "Header and Footer"). Only a change seen while the site is
// open: the name it opened with is never pressed onto a site whose words differ. A collaborator's copy of the same
// rename finds nothing more to change.
import { useEffect, useRef } from 'react';
import { followSiteName } from '@livesites/templates/site';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { useSite } from './useSite';

export function useSiteNameFollows(on: boolean): void {
  const name = useOptionalEditorContext()?.siteName ?? null;
  const { site, commit } = useSite();
  const seen = useRef<string | null>(null);
  const hasSite = Boolean(site);
  useEffect(() => {
    if (!hasSite || name === null) return;
    const before = seen.current;
    seen.current = name;
    if (!on || before === null || before === name) return;
    commit((current) => followSiteName(current, before, name) ?? current);
  }, [name, on, hasSite, commit]);
}
