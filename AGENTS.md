# AGI EXT

The VS Code / VSCodium extension for agents-cli. This repo is ONLY the extension: the CLI,
daemon, session index, and every mechanism live in agi-cli. The extension is a presentation
layer over one `agents feed watch --json` stream; every user action leaves it as exactly one
CLI verb. Product requirements: `docs/PRD.md`. Architecture, module graph, debt: `docs/ARCH.md`.

> Publisher identity is FROZEN: `publisher: swarmify`, `name: swarm-ext` in `package.json`.
> `swarmify.swarm-ext` is the authority in the `swarm-ext://` URI the CLI emits.

## Core concepts

- **Session**: a harness conversation the CLI indexes, identified by its canonical CLI id.
  A tab has an extension-local terminal id (`CL-<ts>-<n>`) until the stream reveals the session.
- **Stream row** (`SessionWatchRow`): the CLI's projection of one session (phase, label, host,
  request, timeline, files, goal, checklist). Every fact on screen comes from a row.
- **Attention / needs-you**: the CLI's open attention items with the harness's own choices.
  The extension never classifies; membership is `attention.state === 'open'`.
- **Leader and followers**: one elected editor window owns the stream child and broadcasts it
  over a Unix socket; other windows follow. The child exists only while some window demands it.
- **Presentation store**: each window's projection of the stream (rows, attention, activity,
  per-scope reset state). Selectors derive views; it holds no lifecycle logic.
- **Terminal identity**: the registry binds a `vscode.Terminal` to its session from stream
  facts; two live claims on one terminal are ambiguous until the stream removes one, unless
  only one is proven (a recorded `launchId`, or another machine's session naming this desktop's
  terminal): it beats a local row that only echoes the tab's persisted id or a cwd match
  (`terminalSessionMap`). OpenCode's local `opencode session list` diff runs only for a
  launch with no `--device` (`launchesHere`).
- **One-shot verbs**: launch, resume, fork, stop, answer are each one
  `agents …` command, run once per gesture. The CLI daemon is the only scheduler.

## Layout

```
src/core     pure presentation logic, no vscode import
src/monitor  stream leader, demand gate, broadcast, readiness (debt)
src/vscode   commands, terminals, the two sidebars, URI handler
src/shared   pure session presentation the sidebars' webview scripts reuse, e.g. sessionCards.ts
ui/editor    Reader custom editors (React)
scripts/     build.sh / install.sh / release.sh: the only entry points
```

## Entry points

`bun test --timeout 30000` (suite; ui/ from `ui/`) · `bun run lint:dead` (knip, wired into
`scripts/build.sh`) · `bun scripts/gen-docs.ts` (regenerates `docs/reference.{html,json}`
from `package.json` and `ui/`; `--check`, run by `scripts/build.sh` and the suite, fails while
they are stale) · `scripts/build.sh <ver>` (VSIX) · `scripts/install.sh` (local) ·
`scripts/release.sh <ver> --confirm` (Marketplace + Open VSX; routes to the box holding the
`vs-marketplace` secrets; needs a CHANGELOG section). Never hand-roll `vsce`/`ovsx publish`.

## Invariants (source of truth in the file named)

- Exactly one `agents feed watch --json` child per machine, spawned by the leader only while
  a window demands it: `MonitorHost` in `src/monitor/host.ts`, `SessionStreamDemand` in
  `src/monitor/sessionDemand.ts` (enforced: `host.demand.test.ts`). The always-on version cost
  31% CPU and leaked ssh fan-out; a side-channel fetch caused the 2026-08-25 CPU incident.
- A reset replaces a scope; an event applies only if its sequence is newer; `hasSeenReset` is
  per scope: `SessionPresentationStore.apply` in `src/core/sessionPresentationStore.ts`.
