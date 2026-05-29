/**
 * SwipeExitDetector — double-edge-swipe-to-exit gesture state machine.
 *
 * Pure, framework-agnostic logic. The React Native layer translates touch
 * events (PanResponder gestureState) into `handleSwipe({ dx, edge })` calls;
 * this module decides whether the gesture sequence should trigger exit.
 *
 * See SwipeExitDetector.test.ts for the behavioral contract.
 */

/** Time window in which two swipes count as a double-swipe (ms). */
export const EXIT_WINDOW_MS = 800;

/** Minimum inward displacement (in screen pixels) for a swipe to qualify. */
export const MIN_SWIPE_DX = 60;

/**
 * Minimum gap between two consecutive swipes for the second to count as
 * a distinct gesture. Android PanResponder occasionally double-fires
 * `onPanResponderRelease` for a single physical swipe (caught in build #18:
 * one edge swipe was exiting the app immediately). Anything arriving inside
 * this window is dropped as a duplicate.
 */
export const MIN_BETWEEN_MS = 150;

export type EdgeSide = 'left' | 'right';

export interface SwipeEvent {
  /** Absolute inward displacement of the gesture. Always positive. */
  dx: number;
  /** Which edge the swipe started from. */
  edge: EdgeSide;
}

export interface SwipeExitDetectorOptions {
  /** Called exactly once when the double-swipe-exit condition is met. */
  onExit: () => void;
  /** Injected clock for deterministic tests. Defaults to Date.now. */
  now?: () => number;
}

export interface SwipeExitDetector {
  /**
   * Feed a finished swipe into the detector. Returns true iff this swipe
   * triggered the exit (i.e. it was the second valid swipe inside the window).
   */
  handleSwipe: (e: SwipeEvent) => boolean;
  /** Has the detector seen one valid swipe and is awaiting the second? */
  isArmed: () => boolean;
  /** Clear any armed state (e.g. when the app is backgrounded). */
  reset: () => void;
}

export function createSwipeExitDetector(opts: SwipeExitDetectorOptions): SwipeExitDetector {
  const now = opts.now ?? (() => Date.now());
  let armedAt: number | null = null;

  return {
    handleSwipe({ dx }: SwipeEvent): boolean {
      // Reject short jitters.
      if (dx < MIN_SWIPE_DX) {
        return false;
      }
      const t = now();
      if (armedAt !== null) {
        const gap = t - armedAt;
        if (gap < MIN_BETWEEN_MS) {
          // Duplicate fire from the same physical gesture — ignore entirely
          // (don't even refresh armedAt). Keeps the original arm intact so
          // the user's intentional second swipe still triggers exit.
          return false;
        }
        if (gap <= EXIT_WINDOW_MS) {
          // Second valid swipe inside the window — exit.
          armedAt = null;
          opts.onExit();
          return true;
        }
      }
      // Either no prior swipe, or the prior swipe expired. Arm fresh.
      armedAt = t;
      return false;
    },
    isArmed(): boolean {
      return armedAt !== null;
    },
    reset(): void {
      armedAt = null;
    },
  };
}
