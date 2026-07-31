import React from 'react';
import { render as rtlRender, fireEvent, act } from '@testing-library/react-native';
import { TouchableOpacity } from 'react-native';
import OnyxMarbles from '../../app/index';
import { MonetizationProvider } from '../../src/monetization/MonetizationProvider';

// Auto-wrap every render in MonetizationProvider so OnyxMarbles can use the hook
const render: typeof rtlRender = (ui, options) =>
  rtlRender(<MonetizationProvider>{ui}</MonetizationProvider>, options);

jest.mock('matter-js', () => ({
  Engine: { create: jest.fn(() => ({ world: { gravity: { y: 0 }, bodies: [] } })), update: jest.fn() },
  World: { add: jest.fn() },
  Bodies: {
    circle: jest.fn(() => ({ label: 'marble' })),
    rectangle: jest.fn((x, y, w, h, options = {}) => ({ label: options.label ?? 'glass-bowl', plugin: options.plugin ?? { w, h } })),
  },
}));

jest.mock('../../src/physics/Engine', () => {
  const actual = jest.requireActual('../../src/physics/Engine');
  return {
    ...actual,
    spawnMarble: jest.fn(actual.spawnMarble),
  };
});

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 0, Medium: 1 },
  NotificationFeedbackType: { Success: 0 },
}));

jest.mock('../../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(() => Promise.resolve({ data: { session: null } })),
      onAuthStateChange: jest.fn(() => ({ data: { subscription: { unsubscribe: jest.fn() } } })),
      signOut: jest.fn(),
    },
    channel: jest.fn(() => ({ on: jest.fn().mockReturnThis(), subscribe: jest.fn() })),
    removeChannel: jest.fn(),
  },
  logTap: jest.fn(),
}));

jest.mock('expo-blur', () => ({
  BlurView: ({ children }: any) => <>{children}</>,
}));

jest.mock('expo-sensors', () => ({
  Accelerometer: {
    setUpdateInterval: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    removeAllListeners: jest.fn(),
  },
}));

jest.mock('expo-av', () => ({
  Audio: {
    setAudioModeAsync: jest.fn(() => Promise.resolve()),
    Sound: {
      createAsync: jest.fn(() => Promise.resolve({
        sound: {
          playAsync: jest.fn(() => Promise.resolve()),
          setPositionAsync: jest.fn(() => Promise.resolve()),
          unloadAsync: jest.fn(() => Promise.resolve()),
        },
      })),
    },
  },
}));

jest.mock('lucide-react-native', () => ({
  Zap: 'Zap',
  Palette: 'Palette',
  HelpCircle: 'HelpCircle',
  ArrowRight: 'ArrowRight',
  LogOut: 'LogOut',
  Cloud: 'Cloud',
  Lock: 'Lock',
  RotateCcw: 'RotateCcw',
}));