- A missing field goes onto the CLI's `SessionWatchRow`, never into a client fetch, transcript
  read, or lazy enrich. The Project panel and the overview (`src/vscode/projectPanel.vscode.ts`) render synchronously
  from the store and honestly show "Waiting for the session stream…" or the CLI's
  `unavailable` reason; it never fakes an empty card. One named exception: clicking an artifact the row
  names for a remote session copies that one file into
  `~/.agents/.cache/remote-artifacts/<device>/` with one `agents ssh <device> --argv`
  call (`localArtifactUri`); any other path, or one that leaves that folder, is refused.
  The Project panel opens an artifact through the same path: `openListedArtifact`
  (`src/vscode/sessionCardActions.ts`) finds the row by session id AND host and copies only
  an artifact that row lists. Nothing loads on selection.
  A third: a ticket row in the Project panel's Issues tab peeks at the description the Issues
  read already carried (`renderTicketPeek`, `src/core/ticketPeek.ts`) and its ↗ opens the
  Linear page as a tab; neither reads anything. Assignee and PR author pictures are each
  downloaded once into `~/.agents/.cache/avatars/` and drawn from there (`AvatarCache`,
  `src/core/avatarCache.ts`); a picture not there yet is initials, never a remote `src`. A ticket tile for a ticket that read does not
  hold reads that one ticket with `linear tasks <ID> --json`
  (`ProjectPanelController.openTicketPage`) for its page, on the click only, never on a timer.
  Comments live on the Linear page; the extension has no comment box. Every `linear` call
  (`runLinear`) sets `LINEAR_PROFILE` to the project's `linear.profile` (`default` when it has
  none) and names the Linear project by id (`--project <id>`), so no folder picks the workspace.
  A fourth: the milestone Issues lists and today's ☀ come from one `linear goals --json` read
  when the panel shows (at most once a minute) or on Refresh (`ProjectView.loadGoals`); never
  per tab or per click.
  A fifth: merging a PR reads that one PR (`agents projects prs <name> --json --repo R
  --number N`) on the click for its head commit and whether you may bypass protection
  (`src/vscode/prMerge.vscode.ts`). A Review row's Merge is a click on its ready ring with the Settings
  method after the ring drains for 5 s in the page (`mergeNow`; a PR row ends in one ring that carries its verdict, with no state word on the row, owner 2026-10-27 12:07 PM), and only at the head commit the list read; the sidebar's Merge ▾ reads again after its
  dialog (`mergeWithMenu`); `--admin` only after its own warning dialog. Review's per-repository
  read also runs when Sessions shows, in the panel or on Home, at most once a minute
  (`warmPrs`), so a card's PR chips carry their word and a Ready one Review's own ring
  (`mergeRing`, `prFacts`, the Made row in `src/core/madeRow.ts`); after a merge it reads again.
  A sixth: ticket tiles show the title and state a Linear read in this window already returned
  (`src/core/ticketFaces.ts`); the Issues read (`linear tasks --project <id> --json`)
  also runs when Sessions shows, under the same once-a-minute cache. A tile never reads Linear.
  A seventh: the Project panel's project menu is one `agents projects list --json` and one
  `linear projects --json` read when it opens: every live Linear project through the agents
  project that links it, then agents projects whose link is missing or gone (`projectMenu`);
  detection only checks a row, and the pick is remembered per workspace (the list is
  reread at most once a minute in `src/vscode/projectRegistry.vscode.ts`, a stale list answering at
  once while it rereads, so no draw or click waits on it; it also
  feeds the repository-path stopgap when Sessions or the resume picker first draws); Review reads `agents projects prs list <name> --json --repo <r>` per repository in
  parallel, drawn as each answers.
  The reply box's mic (and the Lead's, which reuses it) is the one place the extension runs
  tools that are not the CLI: on the click, `ffmpeg` records the default microphone and `whisper-cli` transcribes on this machine
  (`src/vscode/dictation.vscode.ts`); nothing is sent anywhere.
  A request's pasted images, and a screenshot path in your own message on the overview's
  timeline (`pastedImage`, drawn as its thumbnail by `withPastedImages`), are looked up by file
  name in this machine's `~/.agents/.history/attachments/`, where the CLI saved them.
  An eighth: Settings > Devices is one `agents devices list --json` read when Settings shows
  (at most once a minute), on Refresh, and after a checkbox or star; each checkbox or star is
  one `agents devices enable|disable` or `agents devices config <name> auto-launch.preferred`
  argv (`deviceSettingArgv`, `src/core/panelSettings.ts`). It draws the CLI's `autoSkip`; it
  never decides placement.
  A ninth: Close Terminal With Recap finds the transcript with one `sessions <id> --json` read
  when the command runs (`transcriptPathOf`, `src/vscode/recap.vscode.ts`), so it works while
  no view demands the stream; the extension reads no transcript itself.
  A tenth: Home's Pinned and Recent pages (`HomePages`, `src/vscode/pages.vscode.ts`) call no
  CLI. Recent is the built-in browser's history, read-only from VSCodium's own `state.vscdb` beside
  this extension's global storage with the runtime's `node:sqlite`, at most once a minute when
  Home draws; a pin without an icon fetches the page and its icon once, when it is pinned
  (`resolvePageIcon`); and a page opens only through `workbench.action.browser.open`
  (`browserOpenArgs`, `src/core/pages.ts`). The Pages tab (⌘⇧B, `PagesPanel`) shows the same pins
  and history full-size, with rename and drag to reorder, one site's pins drawn as one stack, a folder that drops open under its tile, each small icon on the tile opening its own page (`stackPins`, derived each draw, never stored; a stack's move is one `move` of its urls), and Enter in its filter opening the first pinned page a word starts before Recent; the pages starred with the browser's own ☆ show after the pins, read-only from the window's workspace `state.vscdb` (`workbench.browser.favorites`, so per folder) when Recent is read, and a rename or move stores them in their shown order (`pinStarred`); Home's box shows stored pins only; both read the same `pages.pins` (owner, 2026-12-07).
  An eleventh: the built-in browser served to agents (`src/vscode/editorBrowser.vscode.ts`) calls
  no CLI. Once `argv.json` enables the `browser` API proposal (Agents: Let Agents Use the
  Built-in Browser, the one command that writes it), each window serves a loopback CDP
  WebSocket and writes `$AGENTS_HOME/browser/run/editors/<id>.json` (0600; port and token),
  which browser-cli lists as a profile; every agent action still goes through `browser`. A
  connection opens a background blank tab to start its session and closes it once the agent
  opens its own; VS Code shows the session only the tabs created through it. The file format
  is shared with browser-cli's `editor-discovery.ts` (`src/core/editorBrowser.ts`). The
  command's modal dialogs answer that click (done, quit to apply, or why it refused); the
  window shows nothing on its own.
  A twelfth: the page panel (`src/vscode/pagePanel.vscode.ts`) calls no CLI and reads nothing
  but the one URL it keeps in workspaceState (`agents.pagePanel.open`), so after a restart it
  closes the tab it left and shows that page again in the current placement (`adoptLeftover`).
  It is one built-in browser tab right of the front agent tab (`agents.links.tabs` `beside`, the
  default) or below it (`below`: a group `workbench.action.newGroupBelow` makes from the
  agent's, closed with the page), opened with `openBrowserTab` (`preserveFocus`), or floating
  over it (`floating`), showing a page that tab's own link or any card of its session opened
  (the overview, listed, Home or ⌘K: the page's `sessionId`, resolved by
  `cardPageOwner`); each agent tab's pages, and those of a session with no tab here, are
  `PagePanelState` (`src/core/pagePanel.ts`), in this window's memory only. It
  follows the front tab (`onDidChangeFrontTab`) and, beside or below, never takes focus.
  Floating is the editor's modal editor, reached only through `_workbench.open` with group -4
  and a `vscode-browser:` resource, since `openBrowserTab` takes no such column; the overlay
  holds focus and blocks clicks around it, Esc, its ✕ or ⌘; closes it (hiding), and the agent
  gets focus back (`refocusAgent`). ⌘\ or the overlay header's split button (`agents.pagePanel.split`, in `modalEditor/editorTitle`) moves the agent's own tab into the overlay, left of its page (`splitPagePanel`; owner, 2026-12-14: "I want the split to be shown inside the floating window"): VSCodium sends any editor but a page out of the overlay while `workbench.editor.useModal` is `some`, so it reads `all` for the two `moveActiveEditor` moves and goes back to the viewer's value (`withEveryEditorFloating`); a flip opens into the page's group by its column. The overlay closes every editor in it, so the panel's own closes move both back with `workbench.action.moveModalEditorToMain` first (`closeTab`); its ✕ or a click beside it closes the agent's tab and ends its agent, which no extension can stop. The viewer's value waits in workspaceState (`agents.pagePanel.useModalWas`) until it is back, so this window's next activation restores it after a crash (`restoreModal`); a half-done move moves the agent back, and another agent's page ends the split (`unsplit`). ⌘' over a page, or the overlay header's speech bubble (`agents.pagePanel.message`), asks for a message to the agent that made it (`messagePageAgent`; owner, 2026-12-14: "when it's looking at the artifact, he can also say something to the Agents"): its tab here gets it through `deliverReply` without coming forward (that would close the overlay), a session with no tab here through one `agents send --channel session`; nothing moves. A link the floating page opens in a new tab closes the overlay and lands behind the agent (VSCodium 1.135), so a tab the panel did not open that appears within 1.5 s of a viewer-closed floating page, in either order, joins that agent's pages and floats in its place (`followFromFloat`, `adoptFromFloat`). The overlay draws no tabs (VSCodium shows them only under
  `workbench.editor.useModal: all`, which floats every file too), so ⌥L lists the front agent's
  pages in a quick pick by the titles the browser reported, then under "Made by this agent" the rest of its Made row, each opening as its chip does (`pickPage`). The overlay's last page is closed with the overlay
  (`workbench.action.closeModalEditor`): disposing it through `BrowserTab.close` makes the editor
  track a copy of it at once that nothing can close. After a reload a floating page waits for ⌘;. Esc hides it only while
  the page has focus, since Esc in an agent tab interrupts the agent; ⌘; (Ctrl+Alt+;, never
  Ctrl+D, which is end-of-input in a terminal) toggles it (owner, 2026-12-11: ⌘L stays the page's address bar, as in a browser); ⌘S stays the AGI panel's hide.
  With none of the agent's pages opened yet, ⌘; opens the first chip of its Made row, its newest
  page or Rush share, else its newest PR (`madeOf` in `src/vscode/projectPanel.vscode.ts`, through `setMadeOf`; owner, 2026-12-12 2:02 AM: "the
  latest artifact should just open"); with neither, the status bar says "Nothing to show yet".
  ⌘D shows and hides the panel on the window's right (the side bar when
  `workbench.sideBar.location` is right, else the secondary bar), whatever it holds, wherever the
  Overview is (owner, 2026-12-14 8:30 AM: "the command d should be the right side panel"); a
  text editor keeps ⌘D as add-next-match. Guard: `src/core/pageFocus.test.ts`.
- The panel's pages patch their content in place on every update (`patchChildren`, `PATCH_SCRIPT`
  in `src/shared/sessionCards.ts`); the overview card's reply box and, under Settings > What it made › Previews, its Made shelf are `data-keep` (a patch updates their
  attributes, never what is drawn inside); both reply boxes are
  `replyBoxHtml`/`REPLY_SCRIPT` (`src/shared/replyBox.ts`) sending through `deliverReply`; reassigning `root.innerHTML`
  per update made it jitter and erased what the owner was typing. A reused node keeps its
  listeners, so bindings go through `bindOnce` and read their data-* values on click.
  A card carries `data-key` (pairs it with its own node) and `data-h` (an unchanged hash is
  not patched); every thumbnail is `<img data-thumb>` filled from `THUMB_SCRIPT`'s 480 px
  cache, never a full-size `src` (the flicker in the 2026-10-13 video;
  `sessionCards.patch.test.ts` runs the real patch in happy-dom).
