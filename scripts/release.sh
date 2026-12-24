#!/bin/bash
#
# Ship swarmify.swarm-ext to the VS Code Marketplace and Open VSX.
#
# GitHub Actions publishes (.github/workflows/release.yml); no laptop or fleet box
# does. VSCE_PAT and OVSX_PAT live in the marketplace-publish environment, which
# admits only release/* branches. Running this needs no secrets, only gh.
#
#   Here:  checks origin/main has a CHANGELOG section for the version and that its
#          package.json says that version, pushes origin/main to release/<version>,
#          and watches that branch's workflow run.
#   In CI: the release/<version> workflow runs this same script, which checks the
#          branch matches package.json, tests, builds, publishes, confirms both
#          registries serve it, and creates the GitHub release v<version>.
#
# <version> is x.y.z, or x.y.z-pre.n for a pre-release: package.json still says
# x.y.z (the Marketplace takes no pre-release suffix) and the vsix is packaged as a
# pre-release, so the next pre-release or stable needs a new x.y.z. A version either
# registry already serves is refused.
#
# Usage:
#   scripts/release.sh <x.y.z[-pre.n]> [--confirm]
#
# Defaults to a dry run. Pass --confirm to push the branch (here) or publish (CI).
# Installing into this machine's editors is separate: scripts/install.sh <x.y.z>.

set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$PROJECT_ROOT/scripts/release-registry-plan.sh"
cd "$PROJECT_ROOT"

VERSION=""
CONFIRM=0

usage() {
    sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//'
    exit "${1:-0}"
}

while [ $# -gt 0 ]; do
    case "$1" in
        --confirm)    CONFIRM=1; shift ;;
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
if ! [[ $VERSION =~ ^[0-9]+\.[0-9]+\.[0-9]+(-pre\.(0|[1-9][0-9]*))?$ ]]; then
    echo "Error: version must be x.y.z or x.y.z-pre.n (got: $VERSION)" >&2
    exit 1
fi
BASE_VERSION="${VERSION%%-pre.*}"
PRE_RELEASE=0
[ "$BASE_VERSION" != "$VERSION" ] && PRE_RELEASE=1

PUBLISHER_ID="swarmify"
EXT_NAME="swarm-ext"
EXT_FQN="${PUBLISHER_ID}.${EXT_NAME}"
VSIX="dist/${EXT_NAME}-${BASE_VERSION}.vsix"
BRANCH="release/${VERSION}"
TAG="v${VERSION}"
WORKFLOW="release.yml"

# A release documents itself and names itself: CHANGELOG.md needs a `## [x.y.z]`
# section and package.json must say x.y.z. Here both are read from origin/main.
check_sources() { # <changelog text> <package.json text>
    if ! printf '%s\n' "$1" | grep -qE "^## \[${BASE_VERSION//./\\.}\]"; then
        echo "Error: no CHANGELOG.md entry for ${BASE_VERSION}." >&2
        echo "       Add a '## [${BASE_VERSION}] - <date>' section before releasing." >&2
        exit 1
    fi
    local pkg_version
    pkg_version="$(printf '%s' "$2" | python3 -c "import json,sys; print(json.load(sys.stdin)['version'])")"
    if [ "$pkg_version" != "$BASE_VERSION" ]; then
        echo "Error: package.json says $pkg_version, so it releases only from release/$pkg_version (or release/$pkg_version-pre.n), not $BRANCH." >&2
        exit 1
    fi
    echo "Changelog entry and package.json version for ${BASE_VERSION}: found."
}

DRY=""
if [ $CONFIRM -eq 0 ]; then
    DRY="[DRY-RUN] "
    echo "${DRY}Nothing will be pushed or published. Pass --confirm to release."
fi

marketplace_has_version() {
    curl -s -X POST "https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery" \
        -H "Content-Type: application/json" \
        -H "Accept: application/json;api-version=3.0-preview.1" \
        -d "{\"filters\":[{\"criteria\":[{\"filterType\":7,\"value\":\"$EXT_FQN\"}]}],\"flags\":402}" 2>/dev/null \
        | python3 -c "import json,sys; d=json.load(sys.stdin); e=d.get('results',[{}])[0].get('extensions',[]); print('\n'.join(v['version'] for v in (e[0]['versions'] if e else [])))" 2>/dev/null \
        | grep -qx "$BASE_VERSION"
}
ovsx_has_version() {
    [ "$(curl -s "https://open-vsx.org/api/$PUBLISHER_ID/$EXT_NAME/$BASE_VERSION" 2>/dev/null \
        | python3 -c "import json,sys; print(json.load(sys.stdin).get('version',''))" 2>/dev/null || true)" = "$BASE_VERSION" ]
}

