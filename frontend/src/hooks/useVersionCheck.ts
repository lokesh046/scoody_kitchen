import { useEffect, useState } from 'react';

declare const __APP_VERSION__: string;

// Long interval + visible-tab-only: this is a gentle nudge, not a liveness probe. version.json
// is a few bytes served straight off disk by nginx (not the backend/DB), and sits outside
// /assets/ so it's never swallowed by the 1-year immutable cache — but there's still no reason
// to keep polling a backgrounded tab, or to hammer nginx if traffic grows.
const POLL_INTERVAL_MS = 10 * 60 * 1000;
const DISMISS_KEY = 'version-update-dismissed';

async function fetchServerVersion(): Promise<string | null> {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data?.version === 'string' ? data.version : null;
  } catch {
    // Dev server has no dist/version.json, and a flaky request shouldn't surface anything —
    // this is best-effort, not something a visitor should ever see fail.
    return null;
  }
}

export function useVersionCheck() {
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem(DISMISS_KEY)) return;

    let cancelled = false;
    let lastCheck = Date.now();

    const check = async () => {
      const serverVersion = await fetchServerVersion();
      if (cancelled || !serverVersion) return;
      lastCheck = Date.now();
      if (serverVersion !== __APP_VERSION__) {
        setUpdateAvailable(true);
      }
    };

    const interval = window.setInterval(check, POLL_INTERVAL_MS);

    // Catches exactly the "tab sat open since before the last deploy, then got clicked
    // around in" case — worth an extra check on return-to-tab, but only if a while has
    // actually passed, so flipping tabs back and forth doesn't fire requests back-to-back.
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastCheck > POLL_INTERVAL_MS) {
        check();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore (private mode etc.) - worst case the toast can reappear this tab
    }
    setUpdateAvailable(false);
  };

  return { updateAvailable, dismiss };
}