- Home (⌘⇧K, Agents: Home, `ProjectPanelController.openBoard`; owner, 2026-12-04: "one page that
  shows the things") is a second `ProjectView` in board mode drawing into an editor tab named
  Home: the same `renderSessions` cards as a grid, the same page script and
  message handler, one page with no view switch; a card there carries its last
  three steps under its question (`lastSteps`). One click on a live card goes to the session as
  ↗ does (`goToSession`; owner, 2026-11-27 9:46 AM: "I have to click twice"); the card the
  pointer rests on is the overview's card in place of the front tab's
  (`ProjectPanelController.peek`, `SessionListOptions.peek`), and no tab comes forward until a
  click; leaving the page or hiding the tab gives the overview back to the front tab. The
  Project panel's list peeks the same way (owner, 2026-12-19). With the overview in the right
  sidebar it keeps the peek when the pointer leaves so it can reach it; with the overview atop the
  list, leaving the panel or resting on neither a card nor the overview for 400 ms gives the overview
  back to the front tab (owner, 2026-12-30), unless it is in use: dictating into it, its reply
  box focused (until a reply is sent from it), or a control in it reached by keyboard; once that
  ends with the pointer outside (focus leaves, a reply is sent, dictation stops, the window loses
  focus), the peek ends. A front-tab change,
  `data-unpeek` or hiding the sidebar ends it either way. Settings › Hover a card (`cards.hover`, on `.lbar` as `data-hover`) decides: Auto
  peeks wherever the overview can be seen (the right sidebar, as the host's `overviewShown` says, or
  the pin atop the list) and otherwise grows the card in place (`.gx`, `.gopen`); the pin atop the
  list draws the peek through the same `overviewCard` as the right sidebar and holds its height
  (`--fc-h`) until the host has drawn the preview and then the front tab again, and the list itself
  never follows a peek; a card crossed on the way up to that pin waits 160 ms; a pin scrolled out of
  sight counts as unseen (`onScreen`). A grown card is tracked by key and place, since a starred
  card is listed twice, and the filter ignores its hidden lines (`seenText`). Hover speed
  (`cards.hoverSpeed`, `data-hover-wait`) is Instant or 0.3 s (owner, 2026-12-24). The Lead's
  open of a session with no tab here peeks the same way (`show`, from `lead`) and a front-tab change ends
  it; with the overview pinned at the top it opens Home (⌘⇧K) and selects the card there, since the sidebar lists only this window's agents. Its
  Needs you lane (`needsYouLane`) holds your move and every idle row whose `turnVerdict` stopped
  short (`stoppedShortOf`, `src/shared/sessionState.ts`); a lane card answers with the ask's one
  `agents feed answer`, or for a stop types into its tab here through `deliverReply`; it has no
  other send path. Its peek (the header icon, or Space) draws only the card's `data-peek`
  (`peekFacts`), never a read; Columns and the lane's fold live in the webview's own state. In
  Grid each column scrolls on its own (Needs you and the rail are sticky and scroll inside
  themselves; owner, 2026-12-04). Every panel folds to its header line with − (`railBox`; which
  ones live in the page's own state, `railFolded`, put back after every patch), and a right-column
  box hides from its header's eye, one `home.<box>` setting (`homePanels`, Settings > Pull
  requests, pages and more brings it back). Its right rail (`renderRail`) holds Pages: the built-in
  browser's open tabs from `vscode.window.browserTabs` (`openBrowserPages`, `src/vscode/pages.vscode.ts`; null, with a
  hint, where the `browser` proposal is off), then Pinned and Recent (`HomePages`); the newest
  six artifact tiles (pages, the shared pages on the row's `sharedLinks`, images and documents; never a PR,
  owner 2026-12-04), All showing the rest in place; Review, the open PRs `warmPrs` last read
  (`prFacts`), a Ready one with its merge ring; and Issues, the tickets the Issues read holds.
  Review and Issues draw nothing until their read returns, and their All opens the panel's tab.
  An open page's click fronts that tab through `workbench.action.browser.open`
  (`frontOpenPage`), and the browser's tab events redraw the tab. It reads nothing else. Its stream demand is its own
  (`setProjectSessionsVisible(…, 'board')`). When the viewer opened each PR and page from a
  Made row lives in `globalState` (`agents.made.opened`, newest 3000), with the first run's
  time as the line before which nothing counts as new (`agents.made.since`).
- Settings > Overview places the overview "In the right sidebar" (default) or "At the top of the
  AGI panel": then the front tab's card is pinned above the session list, hugging its content
  with its timeline capped until its grip sets a height for this window's panel (`fcH` in the
  webview's state; the history takes what is left, scrolling; a saved height never outgrows a
  shorter panel; a double-click fits it again; owner, 2026-12-14 4:19 AM: "I should be able to
  resize it"), and the context key `agents.overviewTop` hides the sidebar view
  (`syncOverviewPlace`, set at activation and on every change, before any view draws; owner,
  2026-12-11 8:22 PM: "easy to bring this preview back to the top"). An editor that still shows
  the sidebar view then gets one line saying where the card is, never the card a second time
  (owner, 2026-12-14 2:25 AM: "it shows twice").
  The view is ⇅'s menu alone and grouping is Settings > Session list > Group alone; the list has
  no row of switches (owner, 2026-12-19: "I don't change views very often"). The Overview's
  card leads with one row (`overviewNav`): ‹ is a swipe back, Next a swipe forward (the same
  `swipe` message, `data-step`), named with the tab Next Agent That Needs You picks and why, then
  how many other tabs are blocked or ask; a Sessions-tab hover preview has none. A listed card never spends a
  row on its machine alone: the age's hover names it (owner, 2026-12-11 8:49 PM).
