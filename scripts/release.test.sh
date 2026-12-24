#!/bin/bash
#
# Regression tests for release.sh and .github/workflows/release.yml: the test gate
# delegates to the package's test script, CI publishes only from release/<version>
# at package.json's version, and the local half only pushes that branch from
# origin/main and watches it.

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

# --- Fixture: a repo with its own bare origin, so both halves run for real ---
#
# release.sh resolves its root from its own path, so copies of it in a fixture
# repo drive the real script against a real git origin. `gh`, `bun`, `vsce`,
# `ovsx` and `curl` are stubs: nothing reaches GitHub or a registry.
FIX="$(mktemp -d)"
trap 'rm -rf "$FIX"' EXIT
git init --quiet --bare "$FIX/origin.git"
git init --quiet -b main "$FIX/work"
mkdir -p "$FIX/work/scripts" "$FIX/work/ui"
cp "$RELEASE_SH" "$SCRIPT_DIR/release-registry-plan.sh" "$FIX/work/scripts/"
printf '{\n  "name": "swarm-ext",\n  "version": "1.2.3"\n}\n' > "$FIX/work/package.json"
printf '# Changelog\n\n## [1.2.4] - Unreleased\n\n- next\n\n## [1.2.3] - 2026-12-24\n\n- fixture\n' > "$FIX/work/CHANGELOG.md"
fx_git() { git -C "$FIX/work" -c user.name=fixture -c user.email=fixture@example.invalid "$@"; }
fx_git add -A && fx_git commit --quiet -m fixture
fx_git remote add origin "$FIX/origin.git"
fx_git push --quiet origin main
MAIN_SHA="$(fx_git rev-parse HEAD)"
# An unpushed local commit: the release must push origin/main, not HEAD.
fx_git commit --quiet --allow-empty -m "local only"

STUB_DIR="$FIX/stubs"
mkdir -p "$STUB_DIR"
BUN_CALLS="$FIX/bun-calls"
cat > "$STUB_DIR/bun" <<'STUB'
#!/bin/bash
printf '%s\n' "$*" >> "$BUN_CALLS_PATH"
STUB
printf '#!/bin/bash\nexit 0\n' > "$STUB_DIR/vsce"
printf '#!/bin/bash\necho {}\n' > "$STUB_DIR/ovsx"
# curl answers as both registries; FAKE_PUBLISHED names a version they already serve.
cat > "$STUB_DIR/curl" <<'STUB'
#!/bin/bash
case "$*" in
    *marketplace.visualstudio.com*) [ -n "${FAKE_PUBLISHED:-}" ] \
        && echo "{\"results\":[{\"extensions\":[{\"versions\":[{\"version\":\"9.9.9\"},{\"version\":\"$FAKE_PUBLISHED\"}]}]}]}" \
        || echo '{"results":[{"extensions":[]}]}' ;;
    *"open-vsx.org/api/swarmify/swarm-ext/${FAKE_PUBLISHED:-none}"*) echo "{\"version\":\"$FAKE_PUBLISHED\"}" ;;
    *) echo '{}' ;;
esac
STUB
cat > "$STUB_DIR/gh" <<'STUB'
#!/bin/bash
case "$1 $2" in
    "run list") echo 42 ;;
    "run view") echo "https://github.com/example/run/42" ;;
    "run watch") exit 0 ;;
    *) echo "unexpected gh $*" >&2; exit 1 ;;
