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
- [x] BackHandler-based double-press exit (Android system back gesture replaces broken PanResponder edge bands)
- [x] Accelerometer-driven gravity — Settings toggle "Tilt Gravity", LPF α=0.15, deadZone=0.05g, opt-in (off by default)

## Next up

## Queued
- [ ] **Inverted-gravity secret level** — unlock at level 5+? Marbles fall UP and player must flip phone upside-down to bowl them. Tilt Gravity becomes the *required* mechanic, not optional. Detection: `world.gravity.y < 0` (already supported by TiltGravity passthrough — just feed inverted accel sample, or apply a level-multiplier in the engine tick).
- [ ] **Multiplayer bowl-flip griefing** — opponent in a multiplayer session can tap a "flip the bowl" power-up. Other player's bowl inverts for N seconds. Hooks into existing Supabase realtime channel; payload = `{ playerId, action: 'flip-bowl', durationMs }`. Sender's tilt input continues to drive their OWN bowl; only the *target's* gravity multiplier flips.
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
