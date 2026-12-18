# Full React Native CLI migration plan

## Decision record

- Mode: full feature-preserving migration.
- Destination: standalone React Native Community CLI app at `native-rn/`.
- Baseline: `main@718af6ae1253280b1cb560a8bc8a76c1713c1489`.
- Runtime target: React Native 0.88.2 and React 19.3.0, matching the existing Expo app's resolved runtime family.
- CLI: use Community CLI 20.x, the compatibility line for React Native 0.88.
- Architecture: New Architecture / Fabric enabled.
- iOS glass: UIKit-backed native Fabric component using `UIGlassEffect` on iOS 26+, with a system blur fallback on iOS 17–25.
- Android glass: native Android blur/material fallback; do not claim Apple's Liquid Glass is available on Android.
- Preservation: `ios/**` is read-only. The existing SwiftPM app remains an independent implementation.

## Phase 0 — baseline and safety

1. Work only on branch `migration/react-native-cli`.
2. Verify branch base is the pinned baseline commit.
3. Confirm `ios/**` has no diff after each migration batch.
4. Run an exhaustive source scan for Expo imports, dynamic requires, config plugins, asset references, storage keys, native permissions and API routes.
5. Extend `migration/INVENTORY.md` and `migration/DEPENDENCY_MAP.md` with discoveries before deleting or replacing any package.

**Files:** `migration/INVENTORY.md`, `migration/DEPENDENCY_MAP.md`, `migration/VALIDATION.md`.

## Phase 1 — generate a clean CLI scaffold

Generate the official RN 0.88.2 CLI template in a temporary sibling directory (not over `ios/` and not directly over a non-empty `native-rn/`). Use Community CLI 20.x. Move the generated template's Android/iOS projects and standard config into `native-rn/`.

Expected new/owned files:

- `native-rn/package.json`, `package-lock.json`
- `native-rn/index.js`, `App.tsx`, `tsconfig.json`
- `native-rn/babel.config.js`, `metro.config.js`
- `native-rn/android/**`
- `native-rn/ios/**`
- `native-rn/.gitignore`, `README.md`

Keep template-generated Gradle, Xcode project, Podfile/SwiftPM files and native app delegate files intact unless a specific integration requires changes. Do not manually fabricate an Xcode or Gradle project.

## Phase 2 — source and asset migration

Copy, do not move, source from the baseline:

- `ios/src/api/**` → `native-rn/src/api/**`
- `ios/src/components/**` → `native-rn/src/components/**`
- `ios/src/hooks/**` → `native-rn/src/hooks/**`
- `ios/src/screens/**` → `native-rn/src/screens/**`
- `ios/src/theme/**` → `native-rn/src/theme/**`
- `ios/src/utils/**` → `native-rn/src/utils/**`
- `ios/assets/**` → `native-rn/assets/**`

Also inspect every `require()` asset path and font registration. Keep the source tree structure initially so imports remain easy to reconcile. Adjust relative asset paths only after confirming the copied tree.

Files to port first:

1. `ios/src/theme/tokens.ts`
2. `ios/src/api/arlenClient.ts`
3. `ios/src/components/ArlenIcons.tsx`, `connectorLogos.ts`, `providerLogos.ts`, `serverProviderLogos.ts`
4. `ios/src/components/LayeredSidebar.tsx`, `GlassTabBar.tsx`, `EvolingoHeader.tsx`
5. all screen and supporting components in inventory.

## Phase 3 — CLI bootstrap and app composition