esac
STUB
chmod +x "$STUB_DIR"/*

# --- CI half: publishes only from its own branch, at package.json's version ---
ci_run() { # <ref> <vsce_pat> <version>   (env: FAKE_PUBLISHED, GITHUB_RUN_ATTEMPT)
    (cd "$FIX/work" && PATH="$STUB_DIR:$PATH" GITHUB_ACTIONS=true GITHUB_REF_NAME="$1" \
        VSCE_PAT="$2" OVSX_PAT=tok BUN_CALLS_PATH="$BUN_CALLS" bash scripts/release.sh "$3") 2>&1
}

if OUT="$(ci_run main tok 1.2.3)"; then
    fail "CI published from main, not its release branch"
elif printf '%s' "$OUT" | grep -q "only from release/1.2.3"; then
    pass "CI refuses a run that is not for release/1.2.3"
else
    fail "CI branch guard gave: $OUT"
fi

if OUT="$(ci_run release/1.2.4 tok 1.2.4)"; then
    fail "CI published 1.2.4 while package.json says 1.2.3"
elif printf '%s' "$OUT" | grep -q "package.json says 1.2.3"; then
    pass "CI refuses a branch version that does not match package.json"
else
    fail "CI version guard gave: $OUT"
fi

if OUT="$(ci_run release/1.2.3 "" 1.2.3)"; then
    fail "CI went on without VSCE_PAT"
elif printf '%s' "$OUT" | grep -q "VSCE_PAT is missing from the marketplace-publish environment"; then
    pass "CI stops when the environment has no VSCE_PAT"
else
    fail "CI token guard gave: $OUT"
fi

OUT="$(ci_run release/1.2.3 tok 1.2.3 || true)"
INSTALL_LINE="$(printf '%s\n' "$OUT" | grep -n 'Installing dependencies' | head -1 | cut -d: -f1 || true)"
TESTS_LINE="$(printf '%s\n' "$OUT" | grep -n 'Running tests' | head -1 | cut -d: -f1 || true)"
if [ -f "$BUN_CALLS" ] && grep -qE '^install( |$)' "$BUN_CALLS" && [ -n "$INSTALL_LINE" ] && [ -n "$TESTS_LINE" ] && [ "$INSTALL_LINE" -lt "$TESTS_LINE" ]; then
    pass "CI installs dependencies before the test gate"
else
    fail "RUSH-3114: install did not precede the test gate: $OUT"
fi
if printf '%s' "$OUT" | grep -qx "Would publish dist/swarm-ext-1.2.3.vsix to: VS Code Marketplace Open VSX"; then
    pass "a dry run plans a stable release to both registries"
else
    fail "dry run plan was: $OUT"
fi

OUT="$(ci_run release/1.2.3-pre.1 tok 1.2.3-pre.1 || true)"
if printf '%s' "$OUT" | grep -qx "Would publish dist/swarm-ext-1.2.3.vsix as a pre-release to: VS Code Marketplace Open VSX"; then
    pass "release/1.2.3-pre.1 plans a pre-release of package.json's 1.2.3"
else
    fail "pre-release plan was: $OUT"
fi
if grep -q 'vsce publish .*"\${PRE_FLAG\[@\]}"' "$RELEASE_SH" && grep -q 'PRE_FLAG=(--pre-release)' "$RELEASE_SH"; then
    pass "vsce publish passes --pre-release for a pre-release"
else
    fail "vsce publish does not take the pre-release flag"
fi

if OUT="$(FAKE_PUBLISHED=1.2.3 GITHUB_RUN_ATTEMPT=1 ci_run release/1.2.3 tok 1.2.3)"; then
    fail "CI reported a release of a version both registries already serve"
elif printf '%s' "$OUT" | grep -q "both registries already serve 1.2.3"; then
    pass "CI's first attempt refuses a version both registries already serve"
else
    fail "CI published-version guard gave: $OUT"
fi
OUT="$(FAKE_PUBLISHED=1.2.3 GITHUB_RUN_ATTEMPT=2 ci_run release/1.2.3 tok 1.2.3 || true)"
if printf '%s' "$OUT" | grep -q "1.2.3 already on the VS Code Marketplace; skipping it" \
    && printf '%s' "$OUT" | grep -q "1.2.3 already on Open VSX; skipping it" \
    && printf '%s' "$OUT" | grep -qx "Would publish dist/swarm-ext-1.2.3.vsix to:"; then
    pass "a re-run skips registries that already serve the version (from the Marketplace's full version list)"
else
    fail "re-run resume gave: $OUT"
fi
if grep -qE '^bash scripts/build.sh|^[[:space:]]+bash scripts/build.sh "\$BASE_VERSION" "\$\{PRE_FLAG\[@\]\}"' "$RELEASE_SH" \
    && grep -qE 'vsce@[0-9]+\.[0-9]+\.[0-9]+ package .*PACKAGE_FLAGS' "$SCRIPT_DIR/build.sh" \
    && grep -q 'PACKAGE_FLAGS=(--pre-release)' "$SCRIPT_DIR/build.sh"; then
    pass "a pre-release vsix is packaged as a pre-release by a pinned vsce"
else
    fail "build.sh does not package a pre-release with a pinned vsce --pre-release"
fi

# --- Here: push release/<version> from origin/main, watch, install nothing ---
local_run() { # <version> [--confirm]
    (cd "$FIX/work" && PATH="$STUB_DIR:$PATH" GITHUB_ACTIONS= bash scripts/release.sh "$@") 2>&1
}
remote_branch() { git -C "$FIX/work" ls-remote --heads origin "refs/heads/$1" | cut -f1; }

OUT="$(local_run 1.2.3 || true)"
if printf '%s' "$OUT" | grep -q "push origin/main ($MAIN_SHA) to release/1.2.3" && [ -z "$(remote_branch release/1.2.3)" ]; then
    pass "a dry run plans origin/main to release/1.2.3 and pushes nothing"
else
    fail "local dry run gave: $OUT"
fi

if OUT="$(local_run 1.2.4 --confirm)"; then
    fail "pushed release/1.2.4 while package.json on origin/main says 1.2.3"
elif printf '%s' "$OUT" | grep -q "package.json says 1.2.3" && [ -z "$(remote_branch release/1.2.4)" ]; then
    pass "--confirm refuses a version package.json on origin/main does not say"
else
    fail "local version guard gave: $OUT"
fi

if OUT="$(FAKE_PUBLISHED=1.2.3 local_run 1.2.3 --confirm)"; then
    fail "pushed a release of a version the registries already serve"
elif printf '%s' "$OUT" | grep -q "1.2.3 is already published" && [ -z "$(remote_branch release/1.2.3)" ]; then
    pass "--confirm refuses a version a registry already serves and pushes nothing"
else
    fail "local published-version guard gave: $OUT"
fi

OUT="$(local_run 1.2.3 --confirm || true)"
if [ "$(remote_branch release/1.2.3)" = "$MAIN_SHA" ] && printf '%s' "$OUT" | grep -q "Released swarmify.swarm-ext@1.2.3"; then
    pass "--confirm pushes release/1.2.3 at origin/main (not the local HEAD) and watches its run"
else
    fail "local release gave: $OUT (release/1.2.3 at '$(remote_branch release/1.2.3)', main $MAIN_SHA)"
fi
if printf '%s' "$OUT" | grep -qiE 'install-extension|activate'; then
    fail "the release path installed into a local editor"
else
    pass "the release path installs nothing locally"
fi

if OUT="$(local_run 1.2.3 --confirm)"; then
    fail "pushed release/1.2.3 twice"
elif printf '%s' "$OUT" | grep -q "release/1.2.3 already exists"; then
    pass "--confirm refuses a release branch that already exists"
else
    fail "existing-branch guard gave: $OUT"
fi

# No fleet box publishes and no local secrets are read.
if grep -qE 'agents ssh|secrets exec|zion|mac-mini|install\.sh"|activate\.sh' "$RELEASE_SH"; then
    fail "release.sh still routes to a fleet machine, reads local secrets or installs locally"
else
    pass "release.sh never publishes from a fleet machine or reads local secrets"
fi

# The workflow: release/* branches, the marketplace-publish environment, actions pinned by SHA.
WORKFLOW_YML="$EXT_ROOT/.github/workflows/release.yml"
if grep -qF "branches: ['release/[0-9]*']" "$WORKFLOW_YML" && ! grep -q 'tags:' "$WORKFLOW_YML"; then
    pass "the workflow runs on release/<version> branches, not tags"
else
    fail "the workflow trigger is not release/[0-9]* branches"
fi
if grep -qE '^[[:space:]]+environment: marketplace-publish$' "$WORKFLOW_YML"; then
    pass "the publish job reads its tokens from the marketplace-publish environment"
else
    fail "the publish job does not declare environment: marketplace-publish"
fi
if grep -qF 'git merge-base --is-ancestor "$GITHUB_SHA" origin/main' "$WORKFLOW_YML" && grep -qE '^[[:space:]]+fetch-depth: 0$' "$WORKFLOW_YML"; then
    pass "the workflow refuses a commit that is not on main"
else
    fail "the workflow lost its on-main check"
fi
UNPINNED="$(grep -E '^[[:space:]]*-?[[:space:]]*uses:' "$WORKFLOW_YML" | grep -vE 'uses: [^ ]+@[0-9a-f]{40}( |$)' || true)"
if [ -z "$UNPINNED" ]; then
    pass "every action in the workflow is pinned by commit SHA"
else
    fail "unpinned actions: $UNPINNED"
fi

echo
if [ "$FAIL" -eq 0 ]; then
    echo "All tests passed."
else
    echo "Some tests FAILED."
    exit 1
fi
