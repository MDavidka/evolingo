# Security findings — migration blocker

**Baseline:** `718af6ae1253280b1cb560a8bc8a76c1713c1489`  
**File:** `ios/server/arlen-api.js`  
**Repository visibility:** public at time of inspection.

## Finding

The server source contains hard-coded fallback credentials for:
- a MongoDB Atlas connection URI that includes an embedded database username/password;
- an NVIDIA API credential.

The values are intentionally not copied into this document or any migration artifact. Treat both credentials as exposed because they are present in a public Git repository.

## Required response

1. Rotate the MongoDB database user's password / credential and review Atlas access logs and network access rules.
2. Revoke the exposed NVIDIA key and issue a replacement.
3. Remove hard-coded credential fallbacks from the backend. Require secrets through the server process environment or a secret manager; fail closed when missing.
4. Ensure the mobile app never receives database credentials or provider API keys. The React Native client must call a trusted backend.
5. Check repository history and deployment logs for exposure. Rotation is mandatory even if the current file is later edited or deleted.
6. Review any other keys and connection strings in the repository with a secret scanner before release.

## Migration rule

Do not copy `ios/server/arlen-api.js` into `native-rn/`. It is a Node backend implementation, not mobile app code. It uses server-side process capabilities and SSH execution and must remain on a trusted server. Port its API contract to a separately deployed backend and keep privileged operations server-side.

Do not rewrite the original `ios/**` tree as part of the feature migration without a separate, explicit security-remediation change. The existing Expo/SwiftPM source preservation requirement remains in force; credential rotation and backend secret remediation are a separate urgent operation.

## Status

- [ ] MongoDB credential rotated.
- [ ] NVIDIA key revoked and replacement created.
- [ ] Backend changed to environment/secret-manager-only configuration.
- [ ] Repository history and deployments reviewed.
- [ ] No secrets present in `native-rn/**` or committed migration files.
