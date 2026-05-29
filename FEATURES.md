# Project Marbles — Feature Backlog

## Done this round
- [x] Touch-event flood fix (60ms ref throttle in handlePress)
- [x] HUD: LEVEL + SCORE pills on prediction modal
- [x] Audio: drop-tick + bowl-resonance + overflow-chime cues
- [x] Top-anchored prediction modal so bowl shows through
- [x] Reverb tick (4 echoes + body resonance) replacing harsh transient
- [x] Marble Tone Lab (standalone HTML waveform tool at ~/Projects/marble-tone-lab/)
- [x] Modal initial Y bumped 120 → 180 (wife: still covering header in #16)
- [x] Double edge-swipe to exit (`BackHandler.exitApp` via SwipeExitDetector)
- [x] First EAS Update published to `preview` channel (group `7789fbc6`); `updates.enabled` now `VARIANT !== 'development'` so #19+ preview APKs check on boot

## Next up
- [ ] **Accelerometer-driven gravity** — rotating the phone keeps real-world gravity direction. `expo-sensors` `Accelerometer.addListener` → `engine.gravity.x/y`. Low-pass filter at ~5Hz to kill jitter. Settings toggle since some prefer fixed-down.

## Queued
- [ ] Level 2+ bowl shapes (`irregular` already in BowlShape enum, unused)
- [ ] Multiplayer realtime (Supabase wired but bypassed)
- [ ] OTA content packs (cosmetic Zen marble set as first pack)
- [ ] Play Console IAP SKU registration (5 products + 1 sub)
- [ ] AdMob real ad units (replace test app id)
- [ ] Volume / mute toggle in settings menu (audio just shipped — needs UI control)

## Bugs / debt
- [ ] GitHub token rotation (leaked plaintext, still active)
- [ ] Verify SKIP_NATIVE patch in Expo Go end-to-end
- [ ] expo-doctor metro.config.js false positive (cosmetic)

## External (Andrew owns)
- [ ] NY DOS LLC filing (management company handling)
- [ ] EIN, business banking, Operating Agreement
