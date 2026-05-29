/**
 * Monetization Provider
 *
 * Single source of truth for: ads (AdMob), IAP entitlements, and feature gates.
 *
 * APPROVED PRICE LIST (Play Console SKUs — register these in Play Console)
 * ------------------------------------------------------------------------
 *   skins_zen_pack       $1.99   one-time  → 6 pearl/jade/obsidian skins
 *   skins_cosmic_pack    $2.99   one-time  → 8 nebula/aurora/galaxy skins
 *   bg_premium_pack      $2.99   one-time  → all premium backgrounds
 *   marbles_pro          $7.99   one-time  → everything above + Skin Maker UI + ad-free
 *   marbles_supporter    $0.99   monthly   → ad-free + monthly skin drop
 *
 * AD STRATEGY (approved)
 * ----------------------
 *   - Rewarded video: unlock individual skins (one-off, not for whole pack)
 *   - Interstitial: every 5 completed levels
 *   - No banners (would break the zen vibe)
 *
 * CURRENT STATE
 * -------------
 * Native SDKs are imported behind a runtime guard — when running in Jest
 * (where `process.env.JEST_WORKER_ID` is set) or when the modules aren't
 * available, the provider falls back to the dev stub so tests pass without
 * native installs. EAS Build runs see the real SDKs.
 *
 * WIRING UP REAL AD/IAP SDKS
 * --------------------------
 * 1. `npm install react-native-iap react-native-google-mobile-ads --legacy-peer-deps`
 * 2. Add the AdMob plugin to app.config.ts → plugins array.
 * 3. Set EAS secrets:
 *      EXPO_PUBLIC_ADMOB_APP_ID_ANDROID  (e.g. ca-app-pub-XXX~YYY)
 *      EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID
 *      EXPO_PUBLIC_ADMOB_REWARDED_ID
 * 4. Register the SKUs above in Play Console.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from 'react';

// ─── SKUs ─────────────────────────────────────────────────────────────
// Play Console product IDs (lowercase, underscore — Play's preferred format)
export const IAP_SKUS = {
  SKINS_ZEN_PACK:    'skins_zen_pack',
  SKINS_COSMIC_PACK: 'skins_cosmic_pack',
  BG_PREMIUM_PACK:   'bg_premium_pack',
  MARBLES_PRO:       'marbles_pro',
  MARBLES_SUPPORTER: 'marbles_supporter',
} as const;
export type IapSku = typeof IAP_SKUS[keyof typeof IAP_SKUS];

// Pricing metadata (display only — Play Console is source of truth)
export const IAP_CATALOG: Record<IapSku, {
  price: string;
  type: 'iap' | 'subscription';
  title: string;
  description: string;
}> = {
  [IAP_SKUS.SKINS_ZEN_PACK]:    { price: '$1.99',     type: 'iap',          title: 'Zen Skin Pack',     description: '6 pearl, jade & obsidian marbles' },
  [IAP_SKUS.SKINS_COSMIC_PACK]: { price: '$2.99',     type: 'iap',          title: 'Cosmic Skin Pack',  description: '8 nebula, aurora & galaxy marbles' },
  [IAP_SKUS.BG_PREMIUM_PACK]:   { price: '$2.99',     type: 'iap',          title: 'Premium Backgrounds', description: 'All premium scene backgrounds' },
  [IAP_SKUS.MARBLES_PRO]:       { price: '$7.99',     type: 'iap',          title: 'Marbles Pro',       description: 'All packs + Skin Maker + ad-free' },
  [IAP_SKUS.MARBLES_SUPPORTER]: { price: '$0.99/mo',  type: 'subscription', title: 'Marbles Supporter', description: 'Ad-free + monthly skin drop' },
};

// MARBLES_PRO bundle implicitly grants
const PRO_INCLUDES: IapSku[] = [
  IAP_SKUS.SKINS_ZEN_PACK,
  IAP_SKUS.SKINS_COSMIC_PACK,
  IAP_SKUS.BG_PREMIUM_PACK,
];

// ─── Ad slots ─────────────────────────────────────────────────────────
export type AdSlot = 'interstitial' | 'rewarded';

// Interstitial cadence: every N completed levels
export const INTERSTITIAL_LEVEL_INTERVAL = 5;

// ─── Context API ──────────────────────────────────────────────────────
export interface MonetizationApi {
  entitlements: Set<IapSku>;
  adsRemoved: boolean;
  enabled: boolean;
  /** True when running in test/Node, where real SDKs are stubbed. */
  isStub: boolean;
  purchase: (sku: IapSku) => Promise<boolean>;
  restore: () => Promise<void>;
  showAd: (slot: AdSlot) => Promise<boolean>;
  /** Notify provider a level was completed; returns true if ad shown. */
  notifyLevelCompleted: (levelNumber: number) => Promise<boolean>;
  /** Skin maker UI unlocked? */
  skinMakerUnlocked: boolean;
  /** Test-only helper. */
  _grantForTest: (sku: IapSku) => void;
}

