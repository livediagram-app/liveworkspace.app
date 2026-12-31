'use client';

// "A new version of livesites is ready." (docs/specs/016-platform/new-version-prompt.md): the shared
// prompt (@liveworkspace/workbench/components/chrome/NewVersionPrompt), bound to this editor's design
// format number, its server release store and its build id.
import { SITE_FORMAT } from '@livesites/api-schema';
import { NewVersionPrompt as SharedNewVersionPrompt } from '@liveworkspace/workbench/components/chrome/NewVersionPrompt';
import {
  EDITOR_BUILD_ID,
  serverFormat,
  subscribeServerRelease,
} from '@liveworkspace/workbench/lib/server-release';

export function NewVersionPrompt(props: { hasUnsavedChanges: () => boolean; reload?: () => void }) {
  return (
    <SharedNewVersionPrompt
      product="livesites"
      editorFormat={SITE_FORMAT}
      serverFormat={serverFormat}
      subscribe={subscribeServerRelease}
      buildMetaName="livesites-build"
      editorBuildId={EDITOR_BUILD_ID}
      {...props}
    />
  );
}
