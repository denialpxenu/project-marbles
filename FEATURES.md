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

## Next up
- [ ] Publish first EAS Update to `preview` channel (after build #15 verifies clean) — `npx eas-cli update --branch preview`. Then flip `updates.enabled` to true for preview too.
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