const MonetizationContext = createContext<MonetizationApi | null>(null);

// ─── Runtime SDK loader ───────────────────────────────────────────────
// Skip native module loads when:
//   - Jest (JEST_WORKER_ID set)
//   - Expo Go (Constants.appOwnership === 'expo' — no native modules)
//   - require() throws (modules not installed)
// In any of these cases we run in stub mode so the rest of the app loads.
let IS_TEST = typeof process !== 'undefined' && !!process.env.JEST_WORKER_ID;
let IS_EXPO_GO = false;
try {
  // Lazy require so this file is still importable in pure Node tests
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Constants = require('expo-constants').default;
  IS_EXPO_GO = Constants?.appOwnership === 'expo';
} catch {
  // expo-constants unavailable (Node/Jest) — treat as not Expo Go
}
const SKIP_NATIVE = IS_TEST || IS_EXPO_GO;

interface NativeIAP {
  initConnection: () => Promise<unknown>;
  endConnection: () => Promise<unknown>;
  requestPurchase: (opts: { skus: string[] }) => Promise<unknown>;
  finishTransaction: (opts: { purchase: unknown }) => Promise<unknown>;
  getAvailablePurchases: () => Promise<Array<{ productId: string }>>;
  purchaseUpdatedListener: (cb: (p: { productId: string }) => void) => { remove: () => void };
  purchaseErrorListener: (cb: (e: Error) => void) => { remove: () => void };
}
interface NativeAds {
  InterstitialAd: { createForAdRequest: (id: string) => InterstitialAdInst };
  RewardedAd:     { createForAdRequest: (id: string) => RewardedAdInst };
  AdEventType:    Record<string, string>;
  RewardedAdEventType: Record<string, string>;
  TestIds:        { INTERSTITIAL: string; REWARDED: string };
}
interface InterstitialAdInst {
  load: () => void;
  show: () => Promise<void>;
  addAdEventListener: (type: string, cb: () => void) => () => void;
}
interface RewardedAdInst extends InterstitialAdInst {
  // RewardedAd has the same shape we need plus reward callback
  addAdEventListener: (type: string, cb: (r?: { amount: number; type: string }) => void) => () => void;
}

let nativeIAP: NativeIAP | null = null;
let nativeAds: NativeAds | null = null;

if (!SKIP_NATIVE) {
  try { nativeIAP = require('react-native-iap') as NativeIAP; } catch { /* not installed */ }
  try { nativeAds = require('react-native-google-mobile-ads') as NativeAds; } catch { /* not installed */ }
}

