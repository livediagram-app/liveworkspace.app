'use client';

import { AppDashboard, type AppBodyProps } from '../_shared/AppDashboard';
import { LIVEMANAGE } from './config';

// The page loads each app's dashboard on demand, so this module is where livemanage's own data starts.
export function Body(props: AppBodyProps) {
  return <AppDashboard app={LIVEMANAGE} {...props} />;
}
