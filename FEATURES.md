# Project Marbles — Feature Backlog

## Active sprint (current)
- [ ] Touch-event flood fix (gesture debouncing)
- [ ] HUD: level + best score on prediction modal
- [ ] Audio: drop-tick, bowl-resonance, overflow-chime
- [ ] Publish first EAS Update to `preview` channel

## Queued
- [ ] **Accelerometer-driven gravity** — rotating the phone keeps real-world gravity direction. Use `expo-sensors` `Accelerometer.addListener` → write into `engine.gravity.x/y` on the Matter.js world. Low-pass filter the readings (~5Hz) so it doesn't jitter. Add a settings toggle since some players will prefer the fixed-down behavior.
- [ ] Level 2+ bowl shapes (`irregular` already defined in BowlShape enum, unused)
- [ ] Multiplayer realtime (Supabase wired but bypassed)
- [ ] OTA content packs (cosmetic Zen marble set as first pack)
- [ ] Play Console IAP SKU registration (5 products + 1 sub)
- [ ] AdMob real ad units (replace test app id)

## Bugs / debt
- [ ] GitHub token rotation (leaked plaintext, still active)
- [ ] Verify SKIP_NATIVE patch in Expo Go end-to-end
- [ ] expo-doctor metro.config.js false positive (cosmetic)
