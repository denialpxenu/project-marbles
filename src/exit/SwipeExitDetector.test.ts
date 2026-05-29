/**
 * SwipeExitDetector — pure logic for "double edge-swipe to exit" gesture.
 *
 * UX requirement: user wants the ability to exit the app via two consecutive
 * inward swipes from either screen edge within a short time window. This
 * prevents accidental exit (a single fat-fingered edge swipe) while keeping
 * the gesture discoverable.
 *
 * Design contract (tested below):
 *  1. A single qualifying swipe arms the detector but does NOT trigger exit.
 *  2. A second qualifying swipe within EXIT_WINDOW_MS triggers exit.
 *  3. A second swipe AFTER EXIT_WINDOW_MS resets the armed state, not exit.
 *  4. Both swipes must travel inward by ≥ MIN_SWIPE_DX pixels — short jitter
 *     gestures are rejected so the bowl-tap surface isn't accidentally
 *     trapped.
 *  5. Two swipes that arrive within MIN_BETWEEN_MS are treated as a single
 *     event (PanResponder on Android sometimes double-fires onRelease for
 *     one physical gesture — caught build #18 in the wild).
 */
import {
  createSwipeExitDetector,
  EXIT_WINDOW_MS,
  MIN_SWIPE_DX,
  MIN_BETWEEN_MS,
} from './SwipeExitDetector';

describe('SwipeExitDetector', () => {
  it('arms on first valid swipe but does not exit', () => {
    const onExit = jest.fn();
    const det = createSwipeExitDetector({ onExit, now: () => 1000 });
    const triggered = det.handleSwipe({ dx: MIN_SWIPE_DX + 5, edge: 'left' });
    expect(triggered).toBe(false);
    expect(onExit).not.toHaveBeenCalled();
    expect(det.isArmed()).toBe(true);
  });

  it('exits when a second valid swipe arrives within the window', () => {
    const onExit = jest.fn();
    let t = 1000;
    const det = createSwipeExitDetector({ onExit, now: () => t });
    det.handleSwipe({ dx: MIN_SWIPE_DX + 5, edge: 'left' });
    t += EXIT_WINDOW_MS - 100;
    const triggered = det.handleSwipe({ dx: MIN_SWIPE_DX + 5, edge: 'right' });
    expect(triggered).toBe(true);
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('resets when the second swipe arrives after the window', () => {
    const onExit = jest.fn();
    let t = 1000;
    const det = createSwipeExitDetector({ onExit, now: () => t });
    det.handleSwipe({ dx: MIN_SWIPE_DX + 5, edge: 'left' });
    t += EXIT_WINDOW_MS + 50;
    const triggered = det.handleSwipe({ dx: MIN_SWIPE_DX + 5, edge: 'left' });
    expect(triggered).toBe(false);
    expect(onExit).not.toHaveBeenCalled();
    // Window expired → second swipe became the new "first" swipe, so still armed.
    expect(det.isArmed()).toBe(true);
  });

  it('rejects short swipes that do not meet the displacement threshold', () => {
    const onExit = jest.fn();
    const det = createSwipeExitDetector({ onExit, now: () => 1000 });
    const triggered = det.handleSwipe({ dx: MIN_SWIPE_DX - 1, edge: 'left' });
    expect(triggered).toBe(false);
    expect(onExit).not.toHaveBeenCalled();
    expect(det.isArmed()).toBe(false);
  });

  it('reset() clears the armed state', () => {
    const onExit = jest.fn();
    const det = createSwipeExitDetector({ onExit, now: () => 1000 });
    det.handleSwipe({ dx: MIN_SWIPE_DX + 5, edge: 'left' });
    expect(det.isArmed()).toBe(true);
    det.reset();
    expect(det.isArmed()).toBe(false);
  });

  it('ignores a duplicate swipe arriving within MIN_BETWEEN_MS (PanResponder double-fire)', () => {
    // Build #18 wild bug: Android PanResponder fired onRelease twice for a
    // single physical swipe, exiting the app on the first gesture.
    const onExit = jest.fn();
    let t = 1000;
    const det = createSwipeExitDetector({ onExit, now: () => t });
    det.handleSwipe({ dx: MIN_SWIPE_DX + 5, edge: 'left' });
    // Same physical swipe re-fires almost instantly.
    t += MIN_BETWEEN_MS - 10;
    const triggered = det.handleSwipe({ dx: MIN_SWIPE_DX + 5, edge: 'left' });
    expect(triggered).toBe(false);
    expect(onExit).not.toHaveBeenCalled();
    // Still armed waiting for a real second swipe.
    expect(det.isArmed()).toBe(true);
  });

  it('accepts a real second swipe arriving AFTER MIN_BETWEEN_MS', () => {
    const onExit = jest.fn();
    let t = 1000;
    const det = createSwipeExitDetector({ onExit, now: () => t });
    det.handleSwipe({ dx: MIN_SWIPE_DX + 5, edge: 'left' });
    t += MIN_BETWEEN_MS + 50;
    const triggered = det.handleSwipe({ dx: MIN_SWIPE_DX + 5, edge: 'left' });
    expect(triggered).toBe(true);
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
