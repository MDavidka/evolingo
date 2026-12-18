# Migration validation checklist

Use this checklist as the feature-parity gate. A checkbox is only checked after a command, automated test, or manual device check has actually passed. Record device/OS/build details and evidence in the notes column or linked issue.

## Project integrity

- [ ] Migration branch is based on `718af6ae1253280b1cb560a8bc8a76c1713c1489`.
- [ ] Original `ios/**` has no modifications.
- [ ] Original `ios/Package.swift`, `ios/xtool.yml` and `ios/Sources/Evolingo/**` remain intact.
- [ ] All source/asset files in `migration/INVENTORY.md` are accounted for.
- [ ] New app has no Expo dependencies, imports, config plugins or Expo Metro runtime.

## Toolchain and static checks

- [ ] Node version satisfies RN 0.88 toolchain requirements.
- [ ] Clean dependency install succeeds from committed lockfile.
- [ ] `npx tsc --noEmit` passes.
- [ ] ESLint/quality scripts pass or documented equivalents are added.
- [ ] Repository-wide Expo reference scan is clean under `native-rn/`.
- [ ] Metro starts and bundles Android and iOS entry points.
- [ ] Codegen completes for iOS and Android.

## Screens and navigation

- [ ] Login and session restore.
- [ ] Chat, streaming response, stop response, history and sidebar.
- [ ] Images, gallery, filters, search and reference-photo attachment.
- [ ] Mini apps and catalog.
- [ ] Schedule and tasks.
- [ ] Space.
- [ ] Profile, preferences, local data and logout.
- [ ] Projects.
- [ ] Library.
- [ ] Cowork list and detail.
- [ ] Artifacts.
- [ ] Codex / sub-screens.
- [ ] Tab navigation, sidebar navigation, deep links/back behavior and state restoration.

## UI, motion and accessibility

- [ ] Theme tokens and Inter fonts match source.
- [ ] All icon assets and SVGs render.
- [ ] Liquid Glass controls match baseline in shape, tint, interaction and grouping.
- [ ] iOS 26+ uses `UIGlassEffect`; iOS 17–25 fallback remains readable.
- [ ] Reduce Transparency and Reduce Motion are respected.
- [ ] Android glass fallback is performant and visually coherent.
- [ ] Reanimated animations and worklet callbacks behave correctly.
- [ ] Gesture thresholds, cancellation and nested scrolling are preserved.
- [ ] Keyboard/composer sizing and chat scroll anchoring are preserved.
- [ ] Safe areas, status bar, Dynamic Island and home indicator are correct.
- [ ] Tap targets are at least 44 × 44 pt and VoiceOver/TalkBack labels are present.
- [ ] No horizontal overflow at 360, 390 and 430 pt widths.

## Native capabilities

- [ ] Haptics profiles and notification feedback.
- [ ] Photo picker: permission, cancel, crop, selected URI and upload.
- [ ] Document picker: single/multiple selection and file URI handling.
- [ ] Media library read/save flows and permission denial.
- [ ] Clipboard copy.
- [ ] Text and file share sheets.
- [ ] Text-to-speech start/stop and supported locales.
- [ ] Speech recognition interim/final text, denied permission, stop and abort.
- [ ] Gradients and image cache behavior.

## Backend and persistence

- [ ] Chat API request/streaming payload compatibility.
- [ ] API base URL configuration and error handling.
- [ ] Metro-only `/api/arlen` middleware is not required in production.
- [ ] Local persistence keys/data restore without loss.
- [ ] Agent/connector/server workflows retain their existing API contracts.
- [ ] No API keys or secrets are committed.

## Build and device matrix

| Target | Required check | Result / evidence |
|---|---|---|
| Android emulator | Debug build + core flows | Pending |
| Android physical device | Permissions, media, haptics, speech | Pending |
| iOS simulator iOS 26+ | Build + Liquid Glass + core flows | Pending |
| iOS physical iOS 26+ | Glass interaction, haptics, permissions | Pending |
| iOS simulator iOS 17–25 | Build + blur fallback | Pending |
| iOS physical iOS 17–25 | Fallback, permissions, core flows | Pending |

## Final parity sign-off

- [ ] All 14 source screen/data files accounted for.
- [ ] All 37 source component files accounted for.
- [ ] No unexplained source/asset omissions.
- [ ] Both platform builds pass.
- [ ] Automated checks pass.
- [ ] Manual feature parity review completed.
- [ ] Original Expo and SwiftPM implementations remain unchanged.