import React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { render, fireEvent, act } from '@testing-library/react-native';
import {
  MonetizationProvider,
  useMonetization,
  IAP_SKUS,
  IAP_CATALOG,
  INTERSTITIAL_LEVEL_INTERVAL,
} from './MonetizationProvider';

// Harness exposing the API as testable controls
function Harness() {
  const m = useMonetization();
  return (
    <>
      <Text testID="ads-removed">{String(m.adsRemoved)}</Text>
      <Text testID="entitlement-count">{m.entitlements.size}</Text>
      <Text testID="enabled">{String(m.enabled)}</Text>
      <Text testID="is-stub">{String(m.isStub)}</Text>
      <Text testID="skinmaker-unlocked">{String(m.skinMakerUnlocked)}</Text>
      <Text testID="zen-owned">{String(m.entitlements.has(IAP_SKUS.SKINS_ZEN_PACK))}</Text>
      <Text testID="cosmic-owned">{String(m.entitlements.has(IAP_SKUS.SKINS_COSMIC_PACK))}</Text>
      <Text testID="bg-owned">{String(m.entitlements.has(IAP_SKUS.BG_PREMIUM_PACK))}</Text>

      <TouchableOpacity testID="buy-zen" onPress={() => m.purchase(IAP_SKUS.SKINS_ZEN_PACK)}>
        <Text>buy zen</Text>
      </TouchableOpacity>
      <TouchableOpacity testID="buy-pro" onPress={() => m.purchase(IAP_SKUS.MARBLES_PRO)}>
        <Text>buy pro</Text>
      </TouchableOpacity>
      <TouchableOpacity testID="buy-supporter" onPress={() => m.purchase(IAP_SKUS.MARBLES_SUPPORTER)}>
        <Text>buy supporter</Text>
      </TouchableOpacity>
    </>
  );
}

const renderProvider = () =>
  render(
    <MonetizationProvider>
      <Harness />
    </MonetizationProvider>
  );

describe('MonetizationProvider', () => {
  it('starts with no entitlements and ads enabled', () => {
    const screen = renderProvider();
    expect(screen.getByTestId('entitlement-count').props.children).toBe(0);
    expect(screen.getByTestId('ads-removed').props.children).toBe('false');
    expect(screen.getByTestId('skinmaker-unlocked').props.children).toBe('false');
  });

  it('detects stub mode in Jest', () => {
    const screen = renderProvider();
    expect(screen.getByTestId('is-stub').props.children).toBe('true');
  });

  it('grants a SKU after a (dev-mode) purchase', async () => {
    const screen = renderProvider();
    await act(async () => {
      fireEvent.press(screen.getByTestId('buy-zen'));
    });
    expect(screen.getByTestId('zen-owned').props.children).toBe('true');
  });

  it('MARBLES_PRO implicitly unlocks all skin/bg packs + ad-free + skin maker', async () => {
    const screen = renderProvider();
    await act(async () => {
      fireEvent.press(screen.getByTestId('buy-pro'));
    });
    expect(screen.getByTestId('zen-owned').props.children).toBe('true');
    expect(screen.getByTestId('cosmic-owned').props.children).toBe('true');
    expect(screen.getByTestId('bg-owned').props.children).toBe('true');
    expect(screen.getByTestId('ads-removed').props.children).toBe('true');
    expect(screen.getByTestId('skinmaker-unlocked').props.children).toBe('true');
  });

  it('MARBLES_SUPPORTER removes ads but does not unlock skin maker', async () => {
    const screen = renderProvider();
    await act(async () => {
      fireEvent.press(screen.getByTestId('buy-supporter'));
    });
    expect(screen.getByTestId('ads-removed').props.children).toBe('true');
    expect(screen.getByTestId('skinmaker-unlocked').props.children).toBe('false');
  });

  it('throws when useMonetization is used outside the provider', () => {
    const original = console.error;
    console.error = () => {};
    try {
      expect(() => render(<Harness />)).toThrow(/MonetizationProvider/);
    } finally {
      console.error = original;
    }
  });

  it('IAP_CATALOG has an entry for every SKU', () => {
    Object.values(IAP_SKUS).forEach(sku => {
      expect(IAP_CATALOG[sku]).toBeDefined();
      expect(IAP_CATALOG[sku].price).toMatch(/^\$\d+\.\d{2}/);
      expect(IAP_CATALOG[sku].title.length).toBeGreaterThan(0);
    });
  });

  it('exposes INTERSTITIAL_LEVEL_INTERVAL = 5 (approved ad cadence)', () => {
    expect(INTERSTITIAL_LEVEL_INTERVAL).toBe(5);
  });

  describe('notifyLevelCompleted (ad cadence)', () => {
    function AdHarness() {
      const m = useMonetization();
      const [lastResult, setLastResult] = React.useState<string>('-');
      return (
        <>
          <Text testID="last-ad-result">{lastResult}</Text>
          <TouchableOpacity testID="finish-level-4" onPress={async () => {
            setLastResult(String(await m.notifyLevelCompleted(4)));
          }}>
            <Text>finish 4</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="finish-level-5" onPress={async () => {
            setLastResult(String(await m.notifyLevelCompleted(5)));
          }}>
            <Text>finish 5</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="finish-level-10" onPress={async () => {
            setLastResult(String(await m.notifyLevelCompleted(10)));
          }}>
            <Text>finish 10</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="buy-pro-2" onPress={() => m.purchase(IAP_SKUS.MARBLES_PRO)}>
            <Text>pro</Text>
          </TouchableOpacity>
        </>
      );
    }

    it('does not trigger ad on non-multiple-of-5 levels', async () => {
      const screen = render(<MonetizationProvider><AdHarness /></MonetizationProvider>);
      await act(async () => {
        fireEvent.press(screen.getByTestId('finish-level-4'));
      });
      expect(screen.getByTestId('last-ad-result').props.children).toBe('false');
    });

    it('triggers ad every 5 levels (stub returns true = "ad shown")', async () => {
      const screen = render(<MonetizationProvider><AdHarness /></MonetizationProvider>);
      await act(async () => {
        fireEvent.press(screen.getByTestId('finish-level-5'));
      });
      expect(screen.getByTestId('last-ad-result').props.children).toBe('true');
      await act(async () => {
        fireEvent.press(screen.getByTestId('finish-level-10'));
      });
      expect(screen.getByTestId('last-ad-result').props.children).toBe('true');
    });

    it('suppresses ads entirely when ads are removed', async () => {
      const screen = render(<MonetizationProvider><AdHarness /></MonetizationProvider>);
      await act(async () => {
        fireEvent.press(screen.getByTestId('buy-pro-2'));
      });
      await act(async () => {
        fireEvent.press(screen.getByTestId('finish-level-5'));
      });
      expect(screen.getByTestId('last-ad-result').props.children).toBe('false');
    });
  });
});
