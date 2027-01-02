import type { CtaSurface } from '@livemanage/api-schema';
import { SiteHeader } from '@/site';

/** Every marketing page's bar. `surface` only marks Build with AI on /ai itself. */
export function Header({ surface }: { surface: Exclude<CtaSurface, 'Help' | 'Status'> }) {
  return <SiteHeader buildWithAi={surface === 'Ai' ? 'current' : 'link'} account />;
}