- The overview is the right sidebar's one view (`agentsPanel.terminal`, named Overview; owner,
  2026-12-11 4:30 AM: "move it to the right ... have the tabs on the left side"): a third
  `ProjectView` (kind `overview`) drawing `renderOverview`, the front tab's card at the sidebar's
  full height with its recap, timeline, what it made and reply box, and nothing else; it
  replaced the Active Session sidebar. The Sessions list pins no card above itself. Settings >
  Activity bar on the overview (off by default, owner 2026-12-11 4:30 AM) draws the session's
  tool calls over time above the steps (`renderActivityBar`, `src/core/activityBar.ts`). A
  Project panel session click selects it (`setSubjectFromProject`,
  `src/vscode/sessionSubject.vscode.ts`), brings the tab this window binds to the session
  forward wherever its agent runs (`select`; Settings > Card click "Only show it" keeps it; ⌘K
  always fronts it), and a click spawns or resumes nothing. ⌘K is the Project panel's own overlay
  (`ProjectView.openPalette`, `renderPalette`): sessions only, from the store's rows, live and
  ended, listing only those started in this window's workspace folders (`inThisWindow`); a match
  in any other window collapses into one "N matches in other windows" line that opens in place
  (owner, 2026-12-10); it reads nothing, and its thumbnails are the request's pasted
  images looked up as above. Its Enter is a card's gesture made explicit (`paletteGo`, the
  approved prototype's kpick): a tab here comes forward, a live session elsewhere comes
  forward where it runs as its ↗ does, and only an ended one resumes, as its ▶ does; one that
  nothing here can bring forward (Ghostty or a terminal agents-cli sees no tab for) opens in
  place with its question to answer (`paletteReach`). A row carries no tab number and no
  device, and its age in one unit (owner, 2026-11-04 9:49 PM); every PR, page and image it made
  in one strip that scrolls sideways, a page by the title the row carries, and it is found by
  those titles and paths, by a PR or ticket number in any form (`282`, `#282`, `pr 282`,
  `PHNX-4714`), a PR's title, its agent by any name (`opencode`, `open code`, `agy`), model, topic,
  project and account, and by a state word (`asks`, `running`, `idle`; `paletteWords`, `paletteMatch`),
  ranked title, then a page it made, then a PR, then any row word, then what was said (owner,
  2026-12-14); with nothing typed only a live favorite leads (`paletteOrder`), and a typed word
  with no match here lists the other windows' matches at once;
  the match is marked in place in yellow as a browser's find does, never explained on a line of
  its own, and a match in text the row does not show becomes its second line (owner,
  2026-12-10); the app it runs in is that app's
  icon under the agent's logo, its name only on hover (owner, 2026-11-05 3:24 AM); a word
  one edit away matches only after every direct match, under "Close matches" (`PALETTE_FUZZY`). A session
  whose agent the CLI sees running (`pidAlive`) with no tab on this machine is never resumed:
  `resumeSessionTab` says where it runs and starts nothing (`runningUnshown`), since `agents run
  --resume` would start a second agent on it (owner video, 2026-10-19). The two exceptions
  (`rejoinable`): an agent you sent to the background (⌘B, `presence` background; its
  card stays in its project's group marked ☁ in the star's slot, `sentToBackground`, `data-rejoin`) and a tab agents-cli reports gone
  (`observerTerminals[].connection.state === 'dropped'` on this machine's entry). Its card's
  click, ▶, ⌘K's Enter and (for gone tabs) a section's Reopen all open a tab
  running `agents ps focus <id>` (`rejoinSpawnRequest`, `src/core/spawn.ts`), which joins that
  agent. The tab opens in the window you clicked, in the session's folder when it is on this machine, and names
  one of that window's folders as its project, so a session started outside the window still opens. One that had finished is parked: no process, `presence` parked on its history row. Its
  card keeps the ☁ in its project's group, or under Background when it started outside this window's folders, never in the hidden Ended, and ⌘K does not grey it (`sessionPlace`; owner, 2026-12-14), and its click opens a tab running the
  history row's `recovery`, `agents ps focus <id>`, which recovers it on its machine (a hex id only; OpenCode and Kimi ids resume the usual way). A tab reconnecting or gone is a glyph before the machine (`tabConnectionOf`), never a
  row or a button (owner, 2026-12-03). No per-selection fetch. A plain shell in
  front clears the subject, so the sidebar names the shell (`followFrontTerminal`).
- Launch composition lives in `buildAgentLaunchCommand` (`src/core/agents.ts`),
  `harnessLaunchRegistrations` and `buildTabLaunchCommand` (`src/core/launchTarget.ts`); no
  other code builds an `agents run` launch or starts a harness binary. A relaunch (Clear) stays
  on its tab's machine. `--cwd` is the exact open
  workspace, emitted once for every variant except Pick Project, which emits `--project`;
  the `harness@` account picker never combines with `--strategy` or a pinned version; the
  extension never scores devices or accounts and never resolves a target through
  `agents projects view <cwd>`.
- The front tab and every tab number come from `src/vscode/frontTab.vscode.ts`: both tab
  events feed `onDidChangeFrontTab`, and a tab maps to its terminal by identity
  (`assignTabs`, `src/core/tabIndex.ts`), never by label alone.
- A session has one name, `streamTitle` (`src/core/projectPanel.ts`), on its tab, the
  status bar, the overview and the resume picker. The extension generates no
  title and reports none back to the CLI; Rename Session and a click on a card's title (the
  overview's included) type Claude's own `/rename` (`renameSession`, `src/vscode/sessionReply.ts`); no other
  harness's title is editable.
  A card draws the row's `title` as it comes (`cardTitle`; final since agents-cli 1.23.31),
  never a prompt or request headline, a fork icon for a `forkOf` row; an editor tab shows at most 34
  characters of the name (`capTabName`).
- What a card says is computed once and every surface reads it: a PR's word is `prVerdict`
  (`src/core/prStatus.ts`), except a PR Review's list holds, which says what its ring says
  (`prFacts` from Review's `prState`, so a chip's Ready is exactly when its ring merges; GitHub's `blocked` with nothing failing is `waiting`: Waiting on checks, or Needs review, plain per C7, or Changes requested, red; owner, 2026-12-12 3:07 AM); a state's dot color `STATE_TONE` and the time words are in
  `src/shared/sessionState.ts`; the theme tokens and `.card` (`RUSH_THEME_CSS`), the escaper
  and the GitHub and Linear marks are in `src/shared/sessionCards.ts`; harness logos come from
  `harnessLogoCss`. A webview script reuses a host function by interpolating it
  (`${relTime}`), never a copy.
- Every agent tab is created by `openTrackedTab` (`src/vscode/extension.ts`): env, icon,
  registry facts, readiness and a 10 s bounded pid wait in one place; the only other
  `createTerminal` is the agents-cli installer. A tab the editor opened is registered by
  `terminals.adopt` (`src/vscode/terminals.vscode.ts`), on activation and after it. A prompt
  goes into a TUI only through `submitToTui` (`src/vscode/sessionReply.ts`; typed, then `\r`
  as its own keystroke). The extension types text it was not given by a gesture only when
  agents-cli puts it on the session's row (`delivery`, from `agents feed answer` or
  `agents send`): the window whose registry binds that session types it once, within 15 s
  of when it was written (`typeTabDeliveries` in `src/vscode/extension.ts`, `DeliveryGate`
  in `src/core/tabDelivery.ts`; deliveries to one tab go in order), even into a prompt you
  have half-typed there, since each one is your own Send; agents-cli decides and confirms by
  the agent's next prompt.
  There is no `/inject` URI.
- Terminal rebind runs only on pushed reset/row facts, scoped to observer device and host;
  start time is not ownership; a `previous: true` row cannot reclaim a tab
  (`src/vscode/terminals.vscode.ts`, `src/core/remoteSessions.ts`).
- The Lead is agents-cli's process; the extension is a thin client (`src/core/lead.ts`,
  `src/vscode/lead.vscode.ts`, and the Project panel's ✳ Lead tab drawn by `renderLeadTab` in
  `src/core/leadView.ts`). Ask and Confirm are each one `agents lead ask|confirm --json`
  child, one turn at a time per window, killed after 120 s of silence or 15 min, or when the
  window closes; nothing stops a turn. Whatever the Lead would change arrives held, as a row
  with its own ✓ (✓ Confirm all runs them in turn); nothing in the tab acts without one, except an `open` event (`agents lead tool open`), which changes nothing and opens the session, PR or ticket at once (owner, 2026-12-19).
  The Lead tab leads with Your move (`leadMove`, `src/core/leadView.ts`): the project's open asks
  from the store, ranked by the ticket's Linear priority (`ticketFace(id).priority`, from the
  Issues read, which also runs when the Lead shows under the same once-a-minute cache), then
  urgency, then wait; the Lead's `draft` on each is its answer, and Send N drafts posts one
  `answer` per drafted row (the card's own `agents feed answer` path), × and ✎ living in the page
  only. An undrafted ask is the owner's own call, with its choices; an open `review` ask is one too, with Start reviewer
  (`agents lead review --key`), though `sessionStateOf` keeps it Ready for review on Sessions. Ask first | Auto in the tab's
  header is agents-cli's per-project `mode` (`agents lead mode`); Auto's actions come from `status --json` `auto`: pending
  ones under Lead is handling with Undo (`confirm <token> --cancel`) and a countdown the page ticks (`autoLeft`, no redraw),
  settled ones under Lead handled. A draft with `hold`, or whose Auto answer was undone or failed, is `held`: the owner's
  row, never in Send N drafts. `==x==` and `!!x!!` in the Lead's words are highlights (`leadMarks`), stripped
  (`stripLeadMarks`) wherever text is plain. Moved without you is what moved
  after `agents.lead.seenAt` (globalState, one time per project, written when the tab is left;
  `leadSeenSince`, `leadSeenLeft`). With Settings > Undo, every send waits in one queue under one
  timer and one Undo, each entry the exact answer the owner saw at the click; × or ✎ takes a row
  out of it, a row whose draft changed (its line's id hashes the key and draft) or whose ask closed
  is dropped and named at the panel's foot, never sent, and leaving the tab, a tab the host moves to,
  a project change or the panel hiding cancels the queue and says so. The draft line is `data-keep`,
  so an open ✎ box and its caret survive an unchanged redraw; a row with an open ✎ box stays out of
  Send until Enter ("N being edited"). The conversation folds
  all but its latest turn (owner, 2026-12-29).
  The Lead tab reads `agents lead history|status --json` when it shows and when agents-cli
  writes the project's files (`watchLeadHistory`, `src/core/lead.ts`: a watcher on the nearest existing
  folder plus a 2 s stat of those files, since FSEvents on a loaded Mac comes late or not at all; it reads
  only when a file changed), never on a timer and with no ⟳; a turn agents-cli took on its own
  (`trigger: 'asks'`) is the Lead's, and one the host ran for a held action (`auto`, `confirm`, `skip`,
  `undo`) folds under Earlier with what happened; neither is ever "You". A failed turn of yours offers Ask again (`data-lead-again`), the same `leadAsk` with its words. An ask carries `--context` (front tab, agent tabs) and, with `agents.lead.speak`
  (Settings > Lead), `--speak`; agents-cli does the speaking. `~/.agents/lead/surface.json` is shared with
  FastWispr (`agents.lead.bubble` picks Dock or Float); the extension
  never creates `~/.agents/lead` just to watch it. `agents.lead.talk` has no default key: ⌥Space
  fired whenever a dictation app's Option key met a space (owner, 2026-12-10). A held key bound to it is one press (`PressGate`),
  and the Lead's mic never takes over the reply box's recording (`nextMic`,
  a pure transition in `src/core/leadInput.ts`). Tests run
  against the fake CLI in `src/core/testdata/lead-bin/agents`.
