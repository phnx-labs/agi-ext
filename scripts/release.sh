#!/bin/bash
#
# Ship swarmify.swarm-ext to the VS Code Marketplace and Open VSX.
#
# GitHub Actions publishes (.github/workflows/release.yml); no laptop or fleet box
# does. The marketplace tokens are repository secrets (VSCE_PAT, OVSX_PAT) that
# only the release workflow sees.
#
#   Here:  checks the changelog and that the commit is on origin/main, pushes the
#          tag v<x.y.z> at it, watches the workflow until both registries serve
#          the version, then installs the release's vsix into this machine's
#          editors (skip with --no-install).
#   In CI: the tag's workflow runs this same script, which tests, builds,
#          publishes, confirms both registries serve it, and attaches the vsix to
#          the GitHub release v<x.y.z>.
#
# Usage:
#   scripts/release.sh <x.y.z> [--confirm] [--no-install]
#
# Defaults to a dry run. Pass --confirm to push the tag (here) or publish (CI).

set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$PROJECT_ROOT/scripts/release-registry-plan.sh"
cd "$PROJECT_ROOT"

VERSION=""
CONFIRM=0
NO_INSTALL=0

usage() {
    sed -n '2,21p' "$0" | sed 's/^# \{0,1\}//'
    exit "${1:-0}"
}

while [ $# -gt 0 ]; do
    case "$1" in
        --confirm)    CONFIRM=1; shift ;;
        --no-install) NO_INSTALL=1; shift ;;
        -h|--help)    usage 0 ;;
        --*)          echo "Error: unknown flag $1" >&2; usage 1 ;;
        *)
            if [ -n "$VERSION" ]; then
                echo "Error: unexpected arg $1 (version already set to $VERSION)" >&2
                exit 1
            fi
            VERSION="$1"
            shift
            ;;
    esac
done

