# Developing AGI EXT

The contributor guide. The user-facing listing is the repository README.

The extension is a presentation layer. agents-cli owns every fact and every
mechanism; the extension renders one `agents feed watch --json` stream and turns each
gesture into exactly one CLI verb. That is the whole architecture rule.

Published on the Marketplace and Open VSX as `swarmify.swarm-ext` (display name "Agents").
The publisher and name are frozen: changing either orphans the listing and breaks the
`swarm-ext://` URI authority the CLI emits.

## Docs

- [docs/PRD.md](PRD.md) ([rendered](PRD.html)): what the extension must do and
  how each user journey should feel.
- [docs/ARCH.md](ARCH.md) ([rendered](ARCH.html)): how it works, the measured
  module graph, known debt, and the direction.
- [docs/reference.html](reference.html) ([JSON](reference.json)): every command,
  setting, keybinding, menu item and view in `package.json`, and every exported UI component
  under `ui/` with its props and the pane that shows it. Generated; never edit by hand.
- [AGENTS.md](../AGENTS.md): the contract for coding agents working in this repo.
- [CHANGELOG.md](../CHANGELOG.md): every released version; `scripts/release.sh` requires a
  section for the version it publishes.

Re-render the docs after editing with `docs/render.sh` (needs `artifacts` on PATH).
Regenerate the reference with `bun scripts/gen-docs.ts` after changing `package.json`
`contributes` or a component under `ui/`; `scripts/build.sh` and `bun run test` fail while
it is stale.

## Layout

```
src/core       pure presentation logic, no vscode import (launch composition, store, models)
src/monitor    elected stream leader, demand gate, cross-window broadcast
src/vscode     commands, terminals, sidebar, webview bridge, URI handler
src/shared     code shared by the sidebar and Project panel (session cards, state words)
ui/editor      Reader: Markdown editor and HTML viewer
assets/ icons/ extension artwork and the file-icon theme
scripts/       build.sh, install.sh, release.sh: the only entry points
```

## Develop

```bash
bun install
bun run compile:ext          # typecheck + bundle the extension host
bun test --timeout 30000     # the suite; ui/ tests also run from ui/ with `bun test`
bun run lint:dead            # knip; scripts/build.sh runs it before compile
scripts/install.sh           # build a VSIX and install it into the local editor
```

Requires Bun, Node, and an installed `agents` CLI on PATH (the extension reads everything
through it). Tests sit beside their source and exercise real command boundaries; the only
sanctioned double is `src/testing/vscodeDouble.ts`. Agent-integration tests
(`bun run test:agent-integration`) need the `agents` binary and hit it for real.

## Release

```bash
scripts/build.sh <x.y.z>                     # packaged .vsix in dist/, version stamp restored on exit
scripts/release.sh <x.y.z>                   # dry run
scripts/release.sh <x.y.z> --confirm         # push release/<x.y.z> from origin/main; Actions publishes
scripts/release.sh <x.y.z>-pre.<n> --confirm # same, as a pre-release on both registries
scripts/install.sh <x.y.z>                   # separately: build and install into this machine's editors
```

A release needs no secrets on your machine, only `gh` with push access. `release.sh` refuses a
version unless origin/main has a `CHANGELOG.md` section for it and its `package.json` says it, then
pushes origin/main to `release/<version>` and watches `.github/workflows/release.yml`. That workflow
checks the branch matches `package.json`, tests, builds, publishes to the VS Code Marketplace and
Open VSX with `VSCE_PAT` and `OVSX_PAT` from the `marketplace-publish` GitHub environment (its
deployment-branch rule admits only `release/*`), and creates the GitHub release `v<version>`. A
pre-release publishes `package.json`'s `x.y.z` packaged with `--pre-release`, since the Marketplace
takes no pre-release suffix, so the next pre-release or stable needs a new `x.y.z`: a version either
registry already serves is refused. Never hand-roll
`vsce publish` or `ovsx publish`.

## License

MIT
