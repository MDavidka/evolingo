# Dependency replacement map

Baseline: `ios/package.json` at `718af6ae1253280b1cb560a8bc8a76c1713c1489`.

The new `native-rn/package.json` must not depend on `expo`, `expo-*`, `expo/tsconfig.base`, Expo config plugins, Expo Metro, or Expo runtime registration.

## Runtime and project tooling

| Existing dependency / usage | Source paths | Destination approach |
|---|---|---|
| `expo` / `registerRootComponent` | `ios/index.ts` | Standard RN `AppRegistry.registerComponent` in `native-rn/index.js`. |
| `expo-status-bar` | `ios/App.tsx` | RN `StatusBar`; preserve bar style, hidden state and navigation appearance. |
| `expo/tsconfig.base` | `ios/tsconfig.json` | Standalone strict TS config based on the RN template. |
| `expo/metro-config` | `ios/metro.config.js` | RN Metro default config; deliberately port only required custom resolver/transformer behavior. |
| `agent-simulator/runtime/inspector-bridge`, Metro plugin | `ios/index.ts`, `ios/metro.config.js` | Audit as development tooling. Do not carry Expo-specific bootstrap into production. Preserve any required agent-streaming UI/API separately. |
| Metro `/api/arlen` middleware | `ios/metro.config.js`, `ios/server/arlen-api.js` | Move API behavior from `ios/server/arlen-api.js` to a separately deployed trusted backend. Metro must only serve JS assets in the new app. The source currently contains exposed fallback credentials; see `migration/SECURITY_FINDINGS.md` and rotate them before backend deployment. |

## Native capabilities

| Expo package | Known usage paths | Planned replacement |
|---|---|---|
| `expo-glass-effect` | `ios/src/components/glass.tsx` | Custom Fabric Native Component backed by UIKit `UIGlassEffect` / `UIGlassContainerEffect` on iOS 26+, with a UIKit blur fallback on iOS 17–25. Keep the existing JS `GlassSurface`, `GlassGroup`, `GlassPill` and `GlassCircleButton` public APIs. |
| `expo-blur` | `ios/src/components/glass.tsx`, `EdgeBlurFade.tsx` | Native UIKit blur component or a compatible RN blur package. The glass component must own its fallback so visuals are consistent. |
| `expo-haptics` | `ios/App.tsx`, `ios/src/utils/orbHaptics.ts`, `LoginScreen.tsx`, `GlassTabBar.tsx`, `ChatScreen.tsx`, `ProjectsScreen.tsx`, `SpaceScreen.tsx`, `ArtifactsScreen.tsx`, `ImagesScreen.tsx` | Use a maintained cross-platform haptics package or a small TurboModule. Preserve event profiles, notification types, user preference and graceful hardware fallback. |
| `expo-image` | `ImagesScreen.tsx`, `ProfileScreen.tsx`, `ChatScreen.tsx`, `LibraryScreen.tsx`, `CoworkDetail.tsx`, `AttachGlassMenu.tsx` | RN `Image` for simple images or a non-Expo image library only if caching/transition requirements justify it. Replace `clearDiskCache` / `clearMemoryCache` behavior deliberately. |
| `expo-image-picker` | `ImagesScreen.tsx`, `ProfileScreen.tsx`, `ChatScreen.tsx`, `CoworkDetail.tsx`, `LibraryScreen.tsx` | Native photo picker library; configure iOS usage strings and Android permissions using native project files. Preserve crop/aspect/quality/cancel semantics. |
| `expo-document-picker` | `ChatScreen.tsx`, `CoworkDetail.tsx`, `LibraryScreen.tsx` | Native document picker; preserve multiple selection, MIME filters, cache-copy behavior and returned URI metadata. |
| `expo-media-library` | `ChatScreen.tsx` | Native media library integration only for the actual feature that uses it; request granular permissions and preserve save/read behavior. |
| `expo-clipboard` | `ChatScreen.tsx`, `CoworkScreen.tsx` | RN clipboard package or a small native clipboard module. Preserve copy feedback. |
| `expo-speech` | `ChatScreen.tsx` | Native TTS library; preserve language, rate, pitch, stop/cancel and queue semantics. |
| `expo-speech-recognition` | `ios/src/components/voiceDictation.ts` | Native speech-recognition package or dedicated TurboModule. Keep `startDictation` callback contract, interim/final transcript handling, permission errors, stop and abort. |
| `expo-linear-gradient` | `AnimatedOrb.tsx`, `EdgeBlurFade.tsx`, `LoginScreen.tsx`, `ImagesScreen.tsx`, `AttachGlassMenu.tsx`, `agent-streaming-rn/TextShimmer.tsx` | Non-Expo native gradient library or a small native view; preserve locations, angle, colors and animated behavior. |
| `expo-sharing` | `ChatScreen.tsx`, `ProfileScreen.tsx` | Native share-sheet package / RN Share API. Check file-URL sharing separately from text sharing. |
| `expo-file-system` | Declared in package; direct source usage not yet confirmed | Search all source and transitive wrappers before removing. If used, replace file read/write, cache, download and URI semantics explicitly. |
| `expo-symbols` | Declared in package; direct source usage not yet confirmed | Audit usage. Prefer existing `ArlenIcons`/SVG icon assets or a platform-symbol package with deterministic fallback. |
| `expo-status-bar` | `ios/App.tsx` | RN `StatusBar`. |
| `expo-constants` / other transitive Expo packages | package lock and transitive graph | Do not add to the new app unless a source-level requirement is identified. |

## Keep or carry forward (non-Expo)

These packages already belong to the React Native app and should be evaluated for exact RN 0.88 compatibility, not blindly replaced:

- `@react-native-async-storage/async-storage`
- `@react-native-masked-view/masked-view`
- `@shopify/flash-list`
- `lucide-react-native`
- `react-native-gesture-handler`
- `react-native-reanimated`
- `react-native-safe-area-context`
- `react-native-svg`
- `react-native-worklets`

The new app also needs the standard RN CLI native dependencies and dev tooling. Lock the package manager and regenerate a clean lockfile only after the package set is settled.

## Special source-level migration points

1. `ios/App.tsx`: replace Expo status bar and haptics imports; retain root state, routes, callbacks, persistence and gestures.
2. `ios/src/components/glass.tsx`: keep the existing component contract; replace Expo Glass/Blur internals with the custom Fabric component and fallback.
3. `ios/src/utils/orbHaptics.ts`: preserve the event/profile mapping and storage key.
4. `ios/src/components/voiceDictation.ts`: preserve callback API and permission/error states; native recognizer is a separate acceptance test.
5. `ios/src/screens/ImagesScreen.tsx` and `ProfileScreen.tsx`: preserve image picker settings and image cache semantics.
6. `ios/src/screens/ChatScreen.tsx`: audit document/image/media pickers, clipboard, speech, haptics and sharing as one integrated workflow.
7. `ios/src/screens/CoworkDetail.tsx` and `LibraryScreen.tsx`: preserve document and photo attachment behavior.
8. `ios/src/components/EdgeBlurFade.tsx`, `GlassTabBar.tsx`, `LiquidGlassComposer.tsx`, `AttachGlassMenu.tsx`: visually compare glass, gradients, gestures and keyboard behavior.
9. `ios/metro.config.js` and `ios/server/arlen-api`: remove Expo Metro and agent-simulator middleware assumptions from the CLI app; do not silently drop backend routes.
10. `ios/index.ts`: replace Expo registration with the RN CLI entry point.

This map is an initial source scan. Before removing a dependency, run a repository-wide import/reference search in the checked-out source and verify there are no dynamic `require()` calls or native plugin requirements left.