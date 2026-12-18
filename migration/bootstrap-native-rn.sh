#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEST="$ROOT/native-rn"

if [[ ! -d "$ROOT/.git" ]]; then
  echo "Run this script from a checked-out Git repository." >&2
  exit 1
fi

if [[ -f "$DEST/package.json" || -d "$DEST/android" || -d "$DEST/ios" ]]; then
  echo "native-rn already contains a React Native project. Refusing to overwrite it." >&2
  exit 1
fi

for bin in node npm npx; do
  command -v "$bin" >/dev/null 2>&1 || {
    echo "Missing required command: $bin" >&2
    exit 1
  }
done

NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
if (( NODE_MAJOR < 22 )); then
  echo "React Native 0.88 toolchain requires a supported modern Node runtime; use Node 22 or newer." >&2
  echo "Detected: $(node --version)" >&2
  exit 1
fi

TMP_DIR="$(mktemp -d)"
cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

echo "Generating clean React Native 0.88.2 Community CLI template..."
(
  cd "$TMP_DIR"
  npx --yes @react-native-community/cli@20.2.0 init EvolingoNative \
    --version 0.88.2 \
    --skip-install
)

mkdir -p "$DEST"
cp -a "$TMP_DIR/EvolingoNative/." "$DEST/"

cat > "$DEST/README.md" <<'README'
# Evolingo — React Native Community CLI

Standalone React Native CLI application.

- React Native: 0.88.2
- React: 19.3.0 (verify against the generated template before installing)
- Community CLI: 20.x
- New Architecture / Fabric

The original Expo and SwiftPM projects remain under the repository's top-level
`ios/` directory and must not be overwritten.

See the repository's `migration/` directory for the inventory, dependency map,
implementation plan, security findings and validation checklist.
README

echo
echo "React Native CLI template created at: $DEST"
echo "Next: review package versions, then migrate source and native capabilities."
echo "No source from the original ios/ directory was moved or modified."
