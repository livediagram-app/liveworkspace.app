'use client';

import dynamic from 'next/dynamic';

import { useEditorContext } from '@/app/site/[id]/EditorContext';
import { commitUserPreferences } from '@/lib/user-preferences';

const SettingsDialog = dynamic(
  () => import('@/components/dialogs/SettingsDialog').then((m) => m.SettingsDialog),
  { ssr: false },
);

// The editor's one global modal, Settings, gated on its own open flag and reading everything it needs straight from
// EditorContext, so EditorView just renders <EditorModals />.
export function EditorModals() {
  const {
    settingsOpen,
    settingsFocus,
    settingsCategory,
    settingsSection,
    closeSettings,
    userPreferences,
    setUserPreferences,
    selfParticipant,
  } = useEditorContext();

  return settingsOpen ? (
    <SettingsDialog
      settings={userPreferences}
      onChange={(next) => {
        // The row built `next` on this render's preferences; only its change is written, onto the freshest, so another
        // tab's change since is kept. The owner id round-trips it to D1 (docs/specs/007-editor/user-preferences.md).
        setUserPreferences(
          commitUserPreferences(userPreferences, next, selfParticipant?.id ?? null),
        );
      }}
      onClose={closeSettings}
      focus={settingsFocus}
      initialCategoryId={settingsCategory}
      initialSectionId={settingsSection}
    />
  ) : null;
}
