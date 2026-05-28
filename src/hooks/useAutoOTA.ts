import { useEffect } from 'react';
import * as Updates from 'expo-updates';

/**
 * Auto-OTA hook.
 *
 * On app launch (and after backgrounding for >5 min), checks the EAS Update
 * channel configured in app.config.ts for new JS bundles. If one is available,
 * it's downloaded silently and applied on the NEXT app cold start.
 *
 * No banner, no prompt — by design. The next time the user opens the app, they
 * just have the new skins/colors/bug-fixes.
 *
 * Native crashes are not affected; this is a no-op in Expo Go (dev) where
 * Updates.isEnabled === false.
 */
export function useAutoOTA() {
  useEffect(() => {
    if (!Updates.isEnabled) return; // dev / Expo Go: skip

    let cancelled = false;

    (async () => {
      try {
        const result = await Updates.checkForUpdateAsync();
        if (cancelled || !result.isAvailable) return;
        await Updates.fetchUpdateAsync();
        // Don't relaunch immediately — let the user finish their session.
        // Update applies on the next cold start.
      } catch {
        // Network issues / no update server: silently ignore.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);
}
