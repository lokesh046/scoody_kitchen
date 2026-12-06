import { RefreshCw, X } from 'lucide-react';
import { useVersionCheck } from '../hooks/useVersionCheck';

export function VersionUpdateToast() {
  const { updateAvailable, dismiss } = useVersionCheck();

  if (!updateAvailable) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-3 bg-ink text-paper px-4 py-3 rounded-sm shadow-lg max-w-[calc(100vw-2rem)]"
    >
      <p className="font-body text-xs sm:text-sm">A new version of Hearth &amp; One is available.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="flex items-center gap-1.5 shrink-0 bg-turmeric text-ink font-body font-bold text-xs px-3 py-1.5 rounded-sm cursor-pointer hover:brightness-95 transition"
      >
        <RefreshCw className="w-3 h-3" />
        Refresh
      </button>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="shrink-0 text-paper/60 hover:text-paper cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
