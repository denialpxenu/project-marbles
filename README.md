# Project Marbles: Zen Physics

> **For Hermes:** Use `subagent-driven-development` to implement this plan task-by-task.

**Goal:** Create a high-fidelity multiplayer physics game where users drop marbles into a shared glass bowl on a granite kitchen counter.

**Architecture:** 
- **Physics:** `Matter.js` for marble/bowl collisions.
- **Rendering:** `React Native Reanimated` for high-performance visual sync.
- **Multiplayer:** `Supabase Realtime` for cross-device state syncing.
- **Visuals:** High-resolution textures for the kitchen counter and glassmorphism for the bowl.

---

### Task 1: Project Initialization & Scaffolding [COMPLETED]
- Base Expo project created.
- Core libraries installed (Matter.js, Supabase, Haptics, AV).
- GitHub Repo Initialized: `denialpxenu/project-marbles`.

### Task 2: Matter.js Physics Engine Setup [COMPLETED]
- Gravity world established.
- Semi-circular bowl boundaries defined.

### Task 3: High-Fidelity Visuals (The Counter & Skins)
**Objective:** Implement the granite background and a flexible skin-switching system for monetization.
**Files:**
- Modify: `src/app/index.tsx`
- Implementation: Use `ImageBackground` for the counter. Define a `SKINS` constant with 'Granite' as the default. Create a UI selector to switch skins.

### Task 4: The Marble Progression (Realistic -> Upgraded)
**Objective:** Add tiers for marbles: Realistic (Glass/Steel), Industrial (Copper/Rubber), and Elemental (Fire/Onyx).
**Files:**
- Modify: `src/physics/Engine.ts`
- Implementation: Update `spawnMarble` to accept a `Tier` parameter that modifies restitution and density.

### Task 5: Multiplayer Sync & Tap Analytics
**Objective:** Integrate Supabase for real-time multiplayer drops and "Heatmap" coordinate logging.
**Files:**
- Create: `src/lib/supabase.ts`
- Implementation: Broadcast drop events and `INSERT` tap coordinates to `onyx_tap_analytics`.

### Task 6: Admin Heatmap Overlay
**Objective:** Build a hidden "Admin Mode" that overlays the Tap Heatmap retrieved from Supabase.
**Files:**
- Create: `src/components/AdminHeatmap.tsx`
- Implementation: Render a semi-transparent coordinate map visible only to the Orchestrator.

### Task 7: Build & Deployment [IN PROGRESS]
- GitHub Actions pipeline for Android APK.
- Web export for game hosting.
