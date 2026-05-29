/**
 * Sound manager — thin wrapper around expo-av for game SFX.
 *
 * Why a singleton instead of a hook? Sounds need to fire from physics
 * callbacks and synchronous tap handlers, not just from React render trees.
 * Loading happens lazily on first play (Audio.Sound.createAsync) so the
 * splash screen isn't blocked.
 *
 * Failures are swallowed — audio is enhancement, not gameplay. Test env
 * doesn't have expo-av native, so we no-op there.
 */
import { Audio } from 'expo-av';

type Cue = 'tick' | 'resonance' | 'chime';

const sources: Record<Cue, number> = {
  tick: require('../../assets/audio/drop-tick.wav'),
  resonance: require('../../assets/audio/bowl-resonance.wav'),
  chime: require('../../assets/audio/overflow-chime.wav'),
};

const cache = new Map<Cue, Audio.Sound>();
let enabled = true;
let bootstrapped = false;

async function bootstrap() {
  if (bootstrapped) return;
  bootstrapped = true;
  try {
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
    });
  } catch {
    // No native module (Jest / Web). Soft-fail.
  }
}

async function loadCue(cue: Cue): Promise<Audio.Sound | null> {
  if (cache.has(cue)) return cache.get(cue)!;
  try {
    // Per-cue volume — the new reverb-tick already has natural decay so it
    // can play quieter than the resonance/chime cues without getting lost.
    const volumes: Record<Cue, number> = {
      tick: 0.5,
      resonance: 0.7,
      chime: 0.7,
    };
    const { sound } = await Audio.Sound.createAsync(sources[cue], {
      shouldPlay: false,
      volume: volumes[cue],
    });
    cache.set(cue, sound);
    return sound;
  } catch {
    return null;
  }
}

/**
 * Fire-and-forget cue trigger. Reusable: replays from start each call.
 * Tick is throttled at the call site (handlePress already gates at 60ms).
 */
export function playCue(cue: Cue): void {
  if (!enabled) return;
  void (async () => {
    await bootstrap();
    const sound = await loadCue(cue);
    if (!sound) return;
    try {
      await sound.setPositionAsync(0);
      await sound.playAsync();
    } catch {
      // Ignore — sound was reclaimed or unloaded.
    }
  })();
}

export function setSoundEnabled(value: boolean): void {
  enabled = value;
}

export function isSoundEnabled(): boolean {
  return enabled;
}

/** For tests — clear cached Sound instances. */
export async function _reset(): Promise<void> {
  const sounds = Array.from(cache.values());
  for (const s of sounds) {
    try { await s.unloadAsync(); } catch { /* noop */ }
  }
  cache.clear();
  bootstrapped = false;
  enabled = true;
}
