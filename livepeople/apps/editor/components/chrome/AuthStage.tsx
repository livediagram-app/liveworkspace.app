'use client';

import { Brand } from '@livepeople/ui';
import { createAuthStage } from '@liveworkspace/workbench/components/chrome/AuthStage';

// The Night Band frame every account and connect page stands on, shared by the editors and bound to this one's brand.
export const AuthStage = createAuthStage({ Brand });