if [ -z "$VERSION" ]; then usage 1; fi
if ! [[ $VERSION =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    echo "Error: version must be X.Y.Z (got: $VERSION)" >&2
    exit 1
fi

# A release documents itself: no `## [x.y.z]` section, no release.
if ! grep -qE "^## \[${VERSION//./\\.}\]" CHANGELOG.md; then
    echo "Error: no CHANGELOG.md entry for ${VERSION}." >&2
    echo "       Add a '## [${VERSION}] - <date>' section before releasing." >&2
    exit 1
fi
echo "Changelog entry for ${VERSION}: found."

PUBLISHER_ID="swarmify"
EXT_NAME="swarm-ext"
EXT_FQN="${PUBLISHER_ID}.${EXT_NAME}"
VSIX="dist/${EXT_NAME}-${VERSION}.vsix"
TAG="v${VERSION}"
WORKFLOW="release.yml"

DRY=""
if [ $CONFIRM -eq 0 ]; then
    DRY="[DRY-RUN] "
    echo "${DRY}Nothing will be pushed or published. Pass --confirm to release."
fi

marketplace_live_version() {
    curl -s -X POST "https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery" \
        -H "Content-Type: application/json" \
        -H "Accept: application/json;api-version=3.0-preview.1" \
        -d "{\"filters\":[{\"criteria\":[{\"filterType\":7,\"value\":\"$EXT_FQN\"}]}],\"flags\":914}" 2>/dev/null \
        | python3 -c "import json,sys; d=json.load(sys.stdin); e=d.get('results',[{}])[0].get('extensions',[]); print(e[0]['versions'][0]['version'] if e else '')" 2>/dev/null || true
}
ovsx_live_version() {
    curl -s "https://open-vsx.org/api/$PUBLISHER_ID/$EXT_NAME" 2>/dev/null \
        | python3 -c "import json,sys; print(json.load(sys.stdin).get('version',''))" 2>/dev/null || true
}

# ===========================================================================
# Here: push the tag, watch the workflow, install the result.
# ===========================================================================
if [ "${GITHUB_ACTIONS:-}" != "true" ]; then
    command -v gh >/dev/null 2>&1 || { echo "Error: the GitHub CLI (gh) is required to start and watch the release." >&2; exit 1; }

    git fetch --quiet origin main --tags
    SHA="$(git rev-parse HEAD)"
    if ! git merge-base --is-ancestor "$SHA" origin/main; then
        echo "Error: $SHA is not on origin/main. Release only merged commits." >&2
        exit 1
    fi
    if git ls-remote --exit-code --tags origin "refs/tags/$TAG" >/dev/null 2>&1; then
        echo "Error: tag $TAG already exists on origin." >&2
        exit 1
    fi

    echo "Release plan: push $TAG at $SHA; GitHub Actions ($WORKFLOW) tests, builds and publishes."
    if [ $CONFIRM -eq 0 ]; then
        echo "Re-run with --confirm to push the tag."
        exit 0
    fi

    git push --quiet origin "$SHA:refs/tags/$TAG"
    echo "Pushed $TAG. Waiting for its workflow run..."
    RUN_ID=""
    for _ in $(seq 1 30); do
        RUN_ID="$(gh run list --workflow "$WORKFLOW" --event push --commit "$SHA" --json databaseId,headBranch \
            --jq "[.[] | select(.headBranch == \"$TAG\")][0].databaseId // empty" 2>/dev/null || true)"
        [ -n "$RUN_ID" ] && break
        sleep 4
    done
    if [ -z "$RUN_ID" ]; then
        echo "Error: no $WORKFLOW run started for $TAG within 2 minutes; check the Actions tab." >&2
        exit 1
    fi
    echo "Run: $(gh run view "$RUN_ID" --json url --jq .url)"
    if ! gh run watch "$RUN_ID" --exit-status --interval 15 >/dev/null; then
        echo "Error: the release workflow failed:" >&2
        gh run view "$RUN_ID" --log-failed 2>/dev/null | tail -40 >&2 || true
        exit 1
    fi
    echo "Released $EXT_FQN@$VERSION (Marketplace $(marketplace_live_version), Open VSX $(ovsx_live_version))."

    if [ "$NO_INSTALL" -eq 1 ]; then
        echo "Skipping the local install and editor reload (--no-install)."
        exit 0
    fi
    mkdir -p dist
    gh release download "$TAG" --pattern "*.vsix" --dir dist --clobber
    INSTALLED=0
    for CLI in cursor code codium; do
        # Same editor check as scripts/install.sh: a `cursor` on PATH can be the
        # Cursor agent CLI, which cannot install extensions.
        if command -v "$CLI" >/dev/null 2>&1 && "$CLI" --list-extensions >/dev/null 2>&1; then
            echo "  -> $CLI"
            "$CLI" --install-extension "$VSIX" --force
            INSTALLED=$((INSTALLED + 1))
        fi
    done
    if [ "$INSTALLED" -eq 0 ]; then
        echo "Warning: no editor CLI found (tried cursor, code, codium). Skipping local install." >&2
    else
        # Installed to disk != active in a running editor.
        bash "$(dirname "${BASH_SOURCE[0]}")/activate.sh" "$EXT_FQN"
    fi
    exit 0
fi

# ===========================================================================
# CI: the tag's workflow publishes.
# ===========================================================================
if [ "${GITHUB_REF_NAME:-}" != "$TAG" ]; then
    echo "Error: CI publishes only from tag $TAG (this run is for '${GITHUB_REF_NAME:-}')." >&2
    exit 1
fi

# The registries are the source of truth: a registry that already serves the
# version is skipped, so a run re-tried after a partial publish finishes the other.
MARKETPLACE_HAS_VERSION=0
OPEN_VSX_HAS_VERSION=0
if vsce show "$EXT_FQN" --json 2>/dev/null \
    | python3 -c "import json,sys; print('\n'.join(v['version'] for v in json.load(sys.stdin).get('versions',[])))" 2>/dev/null \
    | grep -qx "$VERSION"; then
    echo "$VERSION already on the VS Code Marketplace; skipping it."
    MARKETPLACE_HAS_VERSION=1
fi
if [ "$(ovsx_live_version)" = "$VERSION" ]; then
    echo "$VERSION already on Open VSX; skipping it."
    OPEN_VSX_HAS_VERSION=1
fi
PUBLISH_PLAN="$(registry_publish_plan "$MARKETPLACE_HAS_VERSION" "$OPEN_VSX_HAS_VERSION")"
PUBLISH_VSCE=0
PUBLISH_OVSX=0
printf '%s\n' "$PUBLISH_PLAN" | grep -qx vsce && PUBLISH_VSCE=1
printf '%s\n' "$PUBLISH_PLAN" | grep -qx ovsx && PUBLISH_OVSX=1

if [ $PUBLISH_VSCE -eq 1 ] && [ -z "${VSCE_PAT:-}" ]; then
    echo "Error: the VSCE_PAT repository secret is missing." >&2
    exit 1
fi
if [ $PUBLISH_OVSX -eq 1 ] && [ -z "${OVSX_PAT:-}" ]; then
    echo "Error: the OVSX_PAT repository secret is missing." >&2
    exit 1
fi
if [ $PUBLISH_VSCE -eq 1 ] && ! vsce verify-pat "$PUBLISHER_ID" >/dev/null 2>&1; then
    echo "Error: VSCE_PAT failed verify-pat for $PUBLISHER_ID (expired or wrong scope)." >&2
    exit 1
fi

echo "${DRY}Installing dependencies..."
bun install --silent
(cd ui && bun install --silent)

echo "${DRY}Running tests..."
if [ $CONFIRM -eq 1 ]; then
    bun run test
fi

echo "${DRY}Building $VSIX..."
if [ $CONFIRM -eq 1 ]; then
    bash scripts/build.sh "$VERSION"
fi

if [ $CONFIRM -eq 0 ]; then
    echo "Would publish $VSIX to:$([ $PUBLISH_VSCE -eq 1 ] && echo ' VS Code Marketplace')$([ $PUBLISH_OVSX -eq 1 ] && echo ' Open VSX')"
    exit 0
fi
[ -f "$VSIX" ] || { echo "Error: $VSIX missing after the build." >&2; exit 1; }

# package.json enables the `browser` API proposal (the built-in browser served to agents).
if [ $PUBLISH_VSCE -eq 1 ]; then
    echo "Publishing to the VS Code Marketplace..."
    vsce publish --packagePath "$VSIX" --allow-proposed-apis browser
fi
if [ $PUBLISH_OVSX -eq 1 ]; then
    echo "Publishing to Open VSX..."
    # ovsx gives up on a request after 30 s by default; OVSX_TIMEOUT (ms) is read by ovsx itself.
    OVSX_TIMEOUT="${OVSX_TIMEOUT:-600000}" ovsx publish "$VSIX"
fi

# An accepted upload is not a served version: poll both public APIs.
echo "Confirming $VERSION is live (propagation can lag a few minutes)..."
VSCE_LIVE=0
OVSX_LIVE=0
for _ in $(seq 1 60); do   # 10 minutes at 10 s
    [ "$VSCE_LIVE" -eq 0 ] && [ "$(marketplace_live_version)" = "$VERSION" ] && { VSCE_LIVE=1; echo "  VS Code Marketplace: live ($VERSION)"; }
    [ "$OVSX_LIVE" -eq 0 ] && [ "$(ovsx_live_version)" = "$VERSION" ] && { OVSX_LIVE=1; echo "  Open VSX: live ($VERSION)"; }
    [ "$VSCE_LIVE" -eq 1 ] && [ "$OVSX_LIVE" -eq 1 ] && break
    sleep 10
done
[ "$VSCE_LIVE" -eq 1 ] || { echo "Error: the VS Code Marketplace does not serve $VERSION after 10 minutes." >&2; exit 1; }
[ "$OVSX_LIVE" -eq 1 ] || { echo "Error: Open VSX does not serve $VERSION after 10 minutes." >&2; exit 1; }

# The release page carries the changelog section and the vsix every editor installs from.
NOTES="$(awk -v v="$VERSION" '$0 ~ "^## \\[" v "\\]" {f=1; next} /^## \[/ {f=0} f' CHANGELOG.md)"
if gh release view "$TAG" >/dev/null 2>&1; then
    gh release upload "$TAG" "$VSIX" --clobber
else
    gh release create "$TAG" "$VSIX" --title "$VERSION" --notes "$NOTES" --verify-tag
fi
echo "Released $EXT_FQN@$VERSION"