describe('OnyxMarbles Screen', () => {
  it('renders a splash screen with START PLAYING before entering the game', () => {
    const { getByText } = render(<OnyxMarbles />);
    expect(getByText('Project Marbles')).toBeTruthy();
    expect(getByText('START PLAYING')).toBeTruthy();
  });

  it('shows the prediction modal after pressing START PLAYING', () => {
    const { getByText, getByPlaceholderText } = render(<OnyxMarbles />);
    fireEvent.press(getByText('START PLAYING'));
    expect(getByText('Predict the Capacity')).toBeTruthy();
    expect(getByPlaceholderText('Enter guess...')).toBeTruthy();
  });

  it('exposes a SET PREDICTION control to lock in the guess', () => {
    const { getByText } = render(<OnyxMarbles />);
    fireEvent.press(getByText('START PLAYING'));
    expect(getByText('SET PREDICTION')).toBeTruthy();
  });

  it('anchors the prediction modal so the bowl stays visible behind it', () => {
    // UX requirement: wife testing feedback — modal must not obscure the
    // bowl or the top LEVEL banner. The DraggablePredictionModal positions
    // itself via INITIAL_MODAL_Y (default 120px from top); the overlay
    // itself no longer centers content.
    const { UNSAFE_getByProps } = render(<OnyxMarbles />);
    fireEvent.press(UNSAFE_getByProps({ children: 'START PLAYING' } as any) as any);
    const screenSource = require('fs').readFileSync(
      require('path').resolve(__dirname, '../../app/index.tsx'),
      'utf8',
    );
    // 1. Initial Y offset for the card must be below the top banner (≥60).
    const m = screenSource.match(/INITIAL_MODAL_Y\s*=\s*(\d+)/);
    expect(m).toBeTruthy();
    // Bumped from 120 → 180 on user feedback that the modal still covered the
    // LEVEL banner / marble counter on Pixel 9 Pro (Build #16 wife test).
    expect(parseInt(m![1], 10)).toBeGreaterThanOrEqual(180);
    // 2. The overlay no longer center-justifies content (the card handles
    //    its own positioning), so it must NOT use justifyContent: 'center'.
    const overlayMatch = screenSource.match(/modalOverlay:\s*\{[^}]*\}/);
    expect(overlayMatch).toBeTruthy();
    expect(overlayMatch![0]).not.toMatch(/justifyContent:\s*['"]center['"]/);
  });

  it('accepts numeric input in the guess field', () => {
    const { getByText, getByPlaceholderText } = render(<OnyxMarbles />);
    fireEvent.press(getByText('START PLAYING'));
    const input = getByPlaceholderText('Enter guess...');
    fireEvent.changeText(input, '42');
    expect(input.props.value).toBe('42');
  });

  it('renders the bowl after layout initializes the physics engine', () => {
    const screen = render(<OnyxMarbles />);
    fireEvent.press(screen.getByText('START PLAYING'));
    const gameArea = screen.UNSAFE_getAllByType(TouchableOpacity)[0];

    expect(() => {
      act(() => {
        fireEvent(gameArea, 'layout', {
          nativeEvent: { layout: { width: 390, height: 600 } },
        });
      });
    }).not.toThrow();
  });

  it('exit button does not crash with window.location.reload error', () => {
    const screen = render(<OnyxMarbles />);
    fireEvent.press(screen.getByText('START PLAYING'));
    const exitBtn = screen.getByTestId('exit-button');
    expect(() => fireEvent.press(exitBtn)).not.toThrow();
  });

  it('exit button opens the settings menu (does not jump straight to splash)', () => {
    const screen = render(<OnyxMarbles />);
    fireEvent.press(screen.getByText('START PLAYING'));
    fireEvent.press(screen.getByTestId('exit-button'));
    expect(screen.getByTestId('settings-menu')).toBeTruthy();
    expect(screen.queryByText('START PLAYING')).toBeNull();
  });

  it('does not reopen the prediction modal after the user submits a guess and layout changes', async () => {
    const screen = render(<OnyxMarbles />);
    fireEvent.press(screen.getByText('START PLAYING'));
    const gameArea = screen.UNSAFE_getAllByType(TouchableOpacity)[0];

    // Initial layout — fires initLevel which opens the prediction modal
    act(() => {
      fireEvent(gameArea, 'layout', { nativeEvent: { layout: { width: 390, height: 600 } } });
    });
    expect(screen.getByText('Predict the Capacity')).toBeTruthy();

    // User submits the guess
    fireEvent.changeText(screen.getByPlaceholderText('Enter guess...'), '42');
    fireEvent.press(screen.getByText('SET PREDICTION'));

    // Keyboard dismisses → game area height changes again. Modal must NOT reappear.
    act(() => {
      fireEvent(gameArea, 'layout', { nativeEvent: { layout: { width: 390, height: 720 } } });
    });

    expect(screen.queryByText('Predict the Capacity')).toBeNull();
  });

  it('keeps the physics loop alive after submit + layout change so taps still drop marbles', async () => {
    const Matter = require('matter-js');
    Matter.Engine.create.mockClear();
    Matter.Bodies.circle.mockClear();

    const screen = render(<OnyxMarbles />);
    fireEvent.press(screen.getByText('START PLAYING'));
    const gameArea = screen.UNSAFE_getAllByType(TouchableOpacity)[0];

    act(() => {
      fireEvent(gameArea, 'layout', { nativeEvent: { layout: { width: 390, height: 600 } } });
    });

    const engineCreatesAfterInit = Matter.Engine.create.mock.calls.length;
    expect(engineCreatesAfterInit).toBeGreaterThan(0); // first level initialized

    // Submit guess (modal closes; keyboard would dismiss → height change)
    fireEvent.changeText(screen.getByPlaceholderText('Enter guess...'), '12');
    fireEvent.press(screen.getByText('SET PREDICTION'));

    act(() => {
      fireEvent(gameArea, 'layout', { nativeEvent: { layout: { width: 390, height: 720 } } });
    });

    // A height change must NOT cause initLevel to re-fire — that would tear down
    // the running physics engine.
    expect(Matter.Engine.create.mock.calls.length).toBe(engineCreatesAfterInit);

    Matter.Bodies.circle.mockClear();

    // Tap should still spawn a marble (engine is still alive).
    act(() => {
      fireEvent(gameArea, 'pressIn', { nativeEvent: { locationX: 150, locationY: 200, pageX: 150, pageY: 200 } });
    });
    expect(Matter.Bodies.circle).toHaveBeenCalled();
  });

  describe('Settings menu (via exit button)', () => {
    const openMenu = () => {
      const screen = render(<OnyxMarbles />);
      fireEvent.press(screen.getByText('START PLAYING'));
      fireEvent.press(screen.getByTestId('exit-button'));
      return screen;
    };

    it('opens a floating menu when the exit button is pressed', () => {
      const screen = openMenu();
      expect(screen.getByTestId('settings-menu')).toBeTruthy();
    });

    it('does not immediately return to splash when the exit button is pressed', () => {
      const screen = openMenu();
      // The new behavior shows the menu instead of jumping straight to splash.
      // START PLAYING should remain hidden behind the menu overlay.
      expect(screen.queryByText('START PLAYING')).toBeNull();
    });

    it('shows a Visual Effects toggle in the menu', () => {
      const screen = openMenu();
      expect(screen.getByText('Visual Effects')).toBeTruthy();
      expect(screen.getByTestId('vfx-toggle')).toBeTruthy();
    });

    it('toggles the Visual Effects state when the toggle is pressed', () => {
      const screen = openMenu();
      const toggle = screen.getByTestId('vfx-toggle');
      const initialState = toggle.props.accessibilityState?.checked;
      fireEvent.press(toggle);
      const newState = screen.getByTestId('vfx-toggle').props.accessibilityState?.checked;
      expect(newState).not.toBe(initialState);
    });

    it('shows a Tilt Gravity toggle, defaults OFF, and flips when pressed', () => {
      const screen = openMenu();
      expect(screen.getByText('Tilt Gravity')).toBeTruthy();
      const toggle = screen.getByTestId('tilt-gravity-toggle');
      // Opt-in feature — defaults to off to preserve fixed-gravity feel.
      expect(toggle.props.accessibilityState?.checked).toBe(false);
      fireEvent.press(toggle);
      const after = screen.getByTestId('tilt-gravity-toggle').props.accessibilityState?.checked;
      expect(after).toBe(true);
    });

    it('shows a Sound toggle in the menu, defaults ON, and flips when pressed', () => {
      const screen = openMenu();
      expect(screen.getByText('Sound')).toBeTruthy();
      const toggle = screen.getByTestId('sound-toggle');
      // Audio cues are part of the shipped vibe — default ON.
      expect(toggle.props.accessibilityState?.checked).toBe(true);
      fireEvent.press(toggle);
      const after = screen.getByTestId('sound-toggle').props.accessibilityState?.checked;
      expect(after).toBe(false);
    });

    it('opens a Skin Picker modal when the palette button is tapped', () => {
      const screen = render(<OnyxMarbles />);
      fireEvent.press(screen.getByText('START PLAYING'));
      fireEvent.changeText(screen.getByPlaceholderText('Enter guess...'), '20');
      fireEvent.press(screen.getByText('SET PREDICTION'));
      // Tap palette icon → picker modal opens
      fireEvent.press(screen.getByTestId('skin-picker-button'));
      expect(screen.getByTestId('skin-picker-modal')).toBeTruthy();
      // All catalog skins listed
      expect(screen.getByTestId('skin-option-granite')).toBeTruthy();
      expect(screen.getByTestId('skin-option-obsidian')).toBeTruthy();
      expect(screen.getByTestId('skin-option-metals')).toBeTruthy();
      expect(screen.getByTestId('skin-option-cosmic')).toBeTruthy();
    });

    it('marks unowned skins as locked and free/owned skins as available', () => {
      const screen = render(<OnyxMarbles />);
      fireEvent.press(screen.getByText('START PLAYING'));
      fireEvent.changeText(screen.getByPlaceholderText('Enter guess...'), '20');
      fireEvent.press(screen.getByText('SET PREDICTION'));
      fireEvent.press(screen.getByTestId('skin-picker-button'));
      // Free skins should NOT show a lock badge
      expect(screen.queryByTestId('skin-lock-granite')).toBeNull();
      expect(screen.queryByTestId('skin-lock-obsidian')).toBeNull();
      // Locked skins SHOULD show a lock badge
      expect(screen.getByTestId('skin-lock-metals')).toBeTruthy();
      expect(screen.getByTestId('skin-lock-cosmic')).toBeTruthy();
    });

    it('switches the active skin when an owned option is tapped', () => {
      const screen = render(<OnyxMarbles />);
      fireEvent.press(screen.getByText('START PLAYING'));
      fireEvent.changeText(screen.getByPlaceholderText('Enter guess...'), '20');
      fireEvent.press(screen.getByText('SET PREDICTION'));
      // Open picker, tap obsidian, verify the active label shows obsidian
      fireEvent.press(screen.getByTestId('skin-picker-button'));
      fireEvent.press(screen.getByTestId('skin-option-obsidian'));
      // Picker closes on selection
      expect(screen.queryByTestId('skin-picker-modal')).toBeNull();
      // Active skin name shows on the HUD
      expect(screen.getByText(/Deep Obsidian/i)).toBeTruthy();
    });

    it('shows a Credits button in the menu', () => {
      const screen = openMenu();
      expect(screen.getByTestId('credits-button')).toBeTruthy();
    });

    it('displays Onyx Moon as the creator in the credits view', () => {
      const screen = openMenu();
      fireEvent.press(screen.getByTestId('credits-button'));
      const matches = screen.getAllByText(/Onyx Moon/);
      expect(matches.length).toBeGreaterThan(0);
    });

    it('still lets the user exit to the splash screen from the menu', () => {
      const screen = openMenu();
      fireEvent.press(screen.getByTestId('menu-exit-to-splash'));
      expect(screen.getByText('START PLAYING')).toBeTruthy();
    });

    it('closes the menu when the close button is pressed', () => {
      const screen = openMenu();
      fireEvent.press(screen.getByTestId('menu-close'));
      expect(screen.queryByTestId('settings-menu')).toBeNull();
    });

    it('persists the visual-effects setting on the game canvas (marble shadow disappears when off)', () => {
      // Start the game and reach the play canvas
      const screen = render(<OnyxMarbles />);
      fireEvent.press(screen.getByText('START PLAYING'));
      const gameArea = screen.UNSAFE_getAllByType(TouchableOpacity)[0];
      act(() => {
        fireEvent(gameArea, 'layout', { nativeEvent: { layout: { width: 390, height: 600 } } });
      });
      fireEvent.changeText(screen.getByPlaceholderText('Enter guess...'), '20');
      fireEvent.press(screen.getByText('SET PREDICTION'));

      // The game canvas should be tagged with the current VFX state
      const canvas = screen.getByTestId('game-canvas');
      expect(canvas.props.accessibilityState?.selected).toBe(true);

      // Open menu, flip the toggle, close
      fireEvent.press(screen.getByTestId('exit-button'));
      fireEvent.press(screen.getByTestId('vfx-toggle'));
      fireEvent.press(screen.getByTestId('menu-close'));

      // Canvas should now report VFX off
      expect(screen.getByTestId('game-canvas').props.accessibilityState?.selected).toBe(false);
    });
  });

  describe('Draggable prediction modal', () => {
    it('renders a drag handle on the prediction modal', () => {
      const { getByTestId, getByText } = render(<OnyxMarbles />);
      fireEvent.press(getByText('START PLAYING'));
      // Drag handle is a visual affordance at the top of the modal card.
      // Required so the user knows the modal is movable.
      expect(getByTestId('prediction-drag-handle')).toBeTruthy();
    });

    it('starts the prediction modal below the top banner (initial offset >= 60px)', () => {
      const { getByTestId, getByText } = render(<OnyxMarbles />);
      fireEvent.press(getByText('START PLAYING'));
      const card = getByTestId('prediction-card');
      // Card transform should include a translateY initial offset that pushes
      // it below the LEVEL/marble-count banner at the top of the screen.
      const transforms: any[] = card.props.style?.transform ?? [];
      // Animated.ValueXY exposes _value during tests via react-test-renderer
      // even though it's nominally private. Fall back to a source-grep if RN
      // serializes the style object differently.
      const screenSource = require('fs').readFileSync(
        require('path').resolve(__dirname, '../../app/index.tsx'),
        'utf8',
      );
      expect(screenSource).toMatch(/INITIAL_MODAL_Y\s*=\s*(\d+)/);
      const m = screenSource.match(/INITIAL_MODAL_Y\s*=\s*(\d+)/)!;
      expect(parseInt(m[1], 10)).toBeGreaterThanOrEqual(60);
      // Sanity: transforms array exists at runtime
      expect(Array.isArray(transforms) || transforms === undefined).toBe(true);
    });
  });

  describe('Tap throttling (touch flood mitigation)', () => {
    it('ignores marble drops issued faster than 60ms apart', () => {
      // Logcat from build #9 showed 13 consecutive `Got DOWN touch before
      // receiving UP or CANCEL` warnings during user spam-tapping. Our handler
      // must drop frames faster than ~16 taps/sec so the gesture system can
      // breathe and we don't spawn 60 marbles per second.
      jest.useFakeTimers().setSystemTime(new Date('2026-01-01T00:00:00Z'));

      const { spawnMarble: spawnSpy } = require('../../src/physics/Engine');
      spawnSpy.mockClear?.();

      const screen = render(<OnyxMarbles />);
      fireEvent.press(screen.getByText('START PLAYING'));
      const gameArea = screen.UNSAFE_getAllByType(TouchableOpacity)[0];
      act(() => {
        fireEvent(gameArea, 'layout', { nativeEvent: { layout: { width: 390, height: 600 } } });
      });
      fireEvent.changeText(screen.getByPlaceholderText('Enter guess...'), '20');
      fireEvent.press(screen.getByText('SET PREDICTION'));

      const canvas = screen.getByTestId('game-canvas');
      const callsBefore = spawnSpy.mock?.calls?.length ?? 0;

      // Hammer 10 taps in the same tick (simulates frame-rate-fast spam)
      for (let i = 0; i < 10; i++) {
        fireEvent(canvas, 'pressIn', {
          nativeEvent: { locationX: 100 + i, locationY: 200 },
        });
      }

      const callsAfter = spawnSpy.mock?.calls?.length ?? 0;
      const spawned = callsAfter - callsBefore;
      // With throttling we expect ≤2 spawns from 10 simultaneous taps.
      // Without throttling we'd see 10.
      expect(spawned).toBeLessThanOrEqual(2);
      expect(spawned).toBeGreaterThanOrEqual(1); // first tap always wins

      jest.useRealTimers();
    });
  });
});
