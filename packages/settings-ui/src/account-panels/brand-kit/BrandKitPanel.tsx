'use client';

import { useMemo } from 'react';
import { requestBrandKitSource } from '../../brand-kit/brand-kit-source';
import { BrandKitView } from '../../brand-kit/BrandKitView';
import { useAccountPanelsHost } from '../host';

// Settings › Brand Kit (liveworkspace/docs/specs/003-accounts/brand-kit.md "Where people edit it"): the person's own
// kit in the shared editor, over the panel host's account door. A team's kit is its page's Brand tab.
export function BrandKitPanel() {
  const { request } = useAccountPanelsHost();
  const source = useMemo(() => requestBrandKitSource(request, null), [request]);
  // Settings' section is already the card: no frame of its own inside it.
  return <BrandKitView source={source} team={null} framed={false} />;
}
