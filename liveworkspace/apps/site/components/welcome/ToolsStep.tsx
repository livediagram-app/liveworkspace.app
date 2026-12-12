'use client';

// Step 5, Assistant and CLI (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow"): the one MCP connection and
// the one CLI, each copied in one press with where it goes. While the step is open and the tab is shown, the account's
// API tokens are read every few seconds: a token the MCP connection made says Connected, one the CLI's sign-in made
// says Signed in (accounts.md "API tokens", each token's `source`).
import { ONBOARDING_TELEMETRY } from '@/lib/explorer/telemetry';
import { useEffect, useState } from 'react';
import type { ApiToken } from '@liveworkspace/api-schema/api-tokens';
import type { SettingsRequest } from '@liveworkspace/settings-ui/request';
import { mcpOrigin } from '@/lib/mcp-connect';
import { useStep } from './flow-context';
import { CopyField, FAINT, INK, MUTED, StatusPill } from './ui';

/** How often the step reads the tokens while it is open. */
export const TOOLS_POLL_MS = 3000;

export const CLI_INSTALL = 'npm i -g liveworkspace';
export const CLI_SIGN_IN = 'liveworkspace auth login';

export type ToolsLive = { mcp: string | null; cli: boolean };

/** What the tokens say: the newest MCP connection's name (or "your assistant"), and whether a CLI has signed in. */
export function toolsLive(tokens: readonly ApiToken[]): ToolsLive {
  const mcp = tokens.filter((t) => t.source === 'mcp').sort((a, b) => b.createdAt - a.createdAt)[0];
  return {
    mcp: mcp ? mcp.name?.trim() || 'your assistant' : null,
    cli: tokens.some((t) => t.source === 'cli'),
  };
}

/** Reads the tokens now and every TOOLS_POLL_MS while the tab is shown; stops when the step closes. */
export function useToolsLive(request: SettingsRequest, every = TOOLS_POLL_MS): ToolsLive {
  const [live, setLive] = useState<ToolsLive>({ mcp: null, cli: false });
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const read = async () => {
      if (document.visibilityState === 'visible') {
        const result = await request<{ tokens?: ApiToken[] }>('/tokens');
        if (!alive) return;
        if (result.ok) setLive(toolsLive(result.data.tokens ?? []));
      }
      if (alive) timer = setTimeout(() => void read(), every);
    };
    void read();
    const shown = () => {
      if (document.visibilityState !== 'visible' || !alive) return;
      clearTimeout(timer);
      void read();
    };
    document.addEventListener('visibilitychange', shown);
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', shown);
    };
  }, [request, every]);
  return live;
}

export function ToolsStep({
  request,
  onLive,
}: {
  request: SettingsRequest;
  onLive: (connected: boolean) => void;
}) {
  const { setArt, announce } = useStep();
  const live = useToolsLive(request);
  const [address] = useState(() =>
    typeof window === 'undefined' ? '' : `${mcpOrigin(window.location)}/mcp`,
  );
  const mcp = live.mcp !== null;

  useEffect(() => {
    setArt({ tools: { mcp, cli: live.cli } });
    onLive(mcp || live.cli);
  }, [setArt, onLive, mcp, live.cli]);
  useEffect(() => {
    if (mcp) announce(`Connected: ${live.mcp}.`);
  }, [mcp, live.mcp, announce]);
  useEffect(() => {
    if (live.cli) announce('The CLI is signed in.');
  }, [live.cli, announce]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_1px_minmax(0,1.35fr)] lg:gap-7">
      <section aria-labelledby="wl-mcp" className="flex min-w-0 flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="wl-mcp" className={`text-[15px] font-semibold ${INK}`}>
            Assistant · MCP
          </h2>
          <StatusPill ok={mcp}>{mcp ? `Connected · ${live.mcp}` : 'Waiting'}</StatusPill>
        </div>
        <CopyField
          text={address}
          label="Copy the MCP Address"
          onCopied={() => ONBOARDING_TELEMETRY.pick('Tools.Mcp')}
        />
        <p className={`text-[13px] leading-[19px] ${MUTED}`}>
          Claude: Settings › Connectors › Add custom connector.{' '}
          <a
            href="/ai"
            // A new tab, so the welcome stays on this step (onboarding.md "Saved as you go").
            target="_blank"
            rel="noopener noreferrer"
            className={`font-semibold underline underline-offset-2 hover:decoration-2 ${INK}`}
          >
            Other Assistants
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </p>
      </section>
      <span aria-hidden className="hidden bg-slate-900/10 lg:block dark:bg-white/10" />
      <section aria-labelledby="wl-cli" className="flex min-w-0 flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="wl-cli" className={`text-[15px] font-semibold ${INK}`}>
            Terminal · CLI
          </h2>
          <StatusPill ok={live.cli}>{live.cli ? 'Signed In' : 'Waiting'}</StatusPill>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <CopyField text={CLI_INSTALL} label="Copy the Install Command" />
          <CopyField
            text={CLI_SIGN_IN}
            label="Copy the Sign-In Command"
            onCopied={() => ONBOARDING_TELEMETRY.pick('Tools.Cli')}
          />
        </div>
        <p className={`text-[13px] leading-[19px] ${FAINT}`}>
          Sign-in opens this browser to approve the device.
        </p>
      </section>
    </div>
  );
}
