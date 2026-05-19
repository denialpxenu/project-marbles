# Project Marbles — Agent Operating Notes

## SDK & Tooling
- **Expo SDK 54** is pinned. The Expo Go app on the user's phone supports SDK 54 — newer or older bundles will be rejected at runtime with "Incompatible SDK version".
- Read the exact versioned docs at https://docs.expo.dev/versions/v54.0.0/ before writing native or config-plugin code.
- **Never run `expo install <package>`** — it heuristically picks SDK versions and has corrupted this project twice by pulling SDK 49 packages into an SDK 54 tree. Use `npm install <pkg> --legacy-peer-deps` directly.
- **Always pass `--legacy-peer-deps`** to npm. React 19 + RN 0.81 peer deps conflict otherwise.

## Filesystem & Performance
- **Active path: `/home/andrew/Projects/project-marbles/` (WSL native).** Run all dev tooling from here.
- The legacy `/mnt/c/JARVIS/project-marbles/` copy is archived and should not be modified — Metro bundling against `/mnt/c/` is 3-5× slower due to filesystem boundary crossing.

## Dev Server
```bash
cd /home/andrew/Projects/project-marbles
npx expo start --tunnel --port 8081
```
- Tunnel mode required because WSL2's NAT network isn't reachable from the user's phone on the same LAN.
- If port is held: `lsof -ti:8081 | xargs -r kill -9`

## Runtime Constraints (React Native, not browser)
- `crypto.getRandomValues()` is NOT polyfilled. The `uuid` package crashes at module load — use static sentinel UUIDs or `expo-crypto` instead.
- `SafeAreaView` from `react-native` is deprecated — migrate to `react-native-safe-area-context` when touching that code.
- Coordinates from `nativeEvent.locationX/Y` are floats — round them with `Math.round()` before inserting into `INT` columns in Supabase.

## Physics (Matter.js)
- `world.bodies` is an internal Map, NOT an array — `.filter()` fails silently. Always return an explicit `staticBodies: Body[]` array from `createPhysicsEngine()` for the render layer.
- After rotating a rectangle body, `body.bounds.max.x - body.bounds.min.x` returns the AABB, not the rectangle's own width. Store explicit `plugin.w` / `plugin.h` on each body at creation time and read those when rendering.
- Bowl coordinate system: screen Y grows downward. Bowl opens upward. Use angle range `[0, π]` for the bottom-half arc; using `[π, 2π]` draws an inverted cap.

## Overflow Detection
- `isOverflowing()` in `src/utils/gameLogic.ts` must require BOTH a minimum marble count (default 5) AND a velocity threshold (settled marbles only) — otherwise a single falling marble crossing the rim on the way down triggers a false overflow on the first tap.

## Supabase
- RLS is enabled on `onyx_tap_analytics` and `bowl_sessions`. Without auth, the default policy (`auth.uid() = user_id`) blocks anonymous inserts with HTTP 401.
- For anonymous tap logging, either: (a) add a permissive INSERT policy for the `anon` role, or (b) get the user authenticated first. See `supabase_setup.sql` for current schema.
- `user_id` column is `UUID` — sending the string `'anonymous'` returns an integer-syntax error from Postgres.

## TDD Discipline
- Tests live in `src/**/*.test.ts(x)` and `tests/`. Run with `npm test`.
- Jest preset is `jest-expo`. The SDK 54 + RN 0.81 combo has a known babel transform issue with `react-native/jest/setup.js` — not blocking runtime, only CI test discovery.
- When changing physics or game logic, update or add the test FIRST (RED), implement (GREEN), then refactor.

## Git
- Active branch: `feature/realtime-auth`
- Remote: `https://github.com/denialpxenu/project-marbles`
- CI pipeline: `.github/workflows/pipeline.yml` — runs `npm test` then builds Android APK + Web export.
