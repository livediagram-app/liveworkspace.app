'use client';

// The shared Settings panel: livepeople's own settings and the account's, drawn from the platform's catalogue.
import { Dialog, Glyph, NoMatches } from '@liveworkspace/ui';
import {
  createDeviceSettingsStore,
  requestProfileHost,
  SETTINGS_DIALOG_CLASS,
  SETTINGS_DIALOG_SIZE,
  SettingsPanel,
  SettingsUiKitProvider,
  storeFor,
  useSettingsScope,
  type AccountHost,
  type SettingsUiKit,
} from '@liveworkspace/settings-ui';
import {
  SettingsIllustration,
  type SettingsIllustrationId,
} from '@liveworkspace/workbench/components/dialogs/settings/settings-illustrations';
import { createSettingsPanelHost } from '@liveworkspace/workbench/components/dialogs/settings/settings-panel-host';
import { SettingsSignInLink } from '@liveworkspace/workbench/components/dialogs/settings/SettingsSignInLink';
import { useAuthHrefs } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { useDeferredAuth } from '@liveworkspace/workbench/components/providers/deferred-auth';
import { SearchInput } from '@liveworkspace/workbench/components/primitives/SearchInput';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useMemo, useState } from 'react';
import { DeleteAccountDialog } from '../dialogs/DeleteAccountDialog';

const { SETTINGS_APP, settingsRequest, ACCOUNT_SETTINGS, renderSettingsLogo } =
  createSettingsPanelHost('livepeople');

const KIT: SettingsUiKit = {
  Glyph,
  SearchInput,
  NoMatches,
  SignInLink: SettingsSignInLink,
  Illustration: ({ id, ...rest }) => (
    <SettingsIllustration id={id as SettingsIllustrationId} {...rest} />
  ),
};

const GUEST_STORE = createDeviceSettingsStore('livepeople.app', { ownerId: () => null });

export function SettingsDialog({
  category = null,
  onClose,
}: {
  category?: string | null;
  onClose: () => void;
}) {
  const { isSignedIn, user, signOut } = useDeferredAuth();
  const { signInHref } = useAuthHrefs();
  const [scope, setScope] = useSettingsScope();
  const [deleting, setDeleting] = useState(false);
  const name = user?.fullName ?? user?.username ?? user?.email ?? '';
  const account = useMemo<AccountHost>(
    () =>
      isSignedIn && user
        ? {
            identity: {
              name: name || 'Your account',
              email: user.email,
              joined: user.createdAt,
              picture: user.picture ?? null,
            },
            profile: requestProfileHost(settingsRequest, { accountName: name }),
            onSignOut: async () => {
              await signOut({ redirectUrl: '/' });
              return true;
            },
            deleteAccount: () => setDeleting(true),
            ...ACCOUNT_SETTINGS,
          }
        : { guest: { signInHref, things: 'people' } },
    [isSignedIn, user, name, signOut, signInHref],
  );
  return (
    <>
      <Dialog
        open
        onClose={onClose}
        ariaLabel="Settings"
        size={SETTINGS_DIALOG_SIZE}
        phoneSheet={false}
        initialFocus="container"
        className={SETTINGS_DIALOG_CLASS}
      >
        <SettingsUiKitProvider kit={KIT}>
          <SettingsPanel
            app={SETTINGS_APP}
            allowAll={!!isSignedIn}
            scope={isSignedIn ? scope : 'app'}
            onScopeChange={setScope}
            store={isSignedIn ? storeFor(settingsRequest) : GUEST_STORE}
            account={account}
            renderLogo={renderSettingsLogo}
            memoryKey="livepeople:settings-view:v1"
            initialCategoryId={category}
            isMobile={useIsMobileViewport()}
            onClose={onClose}
            title="Settings"
            footer={
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isSignedIn
                  ? 'Saved to your account as you change them.'
                  : 'Kept in this browser. Sign in to have them everywhere.'}
              </p>
            }
          />
        </SettingsUiKitProvider>
      </Dialog>
      <DeleteAccountDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        onDeleted={() => signOut({ redirectUrl: '/' })}
      />
    </>
  );
}