- Closing a tab sends `agents ps stop <id>` only on `TerminalExitReason.User`
  (`src/vscode/terminalReadiness.ts`); reload and restore never kill a session.
- Your move is only an open ask, stall or failure (`sessionStateOf`, `ballOf` in
  `src/shared/sessionState.ts`); a finished turn that asked nothing is Idle. Asks order by
  the CLI's attention `urgency` (`urgencyOf`; absent reads normal), then longest wait, then
  `ATTENTION_KIND_RANK`; the Lead tab's Your move puts the ticket's Linear priority first
  (`leadMove`: priority, then urgency, then wait). The extension never computes urgency. A stall is a CLI signal,
  `FloorPhase` has no `stalled` member. Idle plus a non-empty feed `pending` is Waiting (the
  agent's ball, never Your move); `subAgentCount` is cumulative and never decides liveness.
- A card answers an ask with one `agents feed answer <attention.key> --choice|--text … --json`
  at once, or after a 5 s Undo in the page when Settings > Undo asks for it (`answerArgv`,
  `src/core/projectPanel.ts`; `data-undo` on the ask), only for a key the stream shows open;
  from the overview its tab stays in front, and from the list it selects that session
  without changing the tab in front (owner video, 2026-11-07 0:04). The project Lead's
  `draft` on an ask is one more such button, ★ on the question's line, and ▾ > Edit the draft
  opens Other… holding its words (`recButton`); the Lead sends nothing itself. The extension posts no notifications of its own; banners are the AGI Menu's. Two exceptions: ⌘B's
  plain "Sent to background" (owner, 2026-12-14), and in Lead Auto an ask that became the owner's, once per attention key
  in one window (`OwnerAskNotices`, `claimOnce` in global storage; owner, 2026-12-30). Lead Auto also demands the session
  stream (`setLeadAuto`), so the notice comes with the panel closed.
- Project attribution is the CLI's own `confirmedProject` (`projectSessions`,
  `src/core/projectPanel.ts`); the extension never guesses a project from a cwd. One stopgap
  until agents-cli aliases ship: a row whose checkout is one of the project's own repository
  paths is listed too, only when its `confirmedProject` is empty or no registered project's
  name (`projectFallback`); a session another live project claims stays there. The Project
  panel and the resume picker apply the same rule. Delete it when the feed resolves old names.
  Attribution only decides sessions with no tab here: a session with a tab in this window is
  in this window's group ("agi-ext" beside the VSCodium icon) whatever its project (`projectSessions`' `ours`, from
  `terminals.getBySessionId`; owner video, 2026-10-19 12:58 AM); the resume picker passes none. So is
  one this window sent to the background until it comes back (`heldHere`: ⌘B records its id in the
  window's `agents.projectPanel.sentHere`, since the tab that kept it listed is closed; owner, 2026-12-14).
  The sidebar's Sessions list draws only those (`projectSessions(…, 'window')`, through
  `projectRows`): its count, Favorites, Ended, Settings' card preview and Next That Needs You read the
  same rows; one the project has in Ghostty, another window or another app is on Home (⌘⇧K) and in
  ⌘K, and the Overview still previews it (owner, 2026-12-21).
- One shell quoter (`shellQuote`, `src/core/shellQuote.ts`) and one binary resolver
  and exec path for `agents`, the standalone `sessions`/`secrets` it installs, and `linear`
  (`resolveAgentsBin`, `runCliArgs`, `runAgents`, `src/core/agentsBin.ts`).
- Harness ids, labels, prefixes derive from `src/core/agents.cli.ts` and `PRESENTED_AGENTS`
  in `src/core/agents.ts`; no hand-written list anywhere else, `ui/editor` included.
- `src/core` never imports `vscode`; the only test double is `src/testing/vscodeDouble.ts`.
- A missing CLI noun is an upgrade error, never a filesystem fallback.

## Design

The owner runs hundreds of sessions and catches up by glancing. Every surface answers "what is
going on, where, and what came out of it" in one look; text explains only what a picture can't.

### Design rules (do not revert)

Each rule was set by the owner over many rounds of review, and each one makes running many
agents at once easier to scan. Do not undo one as a side effect of other work. Change a rule only
when the owner asks, quote them with the date in the change, and update the test that guards it
in the same PR. Never loosen a guarding test to get a change through.

1. **State is one dot, in four looks.** Green with a heartbeat while it works, pulsing amber
   while it asks (red when blocked, stuck or urgent), still green once done, still gray
   otherwise (`dotLookOf`, `src/shared/sessionState.ts`). The exact words go only in the dot's
   hover and `aria-label`. No word beside the dot, no ring around a working dot, no new chip or
   pill type. A PR chip uses the same colors and heartbeat (`madeChip`): green when merged, a
   heartbeat while checks run, red when it needs a fix, gray otherwise; a ready PR shows its
   merge ring in the dot's place. Guards: `sessionState.test.ts` ("four dots"),
   `projectPanel.design.test.ts` (rule 1).
2. **Hover reveals; it never moves anything.** Hover icons keep their slot at rest and only turn
   visible, so a title keeps its width and a card its height. Never toggle `display` on hover.
   Guard: `projectPanel.design.test.ts` (rule 2). The one exception is a setting the owner asked
   for: Settings › Hover a card › Grow grows the card under the pointer in place, pushing the
   cards below down (owner, 2026-12-24: "we should expand in place"), from the page's script, never
   a `:hover` rule.
