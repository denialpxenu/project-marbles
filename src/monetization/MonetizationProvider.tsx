/**
 * Monetization Provider
 *
 * Single source of truth for: ads (AdMob), IAP entitlements, and feature gates.
 *
 * CURRENT STATE
 * -------------
 * Stubbed. The provider exposes a `MonetizationContext` consumers can use,
 * but `purchase()` and `showAd()` are no-ops. Tests pass against this stub
 * without needing native modules installed.
 *
 * WIRING UP REAL AD/IAP SDKS
 * --------------------------
 * 1. Install `react-native-iap` and `react-native-google-mobile-ads`.
 * 2. Add their config plugins to app.config.ts → plugins array.
 * 3. Replace the `stub` implementation below with native calls. The
 *    public API exported from this file does NOT change — components
 *    keep working unmodified.
 * 4. Add the AdMob app ID + IAP product IDs as EAS secrets.
 *
 * Why this indirection: keeps the test suite running in Node without
 * native modules, and lets us toggle monetization off entirely for
 * developer / preview / production via the `enabled` flag.
 */

import React, { createContext, useCallback, useContext, useMemo, useState, ReactNode } from 'react';

// IAP product catalog (Play Console SKUs)
export const IAP_SKUS = {
  SKINPACK_COSMIC:   'marbles.skinpack.cosmic',
  SKINPACK_METALS:   'marbles.skinpack.metals',
  SKINPACK_REALISTIC: 'marbles.skinpack.realistic',
  SKIN_MAKER:        'marbles.skinmaker',
  MULTIPLAYER:       'marbles.multiplayer',
  REMOVE_ADS:        'marbles.removeads',
  BUNDLE_ALL:        'marbles.bundle.all',
} as const;
export type IapSku = typeof IAP_SKUS[keyof typeof IAP_SKUS];

// What the bundle-all SKU implicitly unlocks
const BUNDLE_INCLUDES: IapSku[] = [
  IAP_SKUS.SKINPACK_COSMIC,
  IAP_SKUS.SKINPACK_METALS,
  IAP_SKUS.SKINPACK_REALISTIC,
  IAP_SKUS.SKIN_MAKER,
  IAP_SKUS.MULTIPLAYER,
  IAP_SKUS.REMOVE_ADS,
];

export type AdSlot = 'banner' | 'interstitial' | 'rewarded';

export interface MonetizationApi {
  /** SKUs the user owns (free + purchased). */
  entitlements: Set<string>;
  /** True if the user owns the bundle or remove-ads. */
  adsRemoved: boolean;
  /** Whether monetization is enabled at all (off in dev). */
  enabled: boolean;
  /** Initiate a Play Console purchase flow. Resolves true on success. */
  purchase: (sku: IapSku) => Promise<boolean>;
  /** Restore purchases (called on app launch + manually from settings). */
  restore: () => Promise<void>;
  /** Show an ad. Returns true if the ad completed (for rewarded). */
  showAd: (slot: AdSlot) => Promise<boolean>;
  /** Test-only: forcibly grant a SKU without a Play purchase. */
  _grantForTest: (sku: string) => void;
}

const MonetizationContext = createContext<MonetizationApi | null>(null);

interface ProviderProps {
  children: ReactNode;
  /** Defaults to false outside production builds. Override for staging tests. */
  enabled?: boolean;
}

export function MonetizationProvider({ children, enabled = false }: ProviderProps) {
  const [entitlements, setEntitlements] = useState<Set<string>>(new Set());

  const grant = useCallback((sku: string) => {
    setEntitlements(prev => {
      const next = new Set(prev);
      next.add(sku);
      // Bundle SKU implicitly grants all included SKUs
      if (sku === IAP_SKUS.BUNDLE_ALL) {
        BUNDLE_INCLUDES.forEach(s => next.add(s));
      }
      return next;
    });
  }, []);

  const purchase = useCallback(async (sku: IapSku): Promise<boolean> => {
    if (!enabled) {
      // Dev mode: instantly grant for testing flows
      grant(sku);
      return true;
    }
    // Production stub — replace with `react-native-iap` call:
    //   const result = await requestPurchase({ skus: [sku] });
    //   await finishTransaction({ purchase: result });
    //   grant(sku);
    return false;
  }, [enabled, grant]);

  const restore = useCallback(async () => {
    if (!enabled) return;
    // Production stub — replace with `getAvailablePurchases()` and grant each.
  }, [enabled]);

  const showAd = useCallback(async (_slot: AdSlot): Promise<boolean> => {
    if (!enabled) return true; // Pretend ad completed
    if (entitlements.has(IAP_SKUS.REMOVE_ADS) || entitlements.has(IAP_SKUS.BUNDLE_ALL)) {
      return true; // User paid to remove ads; resolve as if shown
    }
    // Production stub — replace with `react-native-google-mobile-ads` call.
    return false;
  }, [enabled, entitlements]);

  const adsRemoved = useMemo(
    () => entitlements.has(IAP_SKUS.REMOVE_ADS) || entitlements.has(IAP_SKUS.BUNDLE_ALL),
    [entitlements]
  );

  const api = useMemo<MonetizationApi>(() => ({
    entitlements,
    adsRemoved,
    enabled,
    purchase,
    restore,
    showAd,
    _grantForTest: grant,
  }), [entitlements, adsRemoved, enabled, purchase, restore, showAd, grant]);

  return <MonetizationContext.Provider value={api}>{children}</MonetizationContext.Provider>;
}

export function useMonetization(): MonetizationApi {
  const ctx = useContext(MonetizationContext);
  if (!ctx) {
    throw new Error('useMonetization must be used inside a MonetizationProvider');
  }
  return ctx;
}
