import React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { render, fireEvent, act } from '@testing-library/react-native';
import { MonetizationProvider, useMonetization, IAP_SKUS } from './MonetizationProvider';

// Test harness exposing the API as DOM-touchable controls
function Harness() {
  const m = useMonetization();
  return (
    <>
      <Text testID="ads-removed">{String(m.adsRemoved)}</Text>
      <Text testID="entitlement-count">{m.entitlements.size}</Text>
      <Text testID="enabled">{String(m.enabled)}</Text>
      <TouchableOpacity testID="buy-cosmic" onPress={() => m.purchase(IAP_SKUS.SKINPACK_COSMIC)}>
        <Text>buy cosmic</Text>
      </TouchableOpacity>
      <TouchableOpacity testID="buy-bundle" onPress={() => m.purchase(IAP_SKUS.BUNDLE_ALL)}>
        <Text>buy bundle</Text>
      </TouchableOpacity>
    </>
  );
}

describe('MonetizationProvider', () => {
  it('starts with no entitlements and ads enabled', () => {
    const screen = render(
      <MonetizationProvider>
        <Harness />
      </MonetizationProvider>
    );
    expect(screen.getByTestId('entitlement-count').props.children).toBe(0);
    expect(screen.getByTestId('ads-removed').props.children).toBe('false');
  });

  it('grants a SKU after a (dev-mode) purchase', async () => {
    const screen = render(
      <MonetizationProvider>
        <Harness />
      </MonetizationProvider>
    );
    await act(async () => {
      fireEvent.press(screen.getByTestId('buy-cosmic'));
    });
    expect(Number(screen.getByTestId('entitlement-count').props.children)).toBeGreaterThan(0);
  });

  it('bundle SKU implicitly unlocks everything in the bundle', async () => {
    const screen = render(
      <MonetizationProvider>
        <Harness />
      </MonetizationProvider>
    );
    await act(async () => {
      fireEvent.press(screen.getByTestId('buy-bundle'));
    });
    // bundle + all 6 included SKUs = 7 entitlements
    expect(Number(screen.getByTestId('entitlement-count').props.children)).toBeGreaterThanOrEqual(7);
    expect(screen.getByTestId('ads-removed').props.children).toBe('true');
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
});