3. **Say each thing once, in the fewest words.** One star, one state, one age (three
   characters at most). No labels such as "Made", "recap", "IMPORTANT" or "started:". A
   listed card has no ⋯ menu: its actions are icons (⧉ copies a handoff that already carries
   the session id and folder; ☆; ↗ or ▶), and close or hide goes through multi-select. Only
   the overview's card has ⋯: Send to background (⌘B) and Fork with a recap (no default key) with their keys, run
   on the card's tab (`tabAct`), then Close the tab; Snooze with no tab here. No Rename (the title renames)
   and no favorite (☆) in it (owner, 2026-12-11 11:42 PM). Guards:
   `projectPanel.menuScript.test.ts`, `projectPanel.askScript.test.ts`,
   `projectPanel.favorites.test.ts` (⋯, ⧉, ☆), and `projectPanel.test.ts` ("started:" and the
   overview timeline's labels).
4. **Motion only for liveness and arrival:** the dots' heartbeat and pulse, a new ask's glow,
   the ring on what you clicked. Each of these stops under `prefers-reduced-motion`. Guard:
   `projectPanel.design.test.ts` (rule 4).
5. **A different taste is a setting, not a new default.** What a card shows is configurable:
   Settings > Cards turns each part off (`CARD_PARTS`, `src/core/settings.ts`), the view is
   Minimal, Compact, Default or Extended, and grouping by topic is a switch. When someone wants it
   another way, add or extend one of these options. Keep the owner's default, and never fork a
   surface's look away from the others.
6. **Show the owner a rendered prototype first**, built from real cards, before changing
   anything visual (see "Prototype first, with real data" below).
7. **Subagents are the history's next rows, opened only by a click.** Under the overview's
   doing-now line, one line per subagent of this turn (started after your last message, or still
   running): the cards' dot in the history's mark column (a heartbeat while it runs, still green
   done, red failed), its description, its age (since it started while it runs, else since it
   ended). No label, no tree line, no indent, no background shells (owner, 2026-12-12: prototype
   option A). Nothing opens on hover; a click opens what it said newest first, its report's first
   sentence bold, then what it was asked (›); a second click folds it, and the page keeps it open
   through every redraw, keyed by the subagent's id (`renderSubagents`, `src/core/subagentLines.ts`;
   `subOpen` and `data-sa-open`, which `nodeSig` ignores, in the page script). Guards: `subagentLines.test.ts`,
   `projectPanel.subagentsScript.test.ts`.