# ===========================================================================
# Here: push release/<version> from origin/main and watch its workflow.
# ===========================================================================
if [ "${GITHUB_ACTIONS:-}" != "true" ]; then
    command -v gh >/dev/null 2>&1 || { echo "Error: the GitHub CLI (gh) is required to start and watch the release." >&2; exit 1; }

    git fetch --quiet origin main
    SHA="$(git rev-parse origin/main)"
    check_sources "$(git show "$SHA:CHANGELOG.md")" "$(git show "$SHA:package.json")"
    if git ls-remote --exit-code --heads origin "refs/heads/$BRANCH" >/dev/null 2>&1; then
        echo "Error: $BRANCH already exists on origin; its workflow run is the release." >&2
        exit 1
    fi

    if marketplace_has_version || ovsx_has_version; then
        echo "Error: $BASE_VERSION is already published; a release needs a new version in package.json and CHANGELOG.md." >&2
        exit 1
    fi

    echo "Release plan: push origin/main ($SHA) to $BRANCH; GitHub Actions ($WORKFLOW) tests, builds and publishes$([ $PRE_RELEASE -eq 1 ] && echo ' a pre-release')."
    if [ $CONFIRM -eq 0 ]; then
        echo "Re-run with --confirm to push the branch."
        exit 0
    fi

    git push --quiet origin "$SHA:refs/heads/$BRANCH"
    echo "Pushed $BRANCH. Waiting for its workflow run..."
    RUN_ID=""
    for _ in $(seq 1 30); do
        RUN_ID="$(gh run list --workflow "$WORKFLOW" --branch "$BRANCH" --event push --commit "$SHA" \
            --json databaseId --jq '.[0].databaseId // empty' 2>/dev/null || true)"
        [ -n "$RUN_ID" ] && break
        sleep 4
    done
    if [ -z "$RUN_ID" ]; then
        echo "Error: no $WORKFLOW run started for $BRANCH within 2 minutes; check the Actions tab." >&2
        exit 1
    fi
    echo "Run: $(gh run view "$RUN_ID" --json url --jq .url)"
    if ! gh run watch "$RUN_ID" --exit-status --interval 15 >/dev/null; then
        echo "Error: the release workflow failed:" >&2
        gh run view "$RUN_ID" --log-failed 2>/dev/null | tail -40 >&2 || true
        exit 1
    fi
    echo "Released $EXT_FQN@$VERSION. Install it here with scripts/install.sh $BASE_VERSION."
    exit 0
fi

# ===========================================================================
# CI: the release/<version> workflow publishes.
# ===========================================================================
if [ "${GITHUB_REF_NAME:-}" != "$BRANCH" ]; then
    echo "Error: CI publishes $VERSION only from $BRANCH (this run is for '${GITHUB_REF_NAME:-}')." >&2
    exit 1
fi
check_sources "$(cat CHANGELOG.md)" "$(cat package.json)"

# The registries are the source of truth: a registry that already serves the
# version is skipped, so a run re-tried after a partial publish finishes the other.
MARKETPLACE_HAS_VERSION=0
OPEN_VSX_HAS_VERSION=0
if marketplace_has_version; then
    echo "$BASE_VERSION already on the VS Code Marketplace; skipping it."
    MARKETPLACE_HAS_VERSION=1
fi
if ovsx_has_version; then
    echo "$BASE_VERSION already on Open VSX; skipping it."
    OPEN_VSX_HAS_VERSION=1
fi
# Skipping both is a re-run resuming a publish, never a first attempt at a published version.
if [ $MARKETPLACE_HAS_VERSION -eq 1 ] && [ $OPEN_VSX_HAS_VERSION -eq 1 ] && [ "${GITHUB_RUN_ATTEMPT:-1}" = "1" ]; then
    echo "Error: both registries already serve $BASE_VERSION; release a new version." >&2
    exit 1
fi
PUBLISH_PLAN="$(registry_publish_plan "$MARKETPLACE_HAS_VERSION" "$OPEN_VSX_HAS_VERSION")"
PUBLISH_VSCE=0
PUBLISH_OVSX=0
printf '%s\n' "$PUBLISH_PLAN" | grep -qx vsce && PUBLISH_VSCE=1
printf '%s\n' "$PUBLISH_PLAN" | grep -qx ovsx && PUBLISH_OVSX=1