// ─── Provider ─────────────────────────────────────────────────────────
export function MonetizationProvider({
  children,
  enabled = !SKIP_NATIVE,
}: {
  children: ReactNode;
  enabled?: boolean;
}) {
  const isStub = IS_TEST || !nativeIAP || !nativeAds;
  const [entitlements, setEntitlements] = useState<Set<IapSku>>(new Set());

  const grant = useCallback((sku: IapSku) => {
    setEntitlements(prev => {
      const next = new Set(prev);
      next.add(sku);
      if (sku === IAP_SKUS.MARBLES_PRO) {
        PRO_INCLUDES.forEach(s => next.add(s));
      }
      return next;
    });
  }, []);

  // ─── IAP init / listeners ───────────────────────────────────────────
  useEffect(() => {
    if (isStub || !enabled || !nativeIAP) return;
    let purchaseSub: { remove: () => void } | null = null;
    let errorSub: { remove: () => void } | null = null;
    (async () => {
      try {
        await nativeIAP.initConnection();
        purchaseSub = nativeIAP.purchaseUpdatedListener(async (purchase) => {
          if (Object.values(IAP_SKUS).includes(purchase.productId as IapSku)) {
            grant(purchase.productId as IapSku);
          }
          await nativeIAP!.finishTransaction({ purchase });
        });
        errorSub = nativeIAP.purchaseErrorListener((err) => {
          if (__DEV__) console.warn('[IAP] purchase error', err);
        });
        // Restore any previous purchases on launch
        const owned = await nativeIAP.getAvailablePurchases();
        owned.forEach(p => {
          if (Object.values(IAP_SKUS).includes(p.productId as IapSku)) {
            grant(p.productId as IapSku);
          }
        });
      } catch (err) {
        if (__DEV__) console.warn('[IAP] init failed', err);
      }
    })();
    return () => {
      purchaseSub?.remove();
      errorSub?.remove();
      nativeIAP?.endConnection();
    };
  }, [isStub, enabled, grant]);

  // ─── Ad units ───────────────────────────────────────────────────────
  // Test IDs are Google's official always-fill ad units. Real IDs come
  // from EAS secrets; if missing, fall back to test IDs (dev/preview).
  const interstitialId =
    process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID ||
    nativeAds?.TestIds.INTERSTITIAL ||
    '';
  const rewardedId =
    process.env.EXPO_PUBLIC_ADMOB_REWARDED_ID ||
    nativeAds?.TestIds.REWARDED ||
    '';

  const purchase = useCallback(async (sku: IapSku): Promise<boolean> => {
    if (isStub) {
      grant(sku);
      return true;
    }
    if (!enabled || !nativeIAP) return false;
    try {
      await nativeIAP.requestPurchase({ skus: [sku] });
      return true; // actual grant happens in purchaseUpdatedListener
    } catch (err) {
      if (__DEV__) console.warn('[IAP] requestPurchase failed', err);
      return false;
    }
  }, [isStub, enabled, grant]);

  const restore = useCallback(async () => {
    if (isStub || !enabled || !nativeIAP) return;
    try {
      const owned = await nativeIAP.getAvailablePurchases();
      owned.forEach(p => {
        if (Object.values(IAP_SKUS).includes(p.productId as IapSku)) {
          grant(p.productId as IapSku);
        }
      });
    } catch (err) {
      if (__DEV__) console.warn('[IAP] restore failed', err);
    }
  }, [isStub, enabled, grant]);

  const adsRemoved = useMemo(() => (
    entitlements.has(IAP_SKUS.MARBLES_PRO) ||
    entitlements.has(IAP_SKUS.MARBLES_SUPPORTER)
  ), [entitlements]);

  const showAd = useCallback(async (slot: AdSlot): Promise<boolean> => {
    if (isStub) return true; // Pretend ad completed
    if (adsRemoved && slot === 'interstitial') return true;
    if (!enabled || !nativeAds) return false;

    const adUnitId = slot === 'interstitial' ? interstitialId : rewardedId;
    if (!adUnitId) return false;

    return new Promise<boolean>((resolve) => {
      try {
        const adInst = slot === 'interstitial'
          ? nativeAds!.InterstitialAd.createForAdRequest(adUnitId)
          : nativeAds!.RewardedAd.createForAdRequest(adUnitId);

        let earnedReward = slot === 'interstitial';
        const ev = nativeAds!.AdEventType;
        const rev = nativeAds!.RewardedAdEventType;

        const cleanupFns: Array<() => void> = [];
        cleanupFns.push(adInst.addAdEventListener(ev.LOADED, () => adInst.show().catch(() => resolve(false))));
        cleanupFns.push(adInst.addAdEventListener(ev.CLOSED, () => {
          cleanupFns.forEach(fn => fn());
          resolve(earnedReward);
        }));
        cleanupFns.push(adInst.addAdEventListener(ev.ERROR, () => {
          cleanupFns.forEach(fn => fn());
          resolve(false);
        }));
        if (slot === 'rewarded') {
          cleanupFns.push(adInst.addAdEventListener(rev.EARNED_REWARD, () => {
            earnedReward = true;
          }));
        }
        adInst.load();
      } catch (err) {
        if (__DEV__) console.warn('[Ads] showAd failed', err);
        resolve(false);
      }
    });
  }, [isStub, enabled, adsRemoved, interstitialId, rewardedId]);

  const notifyLevelCompleted = useCallback(async (levelNumber: number): Promise<boolean> => {
    if (adsRemoved) return false;
    if (levelNumber > 0 && levelNumber % INTERSTITIAL_LEVEL_INTERVAL === 0) {
      return showAd('interstitial');
    }
    return false;
  }, [adsRemoved, showAd]);

  const skinMakerUnlocked = useMemo(() => (
    entitlements.has(IAP_SKUS.MARBLES_PRO)
  ), [entitlements]);

  const api = useMemo<MonetizationApi>(() => ({
    entitlements,
    adsRemoved,
    enabled,
    isStub,
    purchase,
    restore,
    showAd,
    notifyLevelCompleted,
    skinMakerUnlocked,
    _grantForTest: grant,
  }), [entitlements, adsRemoved, enabled, isStub, purchase, restore, showAd, notifyLevelCompleted, skinMakerUnlocked, grant]);

  return <MonetizationContext.Provider value={api}>{children}</MonetizationContext.Provider>;
}

export function useMonetization(): MonetizationApi {
  const ctx = useContext(MonetizationContext);
  if (!ctx) {
    throw new Error('useMonetization must be used inside a MonetizationProvider');
  }
  return ctx;
}
