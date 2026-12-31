'use client';

import { AppDashboard, type AppBodyProps } from '../_shared/AppDashboard';
import { LIVEPEOPLE } from './config';

// The page loads each app's dashboard on demand, so this module is where livepeople's own data starts.
export function Body(props: AppBodyProps) {
  return <AppDashboard app={LIVEPEOPLE} {...props} />;
}
