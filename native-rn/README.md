# Evolingo — React Native Community CLI

This directory is reserved for the standalone React Native Community CLI application.

**Target baseline:** React Native 0.88.2 + React 19.3.0  
**Architecture:** New Architecture / Fabric  
**Migration branch:** `migration/react-native-cli`

The initial CLI template must be generated with Community CLI 20.x in a temporary directory, then moved here. Do not hand-create or overwrite the generated `ios/` Xcode project or `android/` Gradle project.

The existing Expo app and SwiftPM implementation under the repository's top-level `ios/` directory are the read-only migration source and must remain unchanged.

See:

- `../migration/INVENTORY.md`
- `../migration/DEPENDENCY_MAP.md`
- `../migration/MIGRATION_PLAN.md`
- `../migration/VALIDATION.md`

No application code or build has been added in this directory yet.