- `native-rn/index.js`: register `App` with `AppRegistry`; no Expo registration or inspector bridge.
- `native-rn/App.tsx`: port `ios/App.tsx) root composition and all navigation/state contracts.
- `native-rn/package.json`: pin React/RN pair; add only verified native-compatible dependencies.
- `native-rn/tsconfig.json`: strict standalone TS config.
- `native-rn/babel.config.js`: configure Reanimated/worklets plugin as required by the installed version.
- `native-rn/metro.config.js`: use RN Metro defaults; preserve only required aliases/assets. Do not keep Expo Metro or agent-simulator wrappers.
- `native-rn/android/**`: app name, package ID, permissions, intent filters and native dependencies.
- `native-rn/ios/**`: bundle ID, Info.plist usage descriptions, background audio mode, URL schemes, app display name and native dependencies.

The existing `ios/app.json` uses display name `Arlen`, slug `evolingo`, bundle ID `com.example.evolingo`, tablet support and background audio. Confirm intended identity before changing it; do not accidentally rename the UI or bundle identifier during migration.

## Phase 4 — native capability replacements

Implement replacements in small, independently testable slices:

1. **Glass / blur:** Fabric component + iOS UIKit implementation + Android fallback.
2. **Haptics:** map tap/impact/selection/notification patterns and user profiles.
3. **Images:** image rendering, image picker, crop and cache behavior.
4. **Documents and media:** document picker, media library, URI copying and upload.
5. **Clipboard and sharing:** text/file share and copy.
6. **Speech:** TTS and live speech recognition, including permissions and cancellation.
7. **Gradients:** preserve colors, geometry and animations.
8. **Status bar and safe areas:** preserve status-bar appearance, Dynamic Island and home-indicator spacing.
9. **Keyboard and gestures:** preserve Reanimated/Worklets behavior, sidebar gestures, composer resizing and scroll anchoring.

### Liquid Glass implementation layout

Planned new files (exact native-template paths may be adjusted to the generated template):

- `native-rn/src/native/NativeGlassSurfaceNativeComponent.ts` — typed Fabric component spec.
- `native-rn/src/components/NativeGlassSurface.tsx` — typed JS wrapper and platform fallback.
- `native-rn/ios/GlassSurfaceView.swift` — UIKit effect host view.
- `native-rn/ios/GlassSurfaceViewManager.mm` — Fabric component registration/bridging as required by RN 0.88 template.
- `native-rn/ios/GlassContainerView.swift` — grouped glass behavior using `UIGlassContainerEffect` where available.
- `native-rn/android/.../GlassSurfaceView.kt` — Android blur/material equivalent.
- `native-rn/src/components/glass.tsx` — compatibility wrapper exporting the current `GlassSurface`, `GlassGroup`, `GlassPill` and `GlassCircleButton` APIs.

Availability and API signatures must be verified against the Xcode SDK. Guard iOS 26-only UIKit APIs with availability checks. Older iOS versions use a full-opacity `UIVisualEffectView` with `UIBlurEffect`, readable tint and border; respect Reduce Transparency. Avoid applying alpha to the entire `UIVisualEffectView`.

Use Codegen/Fabric for the view itself; a TurboModule alone cannot provide an embeddable React child container. Generated code is build output and must not be hand-edited.

## Phase 5 — backend and local tooling

- Inspect `ios/server/arlen-api` and all callers of `/api/arlen`.
- Move production API behavior to a separately hosted backend endpoint if it currently relies on Metro middleware.
- Keep a local-only development server outside the RN Metro request path if needed.
- Audit `agent-simulator`: preserve agent-streaming UI and production APIs, but remove Expo-only runtime/Metro integration.
- Keep API origin configuration explicit and avoid hardcoded transient development tunnel URLs.

## Phase 6 — verification and release readiness

- Install dependencies from a clean lockfile.
- Run TypeScript, lint/quality checks and static Expo-import scan.
- Build Android debug and release variants.
- Build iOS simulator/device targets on macOS with Xcode.
- Test permissions, file URLs, haptics, TTS, speech recognition, gestures, keyboard and safe areas on real devices where applicable.
- Compare all routes/screens against the Expo baseline at 360, 390 and 430 pt widths.
- Confirm `ios/**` remains byte-for-byte unchanged relative to the branch base.
- Only mark feature parity complete when every item in `migration/VALIDATION.md` is checked with evidence.

## Definition of done

- No Expo runtime, Expo packages, Expo config plugins or Expo Metro imports in `native-rn/**`.
- Every one of the 14 screen/data files and 37 component files is ported or has a documented, accepted reason for exclusion.
- Existing storage keys and API contracts remain compatible unless a versioned migration is documented.
- iOS 26+ uses real UIKit Liquid Glass; older iOS uses a documented fallback; Android uses its own native fallback.
- Android and iOS builds pass; TypeScript and quality checks pass.
- Existing Expo and SwiftPM sources under `ios/**` are unchanged.