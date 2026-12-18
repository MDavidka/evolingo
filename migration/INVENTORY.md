# React Native CLI migration inventory

**Repository:** `MDavidka/evolingo`  
**Migration branch:** `migration/react-native-cli`  
**Baseline:** `718af6ae1253280b1cb560a8bc8a76c1713c1489` (`main`)  
**Source application:** `ios/`  
**Destination:** `native-rn/`

## Safety boundary

- Treat `ios/` as read-only throughout this migration.
- Keep `ios/App.tsx`, `ios/src/**`, `ios/assets/**`, `ios/package.json`, `ios/package-lock.json`, `ios/Package.swift`, `ios/xtool.yml`, and `ios/Sources/Evolingo/**` intact.
- Do not move or rename the existing SwiftPM app. It is an independent native implementation and reference.
- All new React Native CLI files belong under `native-rn/`; migration documentation belongs under `migration/`.

## Source package facts

From `ios/package.json` at the baseline:

- Expo SDK: `~58.1.2`
- React Native: `^0.88.2`
- React: `^19.3.0`
- TypeScript: `~6.0.3`
- New Architecture: enabled in `ios/app.json`
- Package entry: `ios/index.ts`
- App root: `ios/App.tsx`
- Current Metro config: `ios/metro.config.js`
- Current TypeScript config extends Expo's `expo/tsconfig.base`.

React Native 0.88 is paired with React 19.3.0 and Metro 0.87. Keep these versions aligned; do not upgrade the runtime as part of this migration.

## Source inventory at baseline

| Area | Count | Paths |
|---|---:|---|
| Screens and screen data | 14 | `ios/src/screens/**` |
| Components and agent-streaming UI | 37 | `ios/src/components/**` |
| API | 1 | `ios/src/api/arlenClient.ts` |
| Hooks | 1 | `ios/src/hooks/useKeyboardHeight.ts` |
| Theme | 1 | `ios/src/theme/tokens.ts` |
| Utilities | 1 | `ios/src/utils/orbHaptics.ts` |
| JS assets | 4 top-level entries | `ios/assets/**` (includes nested images) |
| SwiftPM source subtree | 112 files | `ios/Sources/Evolingo/**` |

### Screens and screen data

- `ArtifactsScreen.tsx`
- `ChatScreen.tsx`
- `CoworkDetail.tsx`
- `CoworkScreen.tsx`
- `ImagesScreen.tsx`
- `LibraryScreen.tsx`
- `MiniAppsScreen.tsx`
- `ProfileScreen.tsx`
- `ProjectsScreen.tsx`
- `ScheduleScreen.tsx`
- `SpaceScreen.tsx`
- `SubScreens.tsx`
- `coworkData.ts`
- `miniAppsData.ts`

### Components

- `AnimatedOrb.tsx`, `ArlenIcons.tsx`, `ArlenSwitch.tsx`, `AttachGlassMenu.tsx`
- `ConnectPopup.tsx`, `EdgeBlurFade.tsx`, `EvolingoHeader.tsx`, `GlassTabBar.tsx`
- `LayeredSidebar.tsx`, `LiquidGlassComposer.tsx`, `LiquidGlassSearchField.tsx`, `LoginScreen.tsx`
- `OrbPrimitives.tsx`, `ShaderzBackground.tsx`, `ShaderzBackground.web.tsx`, `Starburst.tsx`, `ThinkingMark.tsx`
- `action-sheet.tsx`
- `agent-streaming-rn/AgentStream.tsx`, `AssistantMessage.tsx`, `EditBlock.tsx`, `ProblemNotice.tsx`, `SkillBookIcon.tsx`, `SkillRow.tsx`, `StepRow.tsx`, `SubagentRow.tsx`, `TextShimmer.tsx`, `ThinkingBlock.tsx`, `WorkingStatus.tsx`, `index.ts`, `theme.ts`, `types.ts`
- `connectorLogos.ts`, `glass.tsx`, `providerLogos.ts`, `serverProviderLogos.ts`, `voiceDictation.ts`

### Assets

- `ios/assets/arlen-thinking.svg`
- `ios/assets/images/bloom-card.png`
- `ios/assets/images/tulips-card.png`
- `ios/assets/login-grain.png`

Preserve the complete assets tree, including nested files not listed above, font files, icon resources, and any assets referenced through `require()`.

## Entry point and app composition

- `ios/index.ts` currently imports `agent-simulator/runtime/inspector-bridge`, calls Expo's `registerRootComponent`, and imports `App`.
- `ios/App.tsx` owns the root navigation/state composition and imports the tab bar, sidebar, login, chat, images, mini apps, schedule, space, profile and Codex surfaces.
- `ios/metro.config.js` currently wraps Expo Metro with the agent-simulator plugin and adds an `/api/arlen` middleware from `ios/server/arlen-api`.
- `ios/app.json` contains app identity, permissions, plugins and the EAS project ID. Re-express only the native configuration needed by the CLI app; do not copy Expo plugin configuration verbatim.
- `ios/tsconfig.json` extends Expo's TypeScript base and must be replaced with a standalone RN TypeScript configuration.

## Native SwiftPM project (preserve)

- Manifest: `ios/Package.swift`
- xtool config: `ios/xtool.yml`
- Swift source/resources: `ios/Sources/Evolingo/**`
- Existing SwiftPM target has iOS 17 minimum.
- The package contains independent native screens, UI components, theme/typography, networking, data transfer and resource assets. Do not fold these into the React Native CLI target or overwrite them.

## Inventory caveats

This is a repository-path inventory at the pinned baseline, not a claim that every runtime behavior has been fully traced. Before porting a screen, inspect its imports, child components, storage keys, navigation callbacks, API calls, permissions and asset references. Update this document if the baseline changes.