if [ $PUBLISH_VSCE -eq 1 ] && [ -z "${VSCE_PAT:-}" ]; then
    echo "Error: VSCE_PAT is missing from the marketplace-publish environment." >&2
    exit 1
fi
if [ $PUBLISH_OVSX -eq 1 ] && [ -z "${OVSX_PAT:-}" ]; then
    echo "Error: OVSX_PAT is missing from the marketplace-publish environment." >&2
    exit 1
fi
if [ $PUBLISH_VSCE -eq 1 ] && ! vsce verify-pat "$PUBLISHER_ID" >/dev/null 2>&1; then
    echo "Error: VSCE_PAT failed verify-pat for $PUBLISHER_ID (expired or wrong scope)." >&2
    exit 1
fi

echo "${DRY}Installing dependencies..."
bun install --frozen-lockfile --silent
(cd ui && bun install --frozen-lockfile --silent)

echo "${DRY}Running tests..."
if [ $CONFIRM -eq 1 ]; then
    bun run test
fi

PRE_FLAG=()
[ $PRE_RELEASE -eq 1 ] && PRE_FLAG=(--pre-release)

echo "${DRY}Building $VSIX$([ $PRE_RELEASE -eq 1 ] && echo ' (packaged as a pre-release)')..."
if [ $CONFIRM -eq 1 ]; then
    bash scripts/build.sh "$BASE_VERSION" "${PRE_FLAG[@]}"
fi

if [ $CONFIRM -eq 0 ]; then
    echo "Would publish $VSIX$([ $PRE_RELEASE -eq 1 ] && echo ' as a pre-release') to:$([ $PUBLISH_VSCE -eq 1 ] && echo ' VS Code Marketplace')$([ $PUBLISH_OVSX -eq 1 ] && echo ' Open VSX')"
    exit 0
fi
[ -f "$VSIX" ] || { echo "Error: $VSIX missing after the build." >&2; exit 1; }

# package.json enables the `browser` API proposal (the built-in browser served to agents).
if [ $PUBLISH_VSCE -eq 1 ]; then
    echo "Publishing to the VS Code Marketplace..."
    vsce publish --packagePath "$VSIX" --allow-proposed-apis browser "${PRE_FLAG[@]}"
fi
if [ $PUBLISH_OVSX -eq 1 ]; then
    echo "Publishing to Open VSX..."
    # ovsx gives up on a request after 30 s by default; OVSX_TIMEOUT (ms) is read by ovsx itself.
    # It ignores --pre-release for a vsix and reads it from the package build.sh marked.
    OVSX_TIMEOUT="${OVSX_TIMEOUT:-600000}" ovsx publish "$VSIX"
fi

# An accepted upload is not a served version: poll both public APIs.
echo "Confirming $BASE_VERSION is live (propagation can lag a few minutes)..."
VSCE_LIVE=0
OVSX_LIVE=0
for _ in $(seq 1 60); do   # 10 minutes at 10 s
    [ "$VSCE_LIVE" -eq 0 ] && marketplace_has_version && { VSCE_LIVE=1; echo "  VS Code Marketplace: live ($BASE_VERSION)"; }
    [ "$OVSX_LIVE" -eq 0 ] && ovsx_has_version && { OVSX_LIVE=1; echo "  Open VSX: live ($BASE_VERSION)"; }
    [ "$VSCE_LIVE" -eq 1 ] && [ "$OVSX_LIVE" -eq 1 ] && break
    sleep 10
done
[ "$VSCE_LIVE" -eq 1 ] || { echo "Error: the VS Code Marketplace does not serve $BASE_VERSION after 10 minutes." >&2; exit 1; }
[ "$OVSX_LIVE" -eq 1 ] || { echo "Error: Open VSX does not serve $BASE_VERSION after 10 minutes." >&2; exit 1; }

# The release page carries the changelog section and the vsix; gh creates the tag at this commit.
NOTES="$(awk -v v="$BASE_VERSION" '$0 ~ "^## \\[" v "\\]" {f=1; next} /^## \[/ {f=0} f' CHANGELOG.md)"
if gh release view "$TAG" >/dev/null 2>&1; then
    gh release upload "$TAG" "$VSIX" --clobber
else
    KIND=(--latest)
    [ $PRE_RELEASE -eq 1 ] && KIND=(--prerelease)
    gh release create "$TAG" "$VSIX" --target "$GITHUB_SHA" --title "$VERSION" --notes "$NOTES" "${KIND[@]}"
fi
echo "Released $EXT_FQN@$VERSION"
