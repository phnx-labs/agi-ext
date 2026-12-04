#!/bin/bash
#
# Regression tests for release.sh's test gate. The release must delegate to the
# package's configured test script so its timeout and future test options are not
# bypassed by a raw `bun test` invocation.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
RELEASE_SH="$SCRIPT_DIR/release.sh"
FAIL=0

pass() { echo "  PASS: $1"; }
fail() { echo "  FAIL: $1"; FAIL=1; }

echo "Running release.sh regression tests..."

if bash -n "$RELEASE_SH" 2>&1; then
    pass "release.sh passes bash -n syntax check"
else
    fail "release.sh has syntax errors"
fi

PACKAGE_TEST_COMMAND="$(
    cd "$EXT_ROOT"
    bun -e 'console.log(require("./package.json").scripts?.test ?? "")'
)"
if [ -n "$PACKAGE_TEST_COMMAND" ]; then
    pass "package.json defines the canonical test command: $PACKAGE_TEST_COMMAND"
else
    fail "package.json does not define scripts.test"
fi

if grep -qE '^[[:space:]]*bun[[:space:]]+run[[:space:]]+test([[:space:]]|$)' "$RELEASE_SH"; then
    pass "release.sh delegates to the package test script"
else
    fail "release.sh bypasses the package test script"
fi

if grep -qE '^[[:space:]]*bun[[:space:]]+test([[:space:]]|$)' "$RELEASE_SH"; then
    fail "release.sh contains a raw bun test invocation"
else
    pass "release.sh contains no raw bun test invocation"
fi

# --- CI half: publishes only from its own tag, needs the tokens, installs first ---
#
# GitHub Actions runs this script for a v<x.y.z> tag. Drive the real script down
# that path with stubbed `bun`/`vsce`/`ovsx`/`curl` (nothing reaches a registry)
# in dry-run, and assert the guards and the install-before-tests order (RUSH-3114).
RELEASE_VERSION="$(grep -m1 -oE '^## \[[0-9]+\.[0-9]+\.[0-9]+\]' "$EXT_ROOT/CHANGELOG.md" | tr -d '#[] ')"
STUB_DIR="$(mktemp -d)"
BUN_CALLS="$STUB_DIR/bun-calls"
cat > "$STUB_DIR/bun" <<'STUB'
#!/bin/bash
printf '%s\n' "$*" >> "$BUN_CALLS_PATH"
STUB
cat > "$STUB_DIR/vsce" <<'STUB'
#!/bin/bash
case "${1:-}" in show) echo '{"versions":[]}' ;; esac
exit 0
STUB
printf '#!/bin/bash\necho {}\n' > "$STUB_DIR/ovsx"
printf '#!/bin/bash\necho {}\n' > "$STUB_DIR/curl"
chmod +x "$STUB_DIR"/*

ci_run() { # <ref> <vsce_pat>
    (cd "$EXT_ROOT" && PATH="$STUB_DIR:$PATH" GITHUB_ACTIONS=true GITHUB_REF_NAME="$1" \
        VSCE_PAT="$2" OVSX_PAT=tok BUN_CALLS_PATH="$BUN_CALLS" bash "$RELEASE_SH" "$RELEASE_VERSION") 2>&1
}

if OUT="$(ci_run main tok)"; then
    fail "CI published from a branch, not its tag"
elif printf '%s' "$OUT" | grep -q "only from tag v$RELEASE_VERSION"; then
    pass "CI refuses a run that is not for tag v$RELEASE_VERSION"
else
    fail "CI branch guard gave: $OUT"
fi

if OUT="$(ci_run "v$RELEASE_VERSION" "")"; then
    fail "CI went on without VSCE_PAT"
elif printf '%s' "$OUT" | grep -q "VSCE_PAT repository secret is missing"; then
    pass "CI stops when the VSCE_PAT secret is missing"
else
    fail "CI token guard gave: $OUT"
fi

OUT="$(ci_run "v$RELEASE_VERSION" tok || true)"
INSTALL_LINE="$(printf '%s\n' "$OUT" | grep -n 'Installing dependencies' | head -1 | cut -d: -f1 || true)"
TESTS_LINE="$(printf '%s\n' "$OUT" | grep -n 'Running tests' | head -1 | cut -d: -f1 || true)"
if [ -f "$BUN_CALLS" ] && grep -qE '^install( |$)' "$BUN_CALLS" && [ -n "$INSTALL_LINE" ] && [ -n "$TESTS_LINE" ] && [ "$INSTALL_LINE" -lt "$TESTS_LINE" ]; then
    pass "CI installs dependencies before the test gate"
else
    fail "RUSH-3114: install did not precede the test gate: $OUT"
fi
if printf '%s' "$OUT" | grep -q "Would publish dist/swarm-ext-$RELEASE_VERSION.vsix to: VS Code Marketplace Open VSX"; then
    pass "a dry run plans both registries"
else
    fail "dry run plan was: $OUT"
fi

# No fleet box publishes: the routing to a machine holding the tokens is gone.
if grep -qE 'agents ssh|secrets exec|zion|mac-mini' "$RELEASE_SH"; then
    fail "release.sh still routes or reads secrets on a fleet machine"
else
    pass "release.sh never publishes from a fleet machine"
fi

echo
if [ "$FAIL" -eq 0 ]; then
    echo "All tests passed."
else
    echo "Some tests FAILED."
    exit 1
fi
