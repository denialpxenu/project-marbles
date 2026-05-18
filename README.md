# Project Marbles: Zen Physics

> **For Hermes:** Use `subagent-driven-development` to implement this plan task-by-task.

**Goal:** Create a high-fidelity multiplayer physics game where users drop marbles into a shared glass bowl on a granite kitchen counter.

**Architecture:** 
- **Physics:** `Matter.js` for marble/bowl collisions.
- **Rendering:** `React Native Reanimated` for high-performance visual sync.
- **Multiplayer:** `Supabase Realtime` for cross-device state syncing.
- **Visuals:** High-resolution textures for the kitchen counter and glassmorphism for the bowl.

## Development Methodology: Strict TDD
**The Iron Law:** No production code without a failing test first.
All future features must follow the Red-Green-Refactor cycle:
1. **RED:** Write a test for the desired behavior and verify it fails.
2. **GREEN:** Write the minimal code required to make the test pass.
3. **REFACTOR:** Clean up the code while keeping the tests green.

---

### Task 1: Project Initialization & Scaffolding [COMPLETED]
### Task 2: Matter.js Physics Engine Setup [COMPLETED]
### Task 3: High-Fidelity Visuals (The Counter & Skins) [COMPLETED]
### Task 4: Level Progression (Shapes & Overflow) [COMPLETED]

### Task 5: Expand UI & Integration Tests [IN PROGRESS]
- Integrated Jest and React Native Testing Library.
- Abstracted and unit-tested core game logic (`calculateBonusPoints`, `isOverflowing`).
- Mandated TDD for all future features.
- [wip] Comprehensive component tests for `OnyxMarbles`.

### Task 6: The Marble Progression (Realistic -> Upgraded)
**Objective:** Add tiers for marbles: Realistic (Glass/Steel), Industrial (Copper/Rubber), and Elemental (Fire/Onyx).
**Workflow:** Apply TDD to the tier logic and physics parameters.

### Task 7: Multiplayer Sync & Tap Analytics
**Objective:** Integrate Supabase for real-time multiplayer drops and "Heatmap" coordinate logging.
**Files:**
- Create: `src/lib/supabase.ts`
- Implementation: Broadcast drop events and `INSERT` tap coordinates to `onyx_tap_analytics`.

### Task 8: Admin Heatmap Overlay
**Objective:** Build a hidden "Admin Mode" that overlays the Tap Heatmap retrieved from Supabase.
**Files:**
- Create: `src/components/AdminHeatmap.tsx`

### Task 9: Build & Deployment [IN PROGRESS]
- GitHub Actions pipeline for Android APK.
- Web export for game hosting.
- **Verification:** Ensure `npm test` blocks deployment on failure.