- **Glance, then detail, with nothing moving.** A card always shows the same preview: the
  harness logo and title, its state as the card's tint (amber asks, red blocked or stuck or an
  ask agents-cli ranks high or urgent (owner video, 2026-11-07 6:49 AM), green
  working or waiting on its own work, a plain card when idle or ready for review; owner video,
  2026-10-22 8:50 AM; a question's wait ticks where the age sits), where it runs and its age,
  the question or the agent's latest words in two lines, previews of images, and one row of
  chips, one per product with that product's own mark: GitHub PRs, Pages (pages it wrote and their
  share.getrush.ai shares), Images, Videos and Files on disk (pictures, videos and PDFs it produced,
  each its own picture or first frame with ▶; owner, 2026-12-12 1:58 AM), then any other site by its host (claude.ai, Linear, GitLab, Google Docs);
  `productOf`, `src/core/madeRow.ts`, never per kind (owner, 2026-12-11 8:35 PM). Pointing at
  a small picture floats a larger copy only with Settings > A card shows > Larger picture on hover,
  off by default (`hoverPreview`, the card's `.zoom`; owner, 2026-12-12 1:58 AM). Settings > A card shows turns each
  part off, down to the logo and title on one line (owner video, 2026-10-17), with a preview
  of a real card under those sections that redraws on every check (`renderCardPreview`; owner,
  2026-11-04 6:01 PM).
  The title row is the title and its state, on every card (the overview's too) a dot alone in
  four meanings, its exact words only on hover: green with a heartbeat while it works (waiting on
  its own work and no transcript too), pulsing amber while it asks (and Home's stopped short), pulsing red when it is
  blocked, stuck or asks urgently, a still green dot once judged done, still gray otherwise (idle,
  not done, ready for review, items left); owner, 2026-12-09 9:02 AM-7:01 PM: "not so many types
  of these, and not with long text", "a clean solid dot can just indicate this agent is done",
  "it should be a dot ... it fades and comes in as a heartbeat". Every title row (every view,
  the overview included, and ⌘K's rows) ends in three fixed slots, from the right edge in: the dot, the
  age (its wait while it asks, else since its last activity; at most three characters,
  `agoWords`, the exact wait on the card's hover) and the star, so every card's right edge lines
  up (owner, 2026-12-10). Hover only reveals icons, so the title never changes width: ☆ shows in
  the star's slot, ⧉ (and ↗ or ▶ on a card shrunk to its title row) keep a small slot just
  before the three, unseen at rest, and a card with a last row keeps its ↗ or ▶ there before
  the machine, so a card never grows or shifts under the pointer (owner, 2026-12-04 9:44 AM;
  owner video, 2026-12-09 7:59 PM: "why does the size change so weirdly").
  A listed card has no ⋯: ⧉'s handoff already carries the session id and folder, and ⌘- or
  Shift-click selects it for the bar that closes its tab or hides it (owner video, 2026-12-09
  7:59 PM: "we don't really need this extensive menu"); the overview's ⋯ shows in its age's
  slot on hover. The age's hover holds the
  details: why it needs you, the host, the tab, the model, the folder, the account and the
  project. Every card,
  the overview's too, stars with one ☆ in its star slot: shown on hover, kept in view as a gold ★
  once starred, and one click stars or unstars it; the logo is only
  the logo and no menu has a favorite item (owner, 2026-12-09 12:40 PM, 2:27 PM, 4:00-4:01 PM). ⌘K's
  selected row keeps its ☆. Favorites (the viewer's own, `globalState` by session id, in the
  order starred: ☆ adds one at the bottom, and a starred card drags before or after another
  with the grip its hover shows, `moveFavorite`, owner 2026-12-10) keep that order in every
  view; with groups on they repeat above every group, each still
  in its own group (owner video, 2026-10-19 1:42 AM). An ended card is its title, its age and
  its latest words: no state pill (its group says Ended), how long it ran on the age's hover,
  and no star unless it is already a favorite; a click opens it in place with ▶ Resume and how
  long it ran, and an ended session with no title and nothing said sits behind one "N empty
  sessions hidden · Show" line (owner video, 2026-11-07 1:06, 3:11 AM). A card whose agent has not spoken
  shows your prompt as "You: …", never as its words. Settings > Session list turns the
  Favorites group off.
  A finished turn the CLI's done-check judged (`verdictChipOf`, `src/shared/sessionState.ts`) is
  that still green dot when done and gray when not, "✓ Done" or "Not done" and its gaps on the
  hover (owner, 2026-12-09 4:00 PM: red read as asking something of you, and it asks nothing);
  never a new row, nothing while it works, waits or asks. The judge's goal read
  (`turnVerdict.goal`) "✓ Goal met" is the same green dot, and an ask whose goal is met
  (and agents-cli ranks no higher than normal) on a listed card reads as done instead: a plain card with the green dot, the question on its hover and, in Default, under it (owner, 2026-12-09 12:39 PM:
  asking and goal met at once contradicted each other); what is left is the overview's "Next:" line (owner,
  2026-12-09 8:56 AM: "N left" said nothing on a listed card; `verdictChipOf`).
  The agent's newest `agents feed post` (the last of the row's `updates`) is one line above its latest
  words on a listed card; the overview shows every update in its timeline instead
  (below). On a listed card the
  latest words then take one line, and the update line is the post's title alone, bold when
  important or blocked (blocked until you write after it) and regular for a routine update, with no
  level word and no age of its own (`updateLine`, `cardUpdateOf`; owner, 2026-12-08). The panel's Blocked state reads the same field, never activity events.
  An ask has no label and no reason row (the tint says it; owner video, 2026-11-07 0:42): the
  question in two lines, which opens to its full text on a click, and the Lead's draft as one
  ★ button on its line; ▾ opens every choice, Other… and Edit the draft (owner video, 2026-11-07
  0:40, 1:17). The front tab's card is the one exception: it is the overview, filling the right sidebar's
  height (owner, 2026-12-11 4:30 AM), leading with the goal (owner, 2026-12-08: "the title, then what the user is
  trying to do, then the updates"), with no section headings and no labels: its title row (the
  title up to two lines, then its state as the same dot as a listed card, with how long this turn
  has run while it works, its wait while it asks, and its age once idle;
  ⧉ and ⋯ (Send to background, Fork with a recap, then Close the tab or Snooze) on hover, no panel icon; a click on the title renames a Claude session with a tab here,
  as on every card, and otherwise copies the session); the goal read as progress, "Next: <first
  item left> · N left" or "✓ Goal met", the judge's whole read on hover (`goalLine`; the row
  carries what is left and what was shown, not a done count, so there is no bar), and while it
  asks the question and its answers under it; Claude's recap in two lines, its age on hover
  (owner, 2026-11-27 9:46 AM), or for a harness with no recap (Codex, OpenCode, Antigravity) what
  you asked it (`askedBlock`); the images you pasted, newest four as thumbnails then `+N ▾`
  listing each with the words sent beside it (`yourImages`); then one timeline, newest first, in a box that scrolls (`activityTimeline`):
  each row at most two lines and whole on a click, a second click folding it (owner, 2026-12-12 1:03 AM), its mark (› yours, · the agent's, ★ important, ? an ask, struck through with
  "you replied" once you wrote after it), the words, and an age of at most three characters on
  the right shown on hover in a slot that is always kept, its clock on the age's hover; no clock
  column and no day headings (owner, 2026-12-11 8:08 PM: "don't put time like this"). Settings >
  History is "Its posts" by default, its `agents feed post`s and asks only, every step when it
  has posted nothing; "Everything" shows every step, and "N steps ▾" / "Its posts ▴" flip the
  setting (owner, 2026-12-11 6:34 PM); then what it is doing now (picked by `sessionStateOf`,
  never an ask): its latest words and the tool it runs while it works (whatever Settings >
  Command says for listed cards), else its latest words, with "N steps ▾" at its end when steps
  are hidden. What it made as a listed card's
  Made row with no label (one chip per product, wrapped onto as many lines as it needs in the
  right sidebar's Overview; owner,
  2026-12-07: "we don't have to waste space by saying
  made"), or the sidebar's tiles under Settings > What it made > Previews; and a reply box at the
  bottom. It follows the front tab and nothing else: no ‹ › and no place among
  the tabs (owner video, 2026-11-07 0:04); Agents: Next Agent That Needs You (`nextNeedsYou`,
  `src/core/frontNav.ts`) is a command, and a two-finger sideways swipe over the card fronts
  it, or swiped back the tab in front before (`FrontHistory.back`), the card still following
  the tab (owner video, 2026-11-07 5:56 AM, 3:37; owner, 2026-11-12); a row inside that
  scrolls sideways keeps its swipe. Its card still keeps its place in this window's group
  with the selected rail (answers only on the overview), so switching tabs never reorders or
  removes a card, and the list never jumps: a clicked card stays where it was on screen
  (owner video, 2026-10-19 1:32 AM). The window remembers only which tabs were in front and
  when (`FrontHistory`). What a session was started with is a card
  part, First message, off by default and with no "started:" word. No row only for its
  state: the tint says it (owner video, 2026-10-18 8:59 PM). Made is a row of chips or the
  preview tiles, by Settings > What it made, in both panels. Design spec (owner, 2026-12-19,
  after an agent's `fd989b6` made every row one line): the right sidebar's Overview card wraps
  its Made row onto lines (`body.overview .card.front .fc-made .cstrip`, only the Overview view's
  body has `.overview`); every listed card, and the card pinned atop the list in the left panel,
  keeps one line that scrolls sideways (owner, 2026-12-12 10:47 PM: "not two rows … the row
  should be scrollable"). Do not unify the two. A listed
  card's row (`madeGroups`, `madeChip`, the approved prototype of 2026-12-07) is one chip per
  app, in order shared pages (share.getrush.ai and Claude artifacts, by `siteMark`), PRs, the
  ticket, pages and docs, on one line that scrolls sideways when it runs past the card, a vertical
  wheel over it scrolling it too (with no PR the ticket comes last, so it never takes the lead chip;
  owner, 2026-12-11 11:51 PM): each chip is its lead item, the
  one created or changed last (owner, 2026-12-12 2:02 AM), which a click opens, a title cut at 120 px, a PR's state
  as the cards' dots with no word (still green merged, a heartbeat while checks run, red when it
  needs a fix, gray otherwise, a closed one's number struck, its word on the dot's hover; owner,
  2026-12-09), a ready lead PR's ring in the dot's place, and `+N ▾` listing every item with its word and age, a row opening as the chip does.
  A list is one row per item and nothing else: no headings, no colored edge (owner, 2026-12-07:
  "do not add this side thingy"). Rows run newest first, nearest the chip: a list that opens upward
  (`placeMade`, `.mmenu.up`) shows them bottom to top (owner video, 2026-12-12 2:52 AM). An open list
  closes only when a scroll moves its chip, never on its own scroll or the activity box's; what the session created is bold (`pr`/`prs`,
  `prFacts[].created`, its own pages' shares), what it only touched or linked muted, a PR led by
  its action. A PR row's facts are the row's `prFacts` (`Ready · 4 commits · 23h`,
  `Closed` alone); an open PR's word stays Review's when its list holds it (ring parity), and a
  PR with no facts yet has no word. The extension never reads a PR for these.
  Nothing folds into a shared `+N more`: every product keeps its own chip and its own list, so a
  list never mixes products (owner, 2026-12-12 10:47 PM: "we should group properly"). No chip is
  ever a bare icon (owner, 2026-12-07). The last row's hover icons
  show in the machine and age's place (one slot, `.cmeta`), so the row is as wide on hover as at rest.
  A page whose folder under `.agents/artifacts/` has a shared link's name is that link's page (the
  folder's HTML page, else its newest, so one share is one item): it opens the link from the row
  and from Home's artifacts, named by its own title, else the link's (owner, 2026-12-10: a plan
  beside a shared prototype read "plan.md").
  What you have not opened is bold with a dot on its icon; the old folder count is gone, and
  images stay the card's previews. The Rush and Claude marks are drawn once per page
  (`SERVICE_SPRITE`); any other host keeps the link mark, since the panel's CSP loads no remote
  image.
- **Show, don't label.** App icons (VSCodium, Ghostty) plus the workspace name (`agents`,
  `agents-cli`), never "This window" or "Window 2". Thumbnails for images, chips for PRs and
  tickets, a tint for state. The tint is not the only signal: the word is in the card's
  tooltip and read to screen readers, and ⌘K's row shows the same dot beside the age, an ended row
  dimmed with "Ended" on its age's hover (Settings > State; owner, 2026-10-22 12:30 PM, 2026-12-09). Background work is named on the pill's hover, never its own row.
- **Inputs are not outputs.** What the user attached is part of their message and is marked
  "attached". Artifacts are what the agent made: PRs, folders under `.agents/artifacts/`,
  plans, pages, rendered images. A count of edited files is neither.
- **One card style.** Outlined 1 px hairline cards with even gaps; no colored side borders (the
  selected card's hairline turns a faint gold all the way round, so selection never looks like
  hover; owner, 2026-12-12 1:57 AM: the gold left rail "is kind of weird"), no
  drop shadows (shadows are for menus, popovers and the floating reply, which sits over the
  panel). Hover shifts tone in place; nothing lifts.
  Gaps inside a card are at most half the gap between cards.
- **Motion only for liveness and arrival.** The Working dot beats like a heart, a question's dot rings
  slowly, and a question that just arrived glows three times; everything stops under
  `prefers-reduced-motion`. Nothing flashes for as long as it waits. The one answer to a
  click: what was clicked to open rings once and is busy until the host's `opened` (owner
  video, 2026-10-19 12:58 AM); nothing silently waits. No toast (owner, 2026-11-04 9:42 PM):
  Copy turns its icon to ✓, and the only words, an Undo or a refusal, float at the panel's foot
  for 6 s (`note`), moving nothing.
- **View, filter, then sort, in one ⇅ menu** (⋯ > View, Filter and Sort…, or ⇅ in VS Code's row when
  Settings shows it; View and Sort are also in Settings > Session list), with checkmarks,
  as in the AGI Menu (View: Minimal, its title row alone; Compact, its title row and what it made; Default, its title row, one line (the agent's
  latest update, else its latest words) and what it made, owner, 2026-10-22 1:02 PM and
  2026-12-09 6:13 AM; or Extended, everything Settings turns on, owner video, 2026-12-10 8:32 PM; Home always draws Extended;
  Show: Tabs in this window, tabs with no agent, Ended; a tab that asks shows
  either way; then Sort: Tab order, Last active, Newest, Name). The one grouping choice is
  Settings > Session list > Group (By topic or Off; not in ⇅ since 2026-12-19), By topic by default (owner, 2026-11-16: "an option to turn it on or off"):
  a live session joins a group named by its agents-cli `workstream` (the session-title job's
  name for what it is about, e.g. "Rush Mac", headed by its first letter on a tile), topics
  first; a session with no workstream yet and an Ended one group by where they live, this
  window's tabs headed by the editor's icon and the workspace ("agi-ext 5"; owner, 2026-10-22
  1:01 PM). With the toggle off the panel is one list with no headers (`flatList`): the starred
  sessions on top, each once, in their order, then the rest by the sort, the ended last; a saved
  `group: 'place'` reads as off (owner, 2026-12-10). Home's grid keeps one column per place with the toggle off, since a column is how it lays sessions out. The extension never names a topic. Group headers carry the icon, the name and a count; one hairline divides two groups, as far from the card above as from the next header's icon, and none follows the last group shown, filtered or not (owner, 2026-12-11); a colored dot only ever
  says an agent's state, never beside a machine or as a header's summary, and a working agent is its
  dot without the word (owner video, 2026-10-27 9:24 AM). There is no group of asks: a session that asks is
  a red card leading its own group, by urgency, then wait; then finished turns, then what
  works, then what ended (`TIER`; Name and this window's group under Tab order keep their
  own order after the asks). The list opens with Favorites (when any are
  starred), then Background when Settings > Background group asks for it (off by default; owner,
  2026-12-14), then the groups; Settings > Ready for review and Idle groups (off) brings back
  those two groups for sessions with no tab here (owner video, 2026-10-22 6:42 AM). Every
  section moves with ↑ ↓ on its header's hover (`moveSection`, `arrangeSections`: a placed
  section takes its slots in the chosen order, a new one keeps its own; Settings resets it).
  ⇅ > Sections picks Needs you first (the default) or Your order: under Needs you first a
  section holding your move goes above the rest, the most pressing ask first, its header
  saying "N need you" beside its count and without ↑ ↓, since the order would not hold
  (owner video, 2026-11-24 5:00 PM). A listed live card drags onto another topic's section
  (dashed outline on the target): one `agents ps topic <id> <topic> --json`, which files it
  there on its owning machine for good, and the card moves when the stream reports it; Undo
  at the panel's foot moves it back when it came from a topic (PHNX-4676). The extension still names no topic: it only
  passes on the one you dropped onto; and
  a header click always folds it, the front tab's group too, since the overview shows that
  session (owner, 2026-11-16 2:43-2:44 AM). Ended is off until Settings > Sessions > Ended
  sessions asks for the last 10, 25 or all, and a capped Ended counts the rest, which ⌘K finds.
  Settings is one page in six titled sections (Sessions, Cards, Header, Shortcuts, Pull
  requests, pages and more, Devices) under a row of jump buttons, each holding only its own
  settings.
- **One header row: VS Code's.** The panel draws no header of its own; VS Code's row is "AGI: RUSH",
  the project's name and no milestone (the view is named AGI, so VS Code's own prefix is the
  shortest it can be; it writes "<sidebar>: <title>" and drops the first part only for an empty
  title), then the panel's buttons: ▣ Sessions, ⑂ Review, ⚙ and ⋯ (owner video, 2026-11-05
  12:23 AM; owner, 2:21 AM: "the sessions panel, the merge request icon, and then settings, and
  then dot dot dot"). Settings > In the header turns on ✳ Lead, ◑ Issues, 🔍, ⇅ and ⇄ like the
  macOS menu bar (`panelHeader`, `src/core/settings.ts`); Review can go too. Turning one off
  hides its button, never the tab: ⌃1–⌃4, a ticket tile and a Lead ask still open it. ⋯ holds View, Filter and Sort…, Switch Project…, Move into New Window and Refresh. A tab
  button is drawn pressed and Sessions carries an amber dot while a session asks, each a variant
  command picked by context key (`agents.project.tab`, `agents.project.asks`,
  `agents.project.show.*`; `HEADER_TAB_COMMANDS`), since an extension's button cannot toggle; the
  number goes on the bar's own icon (`badge`). The same buttons ride the panel's editor tab when it
  pops out. ⌘K (or 🔍) is the one search: the session palette, which reopens holding its last
  words; ⌘K again, Esc, or focus moving to a terminal or tab in this window closes it (switching
  apps does not: the page's `blur` asks the host, which checks `vscode.window.state.focused`), except on Review and Issues, where it opens the filter field above the list until Esc
  (each tab keeps its words); ⇅ on Issues picks the milestone it lists (`tabHead`, `issuesMenu`).
  ⌃1–⌃4 switch the tabs. ⛶ and the divider before it are VS Code's own.
- **A click selects and brings its tab forward; it never resumes.** A card click shows the
  session and fronts its tab when the tab is in this window; switching tabs moves the
  selection back. Anything else is an explicit icon: focus (↗, only where the click cannot
  front it: another window, Ghostty), resume (▶), Copy (a handoff for another agent: where it runs, what you asked, where it got to, what
  it made, and the `sessions <id> --markdown` line that reads the rest; `sessionBrief`); Close the tab
  is out of a stray click's way, in the overview's ⋯ and in the bar ⌘- or Shift-click opens on
  one card or several (with Undo; it asks first only when the agent is working or waiting).
- **Prototype first, with real data.** A visual change starts as a prototype built from the
  live stream and the owner's real sessions, opened for them, rendered and inspected by you,
  before any extension code. Mock data and screenshots you did not look at prove nothing.

## Known debt

The thin-client violations still in the tree are listed with their fate in `docs/ARCH.md`
("Findings"): `sessionParse.ts`, `readinessDetector.ts` (the one copy of every readiness probe; a window
runs its own while the monitor is down). Touching one means
deleting or shrinking it, never extending it.
Two tests assert on source text (`autoLabelHydration`: stream rebind before the panels
refresh; `statusBarIdentity.spawnStorm`: identity only from the store); read what each
protects first.

## Conventions

- `AGENTS.md` is canonical; `CLAUDE.md` is a symlink to it. Edit only `AGENTS.md`.
- Worktree under `.agents/worktrees/<slug>/` + PR for every change; never commit to `main`.
- No stubs, no fallbacks, no second scheduler, no mocks beyond `vscodeDouble`.
  A DOM implementation (happy-dom) for running real webview scripts in tests is not a mock.
- Every user-visible change updates `CHANGELOG.md`; a behavior change updates `docs/PRD.md`
  or `docs/ARCH.md` in the same PR, then `docs/render.sh`.
