// Every surface's signed-out state (extension.md "Sign-in"): one way forward.
import { Button } from './Button';
import { WorkspaceIcon, Wordmark } from './AppIcon';
import { rpc } from './rpc';

export function SignedOut({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${compact ? 'gap-3 p-6' : 'gap-4 p-10'}`}
    >
      <WorkspaceIcon size={compact ? 32 : 36} />
      <Wordmark className={compact ? 'text-lg' : 'text-xl'} />
      <p className="max-w-72 text-sm text-slate-600 dark:text-slate-300">
        Sign in to liveworkspace in this browser and your diagrams, plans, docs, designs, spaces and
        pages are here, beside every tab.
      </p>
      <Button tone="primary" size="lg" onClick={() => void rpc.signIn()}>
        Sign In
      </Button>
    </div>
  );
}

export function Failed({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2 p-6 text-center text-sm text-slate-600 dark:text-slate-300">
      <p>{message}</p>
      <Button size="sm" onClick={onRetry}>
        Try Again
      </Button>
    </div>
  );
}
