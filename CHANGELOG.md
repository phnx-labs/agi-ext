# Changelog

All notable changes to AGI EXT (the VS Code extension) are documented here. Format follows
[Keep a Changelog](https://keepachangelog.com/); `scripts/release.sh` requires a
`## [<version>]` section for the version being published.

## [0.9.538] - Unreleased

- With the Overview at the top of the AGI panel, a card you hovered no longer stays in it after you move away. Leaving
  the panel, or resting off the cards for a moment, puts the Overview back on the tab that is open, unless you are
  writing or dictating a reply in it (then it follows once you stop). Moving up from a card to the Overview still keeps
  the card there. With the Overview in the right sidebar nothing changes, since you leave the panel to reach it.

## [0.9.537] - 2026-12-31

- The Lead tab no longer shows the Lead's own steps as your words. A held action the Lead sent on its own, or one you
  confirmed, skipped or undid, shows as the Lead's line with what happened ("sent on its own", "you confirmed") and folds
  under Earlier. Before, it read "You: auto c_…: Answer …".
- The Lead tab picks up a Lead that starts after the window opened, and every write it makes, within about 2 seconds on
  a busy Mac. Before, a Lead started in a window that had no Lead folder yet was never noticed, and on macOS a slow
  file event could leave the tab stale until you switched away and back.
- Auto never tells you an answer you undid "needs you", and a failed project read no longer stops Auto's notices while
  the panel is closed.

## [0.9.536] - 2026-12-31

- The Lead tab has Ask first | Auto in its header, per project. In Auto the Lead sends its routine answers and starts
  reviewers itself, each after 5 seconds: Lead is handling, above Your move, shows what it is about to do with a countdown
  and Undo, and Lead handled lists what it did, what failed and why, and what you undid. An answer you undid, one that
  failed, or one the Lead held for you (money, publishing, deleting, sign-ins) stays in Your move to send by hand and is
  never part of Send N drafts. An ask that becomes yours is one notification, "<title> needs you: <question>", with Open,
  in one window only, even with the panel closed. Before, a draft waited for you to press Send and was lost if the ask
  closed first. Needs agents-cli with `agents lead mode`; with an older one the switch does not show.
- A held action in a Lead reply that Auto will run shows its countdown and Undo, then how it ended, instead of Send.
- An agent asking for a review is in Your move, counted, with Start reviewer. Before, it was missing from the Lead tab.
- The Lead highlights what matters in its replies and in Your move's questions: yellow for what to know, red for what is
  broken or waiting on you, so a glance down the tab tells the story. The status bar shows the words without the marks.
- A Lead line like "- Title A and Title B: two drafts ready" is a row with both titles as links. Before, it showed as a
  plain "- …" line.

## [0.9.535] - 2026-12-29

- The Lead tab opens with Your move: every open ask in the project, ranked by its ticket's Linear
  priority, then urgency, then wait, each row numbered. The Lead's draft is shown as each row's
  answer, and one Send N drafts answers all of them; × leaves a row out and ✎ changes its words.
  Asks the Lead did not draft (your own calls) sit above with every choice, one click each, and a
  box for any other answer. With Settings > Undo, every send waits in one queue under one Undo.
  Repeated spend or stall alerts are one line. Before, the tab was a chat transcript and each ask
  had to be answered from its own card.
- Moved without you, under Your move, lists what agents finished or changed since you last left the
  Lead tab. The Lead's conversation now shows its latest reply over the box, older turns folded
  under Earlier.
- A Lead turn that failed shows Ask again under its error, which asks the same words once more.
  Before, the only way to retry was to retype the question.

## [0.9.534] - 2026-12-26

- Reopening a background session, or a tab reported gone, whose folder is on this machine but not open in the window you
  clicked from (for example one started in another project, picked from ⌘K) works. 0.9.533 said
  "Could not resume …: the request reached a window that does not hold its project". The tab now
  opens in the window you clicked, running `agents ps focus <id>` from the session's own folder.

## [0.9.533] - Unreleased

- A card for an agent you sent to the background resumes it after that agent has exited. Before,
  clicking the card or Resume could say "Could not resume …": the extension tried `agents run --resume`,
  which needs the session's folder, and some of these sessions arrive without one. It now opens a tab
  running the CLI's own recovery for the session, `agents ps focus <id>`, which reopens it on the
  machine it ran on. OpenCode and Kimi sessions still resume the old way.

## [0.9.532] - Unreleased

- Hovering a card in the AGI panel's list responds at once, and works the same wherever the
  Overview is. With the Overview at the top of the AGI panel, the card under the pointer now shows
  there with "Previewing" and "Back to the open tab", as it does in the right sidebar; before, the
  list did not preview at all. The top Overview keeps its height while it previews, so the list never
  moves under the pointer. Scrolled out of sight, it counts as unseen and Auto grows the card; on the
  way up to it, each card the pointer crosses waits 0.16 s, so the card you left stays shown.
- When you cannot see the Overview (the right sidebar is closed), the card under the pointer grows
  in place instead: its newest three posts (★ for an important one) and, if the row shows none, the
  chips for what it made, one row that scrolls sideways. It pushes the cards below down and shrinks
  back the moment the pointer leaves. No question or answer buttons: the Overview has them.
- Two new settings under Settings › Cards: Hover a card (Auto, Overview, Grow the card, Nothing) and
  Hover speed (Instant, the default, or Slower, which waits 0.3 s). Before, the preview waited 0.15 s.

## [0.9.531] - Unreleased

- When you ask the Lead what your agents are doing, its answer is a sentence and then one row per
  working or waiting session: the session's state dot and how long since it last moved, its title,
  and what it is doing. Click a row to open that session, as with links. Idle sessions are a count
  in the sentence. This needs agents-cli with the Lead's per-session lines.
- A reply the Lead holds for an agent is a card: the session it goes to, the question it answers,
  the whole reply rather than three lines of it, and Send. Before, the held reply's row vanished a
  few seconds after the Lead held it, once its turn was saved, and only "Send it?" was left.
- A held reply card has Edit and Skip beside Send. Edit opens the reply in a box (Enter sends your
  words, Esc goes back), and what you type stays while the Lead tab redraws. Skip drops the reply
  without sending anything and the card says so. Edit appears only where your words can replace the
  Lead's: a message to a session or a written answer, not an answer that picks a choice. Send all
  leaves out a reply you are editing. An edit agents-cli refuses (one that starts with /, ! or #)
  keeps the box open with your words and the reason. Needs agents-cli with `agents lead confirm --text/--skip`.

## [0.9.530] - Unreleased

- The session list in the AGI panel shows only the agents this window runs: its tabs, wherever
  the agent runs, and the ones you sent to the background from it. An agent of the same project
  running in Ghostty, another editor window or another app no longer appears there as if it were
  one of this window's; the Sessions tab and ⌘K still find it. Before, every session agents-cli
  filed under the project was listed, so a Ghostty session started in the repository sat among
  this window's tabs.
- Favorites, Ended, the list's count, Settings' card preview and Next Agent That Needs You follow the
  same rule. Enter in ⌘K on an agent running elsewhere brings it forward where it runs without
  pointing the sidebar at a card it does not list, and the Lead's open with the Overview pinned at
  the top selects the session on Home.

## [0.9.529] - Unreleased

- The session list's first row switches the view again: Minimal, Compact, Default and Extended are one
  click each, with the current view named beside them, and Sort (Tab order, Last active, Newest, Name)
  is a short menu next to them. The row sits above the cards whether the Overview is in the right
  sidebar or pinned above the list. ⇅ keeps every item it had; grouping stays in Settings.

## [0.9.528] - Unreleased

- The header change in 0.9.526 now reaches a header you had already set up: once, the Lead icon comes
  back after Sessions and the Pull requests and Issues icons leave. Before, a header saved earlier kept
  its old icons and never showed the Lead. Settings › In the header still turns any of them back on.

## [0.9.527] - Unreleased

- When you ask the Lead to open a session, its tab comes forward if this window has one; any other
  session (running on another machine or in the background) shows in the Overview as a preview: its
  card, its question with the answers to pick, and the reply box with its mic. Nothing is started, so
  a session running elsewhere is never duplicated; the card's ↗ still joins it where it runs. Before,
  the open tried to resume such a session and failed with "Could not resume".

## [0.9.526] - Unreleased

- The Lead's button sits right after Sessions in the panel's header and shows by default; Review
  (pull requests) and Issues are off by default and come back from Settings > Header. When you ask
  the Lead to open a session, a PR or a ticket ("open the Fastwispr session", "show me #8091"), it
  opens at once: the session in its tab, the PR's page, the ticket in Issues. Needs agents-cli with
  `agents lead tool open`.

## [0.9.525] - Unreleased

- Resting the pointer on a card in the AGI list for a moment shows that agent in the Overview on
  the right, with its latest update, its question and the reply box, and no tab comes forward. The
  Overview says "Previewing" and keeps the card when the pointer moves across to it; "Back to the
  open tab", or a tab coming forward (a click on a card with a tab here, or any tab switch) ends the
  preview. Home already did this; the
  list now does too. With the Overview at the top of the AGI panel the list does not preview.

## [0.9.524] - Unreleased

- The reply box under an agent says "Reply…". It said "Message this agent… (Enter sends)", which
  wrapped onto two lines in a narrow sidebar and cut off "sends)". The ask box and ⌘K drop their
  "Enter sends" hints the same way, and a page's change box asks "What should it change?".

## [0.9.523] - Unreleased

- An OpenCode tab started with `--device` (a picked machine or auto) no longer sticks to a session
  on this machine. The tab follows the session running on the other machine, and fixes the id it
  saved. Before, a local session in the same folder could claim the tab, and the two claims
  cancelled out, so the tab never found its real session.

## [0.9.522] - Unreleased

- What an agent made wraps onto more lines again on the Overview card in the right sidebar, so
  every chip shows without scrolling. A card in the session list, and the card pinned at its top,
  keep one row that scrolls sideways.

## [0.9.521] - Unreleased

- The Overview has a row above the agent's card: ‹ goes back to the tab you had before, and Next
  goes to the next agent that needs you, naming it and why (blocked, asks you, finished since you
  looked). The row also says how many other tabs are blocked or ask
  you, and reads "Nothing else needs you" when every other agent is working.
- Next Agent That Needs You (the new Next, the command and the swipe) now goes to a blocked agent
  before one that asks a question, as the session list already orders them. Before, a question
  that had waited longer came first.
- The row of view icons and the group toggle at the top of the session list is gone. Pick the
  view in ⇅'s menu, and grouping in Settings › Group.

## [0.9.520] - Unreleased

- A session you send to the background (⌘B) stays in this window's list, marked ☁, even when it
  belongs to another project or to none. Before, sending it closed the tab that had kept it in the
  list, and it vanished from the side until you found it with ⌘K.

## [0.9.519] - Unreleased

- ⌘' (Ctrl+' elsewhere) over an agent's page, or the speech-bubble button in the floating
  window's header, opens a box to message the agent that made the page. Enter types it into that
  agent's tab, which stays where it is, and the page keeps floating, so you can ask for a change
  while you look at it. An agent with no tab in this window gets it through `agents send`.
- A link that opens in a new tab from a floating page now floats in its place. Before, the
  floating window closed, the page you were reading closed with it, and the new page opened
  behind the agent where you could not see it. The page it came from stays in ⌥L and ⌥↑.
- ⌥L lists everything the agent made, not only the pages you opened: under "Made by this agent"
  come its PRs, shared pages, pages and files, each opening as its chip on the card does. It works
  with one page open, or none.
- A page floating over an agent has a split button in its header, and ⌘\ (Ctrl+\ elsewhere) does
  the same: the agent's tab moves into the floating window, left of its page, so you read the page
  and type to the agent side by side there. ⌥↑ ⌥↓ flip the page beside it. ⌘; or Esc on the page
  moves the agent back into the window before the floating window closes. The floating window's ✕,
  or a click outside it, closes the agent's tab with it and ends the agent running there, with no
  prompt: VSCodium closes everything inside. For the move the extension sets
  `workbench.editor.useModal` to `all` and back to your value; if the window dies mid-move, the
  next start puts your value back. Another agent's page, or a refused move, brings the agent back
  into the window.

## [0.9.518] - Unreleased

- ⌘D shows and hides the panel on the window's right, whatever it holds, wherever the Overview is.
- Fork has no default key: it is Fork with a recap in the overview's ⋯, and Settings › Shortcuts
  gives it one. ⌘⇧S goes back to Save As, since S reads as save everywhere else.
- New Split (Side) and New Split (Below) are gone, and ⌘⇧V with them.
- ⌘⇧1 to ⌘⇧8 open Claude, Codex, OpenCode, Cursor, Antigravity, Grok, Kimi and Droid, each with
  its own default model. A slot is now just an agent and where it runs: a saved slot drops its
  model, mode and flags once and keeps its agent and machine, while the old ⌘⇧1 Claude Opus and
  ⌘⇧2 Claude Haiku, and a slot naming an agent AGI cannot launch, take the new default.

## [0.9.517] - Unreleased

- A session you send to the background stays in the list after it is parked, with its ☁. Before,
  one that had finished its turn and started outside this window's folders dropped into the
  hidden Ended group, and ⌘K showed it greyed out like an ended session.

## [0.9.516] - Unreleased

- ⌘K closes when you press ⌘K again, and when you click a terminal or an editor tab in the
  same window. Before, ⌘K only went back to the search box, and the palette stayed open over
  the panel after you clicked away. Switching to another app still leaves it open.

## [0.9.515] - Unreleased

- A session you send to the background is a normal card with ☁ where the star sits, on the
  card and in ⌘K. Its dot shows what it is really doing: working while the background run is
  alive, asking when it is waiting on you, and no longer "Running" once the run has ended. ⌘K no
  longer says "Running in the background" for a run that has stopped, and a background agent
  that is gone resumes on Enter. Click the card to bring it back in a tab; the ☁ goes away.
- New setting, Settings > Session list > Background group (off by default): the sessions you
  sent to the background in their own group under Favorites, headed "Sent to background".
- ⌘B shows one notification, "Sent to background". A finished session sent to the background
  stays on the list instead of being snoozed.

## [0.9.514] - Unreleased

- The card at the top of the AGI panel can be resized again: drag the grip under it. Its history
  of updates shrinks or grows to fill the height you set, which stays for every session in that
  window; double-click the grip to fit the card to what it shows again.

## [0.9.513] - Unreleased

- ⌘K finds a session by its agent ("opencode", "open code", "agy"), its model, its topic, its
  project, its account, the titles of its pull requests and the pictures it made. Before, typing
  "opencode" found none of your running OpenCode sessions.
- ⌘K puts the best match first: a title, then a page the session made, then one of its pull
  requests, then anything else on the row, then what was said in it, then near-misses. A pull
  request found by its title shows that title under the row, with the words marked.
- A starred session that has ended no longer sits at the top of ⌘K above sessions that ask you
  something; it leads the ended sessions instead. Among equal matches, a live session comes before
  an ended one.
- When nothing in this window matches, ⌘K lists the matches from other windows straight away
  instead of hiding them behind "Show". A match by a typo alone still waits behind "Show".

## [0.9.512] - Unreleased

- ⌘D always shows and hides the panel on the right of the window. With Settings > Overview set to
  "At the top of the AGI panel" it used to hide the AGI panel instead; now it toggles whichever
  panel sits on the right.

## [0.9.511] - Unreleased

- With Settings > Overview set to "At the top of the AGI panel", the front tab's card no longer
  also shows in the right sidebar. The right Overview hides as soon as the window starts, and if
  the editor keeps it open anyway it says where the card is instead of showing it a second time.

## [0.9.510] - Unreleased

- What an agent made stays on one line, in every card and on the Overview, and that line scrolls
  sideways when it runs past the card: swipe it, or turn the wheel over it. Every product keeps its
  own chip and its own +N list, so a list never mixes pull requests, pages and tickets. The row no
  longer wraps onto a second line or gathers chips into one "+20 more".

## [0.9.509] - 2026-12-12

- The Overview shows the subagents the agent started this turn, one line each under what it is
  doing now: a green beating dot while it runs, a still green dot once done, red if it failed, with
  its description and how long ago. Click a line to read what that subagent said, newest first,
  and what it was asked; click again to fold it. It stays open while the agent keeps working.

## [0.9.508] - 2026-12-12

- A "+N" list on the Overview now really stays open while its agent works. 0.9.507 stopped
  scrolling from closing it, but every redraw still rebuilt the row and closed the list, about
  every few seconds while an agent runs.

## [0.9.507] - 2026-12-12

- A "+N" list on a card stays open while its agent works. It used to close by itself whenever the
  activity box scrolled to show a new step, and scrolling a long list closed it too.
- A list that opens upward shows its newest item at the bottom, next to the chip, and its oldest at
  the top.
- A pull request whose checks all passed but that GitHub still won't merge, because a required check
  never reported or a review is still required, now says "Waiting on checks", "Needs review" or
  "Changes requested" instead of Ready, and offers no merge. Review lists these PRs in their own section.

## [0.9.506] - 2026-12-12

- The Overview in the side panel shows what the agent made on up to three rows, every group in
  view before anything folds into "+N more".
- Pictures and videos saved on disk each have their own group, Images and Videos; PDFs stay Files.
- In every group the item created or changed last leads its chip and tops its list.
- ⌘; on an agent none of whose pages you opened yet opens its newest page or Rush share (else its
  newest PR) beside it, instead of saying there are no pages.
- A selected card is outlined in faint gold all the way round; the gold bar on its left edge is gone.
- Pointing at a small picture no longer floats a larger copy unless Settings > A card shows >
  Larger picture on hover is on; it is off by default.

## [0.9.505] - 2026-12-12

- In the Overview card's history, every row keeps to two lines. A click opens a long row in full
  and a second click folds it; the newest rows no longer spread out on their own.

## [0.9.504] - 2026-12-12

- On the Overview card, what you asked and your pictures stay in place while its history scrolls on
  its own; scrolling the history used to carry them out of sight.

## [0.9.503] - 2026-12-11

- The Overview card's ⋯ menu offers Send to background (⌘B) and Fork with a recap (⌘⇧S), each with
  its shortcut, above Close the tab. Rename leaves the menu: a click on the title renames.
- Fixed a 0.9.501 regression: an agent with no PR showed its Linear ticket as the row's first chip,
  so everything it made folded into one "+N more" list. What it made leads again; the ticket follows
  its PRs, or comes last.

## [0.9.502] - 2026-12-11

- ⌘D shows and hides the Overview on the right, from an agent tab, a page or anywhere but a
  text editor, where ⌘D still adds the next match. Showing it leaves focus on the agent. With
  Settings > Overview set to "At the top", ⌘D shows and hides the AGI panel instead.
- The page beside an agent moves from ⌘D to ⌘; (Ctrl+Alt+; off a Mac), in the agent tab and on
  the page. ⌘L stays the page's address bar, as in a browser.

## [0.9.501] - 2026-12-11

- The overview's history is one line per entry: a mark, the words and a short age on the right
  that shows on hover, with its clock in the age's tooltip. Clock times and day headings are
  gone. By default it lists only the agent's posts and asks; "N steps ▾" on the doing-now line
  shows every step, and Settings > History sets which one you get.
- Under the title, a session from Codex, OpenCode or Antigravity (no Claude recap) shows what you
  asked it. The images you pasted show as thumbnails, newest four first, and "+N ▾" lists every
  one with the words you sent alongside it.
- What it made is one chip per product: GitHub, Pages (local pages and their share links),
  Files, then any other site by its name, such as Claude, Linear, GitLab or Google Docs. Pictures,
  videos and PDFs the agent produced show under Files with a picture or a video's first frame.
  "+N more" keeps each product's rows together and scrolls. A PR row's commit count moved to its
  tooltip.
- Settings > Overview can put the overview at the top of the AGI panel instead of the right
  sidebar.
- The view switches are icons at the end of the first group's header. Cards are tighter: less
  padding, a smaller gap between cards, and no bottom row holding only the machine name (it is
  in the age's tooltip).

## [0.9.500] - 2026-12-11

- The front tab's overview (its title, Claude's recap, the timeline, what it made and the reply
  box) moves to the right sidebar, where Agents: Active Terminal was, and fills its height.
  The AGI sidebar is now just the session list, with nothing pinned above it. The old Active
  Terminal panel is gone, with its failures box, files, subagents and checklist.
- Settings > Cards > Activity bar on the overview draws the session's tool calls over time
  above its steps, with your messages numbered under it. Off by default.
- Settings > Show the session list is removed: the list is always shown.

## [0.9.499] - 2026-12-11

- The line between two groups in the Sessions list now sits halfway between them: 12px below
  the last card and 12px above the next group's icon, where it was 8px and 20px. The last
  group shown, including while you filter, has no line under it.

## [0.9.498] - 2026-12-11

- An agent you send to the background with ⌘B after it has finished keeps its card in its
  project, marked ☁, instead of disappearing. agents-cli parks it rather than starting a new
  turn, and a click on the card resumes it. When the card is snoozed, the "snoozed · Show" line
  now counts it. Needs agents-cli 1.23.92.

## [0.9.497] - 2026-12-11

- Session cards have four views, from least to most: Minimal (the title row), Compact (the
  title row and what it made), Default (the title row, the agent's latest update or words, and
  what it made) and Extended (everything Settings > Cards turns on, answers to an ask included).
  Default is what Compact was; what Default was is now Extended. The switches above the list,
  ⇅ > View and Settings > Sessions list all four. Home always shows Extended cards. If you had
  chosen Compact, you now get Default, which shows what Compact did.
- A page the agent shared, with no title of its own, is named after its shared link on the
  card's row and in Home's artifacts, and opens that link from both. Before, a plan saved in
  the folder of a shared prototype showed as "plan.md" and Home opened the plan file instead
  of the prototype.

## [0.9.496] - 2026-12-10

- ⌘B in an agent's tab sends it to the background: the tab closes and the agent keeps
  working. Its card stays in its project's group, after the tabs, with ☁ before the title.
  Clicking the card (or Enter on it in ⌘K) opens a tab joined to the same running agent.
  If agents-cli cannot detach it, the tab stays and says why.
  On Linux and Windows the key is Ctrl+B, which an agent's own Ctrl+B (Claude Code's
  "background this command", tmux's prefix) no longer receives in an agent tab; rebind it in
  Settings > Shortcuts if you need that.
  Before, that click was refused with "it is still running … so nothing was started". ⌘B in
  an agent's tab no longer shows or hides the side bar. Agents: Attach is gone; the card does it.
- ⌘W still closes a tab and stops its agent, so nothing keeps running unseen.
- An agent sent to the background after it has finished is snoozed: its card is hidden until
  it does something new. ⌘-click's bar says Snooze instead of Hide. One faint line under the
  list says how many are snoozed, and its Show brings them back.
- ⌘⇧S in an agent's tab forks it. The new agent reads the session (`sessions <id> --markdown`),
  says in two lines what it knows and waits for your question, instead of carrying on the work
  (needs agents-cli with the same change). ⌘⇧S was New Shell, which is now in the command
  palette only. Continue in New Session (⌘⇧Y) is gone.
- Settings > Shortcuts lists the core keys first (Send to background, Close, Fork, Reopen
  last closed, Find a session), then the new-agent keys, then Talk to the Lead. Clicking a key
  opens Keyboard Shortcuts at its command, so you change it there.
- The Lead's microphone no longer starts from ⌥Space, which fired whenever a dictation app's
  Option key met a space. It has no key by default; its 🎤 still works, and Settings >
  Shortcuts gives it one.

## [0.9.495] - 2026-12-10

- ⌘K searches this window's sessions only: the ones with a tab here or started in one of its
  folders. A search that also matches sessions from other windows ends in one "N matches in
  other windows" line, which shows them when clicked. The footer reads "This window's sessions
  · asks first".
- ⌘K finds a session by a PR or ticket number in any form (`282`, `#282`, `pr 282`,
  `PHNX-4714`) and by a state word (`asks`, `running`, `idle`, `ended`). What you typed is
  highlighted in yellow wherever the row shows it (the title, a PR or page chip, the line
  under it), as a browser's find does. A row matched only by something it does not show,
  such as one of your prompts, shows that text on its second line with the match highlighted.
- Turning Groups off now gives one list instead of grouping by workspace. Starred sessions
  come first, each once, with no header or divider, then the rest in the list's sort, ended
  last. A saved "By where it runs" choice reads as off.
- Drag a starred card up or down among the starred ones to reorder them (a grip shows on
  hover). The order is saved and used everywhere: the one list, the Favorites group and ⌘K.
  ☆ on a card's hover adds it to the bottom of the starred ones.
- Every card's title row ends in the same three slots: ☆ or ★, the age, and the state dot at
  the right edge, so the dots line up in one column. Every card now shows its age there (how
  long it has waited, if it asks). The same slots are on the pinned card, whose ⋯ takes the
  age's place on hover, and on ⌘K's rows; the pinned card's icons are smaller.

## [0.9.494] - 2026-12-10

- A card's title keeps its width on hover: ⧉ and ☆ hold a small slot just before the state,
  unseen at rest but for a starred ★, so the title no longer shortens or jumps when you point
  at it. The icons are smaller and sit closer together.
- A listed card has no ⋯ menu. ⧉ already copies the session id and folder in its handoff; to
  close a tab or hide a card, ⌘- or Shift-click it (or Shift+Enter on a focused card) and use the bar, which now appears from one
  selected card. The pinned card keeps ⋯ with Rename and Close the tab (or Hide), and Home's
  peek names the machine.

## [0.9.493] - 2026-12-09

- Every card says its state with one dot and no words, in four meanings: green with a heartbeat
  while it works (also while it waits on its own work, or runs with no transcript), pulsing amber while it asks (red when it is blocked or urgent), a still green
  dot once it is done, and gray otherwise. Hover the dot for the exact words ("✓ Done", "Not done"
  and what is left, "Goal met", "No transcript"). The pinned card uses the same dot in place of
  "Asks", "✓ Done" and "Not done", and ⌘K's rows show the same dot beside the age.
- A PR chip in a card's Made row shows the same dots instead of a word: still green when merged,
  a heartbeat while checks run, red when it needs a fix (failing, conflicts, changes requested),
  gray otherwise. A ready PR keeps its merge ring, and a closed PR's number is struck through.
  The word stays on the dot's hover and in the chip's ▾ list.

## [0.9.492] - 2026-12-09

- A link on any session card now opens where Settings > A page from an agent opens says
  (floating over the agent, right of it or below it), as one on the pinned card always did.
  Before, a page, PR or ticket on a listed card, in its `+N ▾` list, on Home, in ⌘K or in the
  Active Session sidebar opened as an ordinary editor tab. The page joins that session's own
  pages (⌥↑ ⌥↓, ⌥L), including a session on another machine or one that ended.

## [0.9.491] - 2026-12-09

- A session agents-cli sees running but whose transcript it cannot read is a gray dot on its
  card, in the list, on Home and on the pinned card, instead of the long "Running · no
  transcript" pill. Hover the dot for "No transcript"; ⌘K says "No transcript" too.

## [0.9.490] - 2026-12-09

- ☆ shows only while you hover a card, beside ⧉, and stays as a gold ★ once the session is
  starred. The pinned card uses the same ☆, so the agent logo is just a logo again (no small ★
  under it, no click to star) and ⋯ no longer has Add to Favorites.
- A listed card whose done-check found work still open now shows its gray idle dot, with what is
  left on the dot's hover, instead of a red "Not done" pill. Red is kept for cards that are
  blocked or ask something urgent. The pinned card still says "Not done".
- The pinned card's title row lines up: the state dot, ☆, the age and the hover icons all sit on
  the title's first line.

## [0.9.489] - 2026-12-09

- Copying a session (⧉ on a card, or a click on the pinned card's title) gives another agent
  enough to pick the work up: the title; the session id, harness, machine and folder; what you
  asked (and your latest ask, when it differs); where it got to (Claude's recap, else its last
  three messages); a "Stopped:" line when its last message was a usage limit or an API error;
  every PR, page and shared link it made, with its URL; and the `sessions <id> --markdown` command
  that prints the whole transcript, with `--host` for a session on another machine. Before
  this, a session that hit its weekly limit with no recap copied only that limit line as its
  summary. The agent's words now keep their underscores ("America/Los_Angeles", not
  "America/LosAngeles").

## [0.9.488] - 2026-12-09

- Every listed card shows ☆ just left of its status dot; one click stars the session (a gold ★)
  and a second click unstars it. ⧉ appears to its left on hover. The small ★ on the logo and the
  one after the title are gone from listed cards, and so is ⋯ > Add to Favorites there; the
  pinned card still stars from its logo or ⋯.
- A listed card whose goal is met while it still asks reads as done: a plain card with ✓ where
  the ringing amber dot was, and no red wait. Its question is on the ✓'s hover, and under it in
  Default. An ask agents-cli ranks high or urgent stays red, and the pinned card still says Asks.
- The pinned card stays at the top of the panel while the session list scrolls under it.

## [0.9.487] - 2026-12-09

- A folder of pages in the Pages tab draws its four small icons apart again, with the tile
  showing between them. An icon that needs a dark backing (a white favicon, or one that turns
  white while the system is in dark mode, such as Buffer's) used to grow 6 px past its slot, so
  four of them fused into one dark block. The backing now fits inside the icon's size
  everywhere: on a single page's tile, in an open folder, and in Recent.

## [0.9.486] - 2026-12-09

- ⌥L lists every page an agent opened, by title, with the one showing marked; pick one and it
  shows, floating or beside the agent. The floating window has no tabs of its own (VSCodium
  draws them there only when every file floats), so this is how to see them all at once. The
  status bar's "Page 2 of 3" now mentions ⌥L too.

## [0.9.485] - 2026-12-09

- Compact shows one line under each card's title: the agent's latest update, or its latest words
  when it has posted none.
- A listed card's state is its dot alone when it asks (amber, with a ring) or is idle (gray), as
  it already was while working. The word is on hover.
- Listed cards no longer show "N left". What is left is the pinned card's "Next:" line, and the
  Active Session sidebar still counts it; "✓ Goal met" still shows.

## [0.9.484] - 2026-12-09

- A page from an agent can float over the agent, in the same overlay window Keyboard Shortcuts
  opens in: Settings > A page from an agent opens > Floating over the agent. Nothing resizes,
  so the agent's text never rewraps. Esc, its ✕ or ⌘D hides it and puts you back in the agent;
  ⌘D brings it back, and ⌥↑ ⌥↓ cycle through that agent's pages inside it.
- With two or more pages for an agent, the status bar says which one shows ("Page 2 of 3")
  and how to reach the others.

## [0.9.483] - 2026-12-09

- A Pages folder no longer blurs the page. A click on its tile drops it open right under the
  tile, with a notch pointing at it, in 100 ms; the rest of the page stays as it is. A click
  outside it, on its tile again, or Esc closes it.
- Each small icon on a folder's tile is its page: a click on one opens that page straight
  away, and while the pointer is over it the name under the tile shows that page's name.

## [0.9.482] - 2026-12-09

- A stack in Pages is a folder, as on an iPhone: its tile shows its first four pages small, and
  a click anywhere on it opens the folder. It grows out of the tile to the middle of the tab,
  over a blur of the page behind, with the site's name above it; a click outside it or Esc
  closes it. Its pages no longer open straight from the tile (typing a page's name still does),
  and the corner button is gone.

## [0.9.481] - 2026-12-09

- Pages shows the pages you star with the built-in browser's own ☆ (its address bar) beside the
  ones you pinned, so one star is enough: a Buffer channel starred in the browser joins the
  buffer.com stack. Unstar it in the browser to remove it; renaming it pins it, moving any page pins
  every starred one where it shows, and a pinned page keeps its ✕. The browser keeps favorites per folder, so each window shows its own;
  Home's Pages box shows only what you pinned.

## [0.9.480] - 2026-12-09

- Pages (⌘⇧B): your pinned pages from one site are one tile, a stack named by the site
  (buffer.com, github.com). Its first three pages are on the tile, one click each; its corner opens
  all of them in a panel over the grid, where you rename or unpin one, and nothing under it moves.
  Esc or a click outside closes it. A file, localhost or an IP address stays a tile of its own.
- Dragging a stack, or ⌥← ⌥→ on it, moves all its pages together.
- Typing a word in Pages' filter reaches pinned pages too, inside a stack or not: Enter opens the
  first pinned page with a word that starts with it, before any Recent match. The hint names it
  ("Enter opens TikTok") and outlines its tile. Pages inside a stack keep the order you pinned them in.

## [0.9.479] - Unreleased

- A row of switches between the pinned card and the session list: Minimal, Compact or Default,
  then Groups. They set the same View and Group by topic as ⇅ and Settings, so the choice is
  remembered in the same place.
- New view, Minimal: each listed card is one line, its title, its state and its age.
- Compact keeps the agent's latest update under the title, as Default does.
- The update line drops its "Update", "Important" or "Blocked" word and its second age (the age
  is already at the card's bottom right). An important or blocked post stays bold; a routine
  update is regular weight.
- The pinned card leads with the goal ("Next: … · N left"), then any open ask with its answers,
  then Claude's recap and the timeline; what the agent is doing now and its command come after
  them. The panel icon that opened the Active Session sidebar is gone from it.

## [0.9.478] - Unreleased

- A page you open from an agent shows to its right again, as in 0.9.475: below the agent it only
  got half the height and was hard to read. `agents.links.tabs` defaults to `beside` again.
- Settings > Pull requests, pages and more > A page from an agent opens: Right of the agent,
  Below the agent, or In a browser tab. It is the editor's `agents.links.tabs`, so the editor's own
  Settings shows the same choice. A page that is showing moves at once.
- After a reload or an extension update, the page panel no longer leaves its page behind where
  it was, where ⌘D could not hide it. The page comes back in the current placement.

## [0.9.477] - Unreleased

- A page you open from an agent now shows below the agent instead of to its right. The tab strip
  keeps all its agent tabs and the terminal keeps its width, so ⌘D no longer rewraps the agent's
  output; it only gives the agent its height back. A second link, ⌥↑ and ⌥↓ replace the page in
  the same place.
- `agents.links.tabs` has a new default, `below`. Set it to `beside` for the page on the right,
  as in 0.9.475.

## [0.9.476] - Unreleased

- The pinned card leads with what the agent is doing now. Its title row says the state in words:
  a breathing green dot and how long the turn has run, "Asks" and the wait, or "✓ Done" and the
  age. Under it is one line picked by that state: what the agent is doing and the tool it runs,
  its question and answers, or its latest words. A finished question no longer leads the card.
- The recap is two lines, its age on hover. The goal reads "Next: <item> · 2 left" instead of a
  "2 left" chip, with the whole goal on hover.
- Activity is one timeline, newest first, with no heading and no Updates / + Messages / + Tools &
  reasoning switch: your messages, the agent's words and updates, and its asks. An important update
  is bold with ★, and an ask you answered stays struck through with "you replied". Tool calls and
  reasoning are in the Active Session sidebar, which the panel icon in the title row opens (it
  replaces "Open the sidebar ›").
- What it made is the chips alone, without the "Made 12" label.

## [0.9.475] - Unreleased

- A link you click in an agent's tab, or on its pinned card, opens in one page panel beside that
  agent instead of another browser tab. A second link replaces the page in the same place. The
  panel follows the agent tab in front, so each agent shows its own page, and an agent with no
  page shows none. The pinned card marks the page that is showing beside it.
- ⌘D (Ctrl+Alt+D) hides the page and brings it back. Esc hides it while the page has focus.
  ⌥↑ and ⌥↓ flip through that agent's pages. ⌘S still hides the AGI panel while you browse.
- `agents.links.tabs` has a new default, `beside`. It needs the `browser` API proposal (Agents: Let
  Agents Use the Built-in Browser); without it, links act as `reuse`, as before.

## [0.9.474] - Unreleased

- A Made chip's `+N ▾` list, and the row's `+N more ▾`, is one row per item again: no "Opened by
  this session", "Touched" or "Pages and docs" headings, and no gold edge beside what the session
  made. What it made still comes first, in bold.

## [0.9.473] - Unreleased

- The pinned card shows what the session made the way a listed card does: "Made 13", then one
  chip per app (shared pages, PRs, the ticket, pages) with its newest item and `+N ▾`, and
  `+N more ▾` for what does not fit, instead of a long row of every item that scrolled sideways.
  Settings › What it made › Previews still shows the tiles.
- ⌘⇧B opens Pages again: an editor tab with a field that filters Recent or opens a typed address,
  your pinned pages as tiles (rename one by clicking its name, drag to reorder), then Recent from
  the built-in browser's history. Your pins are the ones Home's Pages box shows. In 0.9.472 ⌘⇧B
  opened a blank browser tab instead.

## [0.9.472] - Unreleased

- A screenshot you paste into a message (Cmd+V's `zion:/…/attachments/x.png`) shows as its thumbnail in
  the pinned card's Activity, where the path was, so you can see which screenshot went with which
  message and spot one pasted twice. A click opens it. It is looked up by file name in this machine's
  `~/.agents/.history/attachments/`; a screenshot not there stays as its path.
- ⌘⇧B opens the built-in browser in a new tab again. It had fallen back to the editor's Run
  Build Task when the Pages tab went away in 0.9.459.

## [0.9.471] - Unreleased

- A Made row's PR lists say where each PR stands in one line: `#580 The stop judge… · Ready · 4 commits · 23h`,
  `Merged · 3 commits · 2h`, or only `Closed`, with the time since it last changed (or merged). What the
  session made comes first and stands out: a PR list reads "Opened by this session" over the PRs it
  opened, with a gold edge and bold titles, then "Touched" over the PRs it merged, reviewed, commented
  on or edited, muted and led by that word; a shared-pages list reads "Created" over its own pages, then
  "Linked". A chip led by something the session made carries the same gold edge. A PR agents-cli has not
  read yet still shows, without a status. Needs agents-cli 1.23.74 or later, which sends `prFacts` on
  the session row.
- Activity's Updates no longer reads as empty for an agent that has not posted, which is most of
  them: it shows that agent's messages, as + Messages does, under one line that says "No posts
  yet; showing its messages". Once the agent posts, Updates shows only its posts again; with no
  messages either it says "No updates from this agent yet."

## [0.9.470] - Unreleased

- The pinned card's Activity shows every update the agent posted, in its place among the steps:
  tinted gold for an Update, amber for Important and red for Blocked (until you write after it),
  with its title in bold and one line of its body, under a day line wherever the day changes.
  The card no longer draws a separate update line above its latest words. Activity's header
  picks what it shows: Updates (only the agent's posts), + Messages (the default) or
  + Tools & reasoning, which reads that session's tool calls and reasoning once per click.
  Needs agents-cli 1.23.73 or later, which sends `updates` on the session row in place of
  `latestUpdate`.

## [0.9.469] - Unreleased

- A Made row short of room no longer shrinks chips to a bare icon, which read as a lone file icon
  in a box. Chips that do not fit move whole into one `+N more ▾` at the end of the row; it lists every
  item they held under its app's heading (Pull requests · 2, Tickets · 1, Pages and docs · 1), each
  with its title, a PR's word in its color and its age, and a row opens as the chip did. The ticket
  and pages go first, then shared pages, then the lead's title shortens, and a PR goes last. A card
  whose Made read has not arrived yet uses the same `+N more ▾`.

## [0.9.468] - Unreleased

- A session card's Made row is one chip per app on one line that no longer scrolls: shared pages,
  pull requests, the Linear ticket, then pages and docs. A chip shows the item the agent's latest
  reply names, else the newest; `+2 ▾` lists the rest with each one's state and age. Titles stop at
  120 px, shared pages carry the Rush or Claude mark, and the “ and ● markers are gone: what you
  have not opened is bold with a small dot on its icon. On a narrow panel the ticket and pages
  fold to their icon first and the lead keeps about 8 characters of its title; a PR's number and
  word are never cut (it folds whole, outlined in its verdict's color, only as a last resort). The
  card's hover icons now show in place of its machine and age, so the row keeps their room for chips.
- Reader: a Markdown file's frontmatter shows as metadata fields and is saved exactly as written.
  It was being read as part of the document, so the first edit to a file such as a SKILL.md turned
  its YAML into headings.
- The extension no longer adds Swarm instructions to a workspace's CLAUDE.md when it finds none of
  Claude, Codex or OpenCode on its PATH, as in an editor opened from the Dock.
- Generate Commit: `agents.ignoreFiles` matches whole names inside the repository, so the default
  no longer skips `.github/`, `.gitignore`, `scripts/build.sh` or `src/outline.ts`. Staged files
  are described as new, modified or deleted, and an agent's "Error: …" is never used as the message.
- Review: "+N drafts" shows the drafts. An Issues row and today's ☀ match a ticket's whole id, so
  PHNX-46 no longer picks up PHNX-4676.
- A session card never shows your own message as the agent's words, and the status bar reads a
  session's live row when an older one from another machine is still listed.
- Merging from the Active Session sidebar names the registered project, not the checkout's folder.
- Close Terminal With Recap asks for what was done, its evidence and what is left; its guidelines
  file was missing.
- With automatic tab names off, a tab stops looking for its session once it has found it.
- The newest nvm Node is chosen by version number (v22.11 over v9), and the symlink command counts
  only the links it made.

## [0.9.467] - 2026-12-06

- A session card says how far the agent is from its goal: "✓ Goal met" in green, or "3 left"
  in amber, on the title row of an idle card and beside a question. Hover it for the goal,
  what is left and what the agent showed as proof. The goal is the session's latest `/goal`,
  else its first request, judged at every stop by the same hook that decides whose move it is.
  Needs agents-cli 1.23.72 or later and the `.agents` stop judge that writes it; without them
  cards read as before.

## [0.9.466] - 2026-12-06

- A session card shows the agent's latest update for you, the last thing it posted with
  `agents feed post`, as one line above its latest words: a small colored word, the update's
  title and its age, with the full update on hover. "Update" is gold, "Important" amber, and
  "Blocked" red until you write to the agent. Settings > A card shows > Agent's latest update
  turns it off. Needs agents-cli 1.23.71 or later, which puts `latestUpdate` on the session row.
- A session whose agent posted that it is blocked now stays Blocked across reloads and on every
  machine, read from the session row rather than the last day of the activity stream. With an
  agents-cli older than 1.23.71 no card reads Blocked; agents-cli updates itself within a day.

## [0.9.465] - 2026-12-04

- Clicking a session card, its focus or resume icon, or a row in Resume Session no longer pops
  a "Focused …" or "Opened …" notification when the tab is in this window: the tab is the
  answer. A focus or open in another window still says which, and a failure still shows its
  reason as an error.

## [0.9.464] - 2026-12-04

- Shared pages lead what a session made. Every share.getrush.ai page and Claude artifact an
  agent linked, in any reply and not only its last, shows first in the card's Made row, the most
  recently shared first, and on Home's Artifacts in the order they were shared. A shared page you
  have not opened carries the unread dot. Needs agents-cli with `sharedLinks` on the session row.
- The Active Session sidebar's Made shelf shows those shared pages too, first, each opening its
  link.

## [0.9.463] - 2026-12-04

- Fold any panel on Home: − at the top right of Needs you, Pages, Artifacts, Review and Issues
  folds it to its header line, and + opens it again. A folded Review still counts its PRs that
  are Ready, Failing or in conflict. Home remembers what you folded, and the filter still finds
  what a folded box holds.
- Hide a right-column box from Home with the eye on its header (it shows on hover); Undo brings
  it straight back, and Settings > Pull requests, pages and more > Home shows turns it on again.

## [0.9.462] - 2026-12-04

- Home's columns scroll on their own: Needs you and the right column stay in view while you
  scroll the sessions, and each scrolls inside itself when it holds more than fits.

## [0.9.461] - 2026-12-04

- A forked session's card marks the fork with a drawn fork icon, the shape GitHub uses, in place
  of the ⑂ character; its tooltip still names the session it came from.
- On hover, a card's title highlight ends before ⧉ instead of running under it.

## [0.9.460] - 2026-12-04

- Home's Artifacts shows what your agents shared and wrote, not PR numbers: PRs stay in Review.
  A page an agent shared on share.getrush.ai shows that link above its headline, and a shared
  page or Claude artifact its latest reply links is a tile of its own that opens the link.
- A card's Made row names the shared pages its latest reply links, first, with a link mark.

## [0.9.459] - 2026-12-04

- One page instead of two: Agents: Sessions (⌘⇧K) is now Agents: Home, an editor tab named
  Home with no Sessions | Artifacts switch. Its filter narrows everything on it, and Enter on a
  typed address opens that page.
- Home's right column holds what the Pages tab and the Artifacts view held. Pages lists your open
  browser tabs, then Pinned and Recent (☆ pins a recent page, ✕ unpins); Artifacts shows the six
  newest, and All shows the rest in place. The right column shows in Grid; Columns keeps the
  whole width for sessions.
- Home's right column adds Review and Issues: the open PRs Review last read, Ready first with
  their merge ring, and the tickets the Issues read holds, five each; All opens the panel's tab.
- The Pages tab and ⌘⇧B are gone; ⌘⇧B is the editor's own again. Pins keep their names, but
  renaming and reordering pins went with the tab.

## [0.9.458] - 2026-12-04

- A card's title row is its title and its state, nothing else. The time moved to the end of
  the card's last row, after the machine (`s1 10h`), and is never more than three characters
  (`12s`, `7m`, `10h`, `3d`); the exact wait is on the card's hover. ⧉ shows on hover just left of
  the state, so hovering never hides the time or moves the pill. A reconnecting tab's
  own duration moved to the machine's hover.

## [0.9.457] - 2026-12-04

- A card says when this machine's tab onto a remote session is reconnecting or gone, with no
  new row and no button: a small turning arc and how long before the machine (`⟳ s1 15m`)
  while the tab waits for the host, a crossed-out tab before it (`⌧ s1`) once the tab died
  with the agent still running. A click on a gone card, or its ▶ on hover, opens a tab that
  joins that agent (`agents ps focus`), never a second copy. A section that lost tabs says
  "N without a tab" beside its count, and Reopen all shows on the header's hover. Needs
  agents-cli with `connection` on the observer entry (PHNX-4685).
- A card no longer grows or shifts under the pointer: the hover icons sit inside the card's
  last row and the copy icon takes exactly the age's slot.

## [0.9.456] - 2026-12-03

- ⌘S (Ctrl+S) over a built-in browser tab hides the AGI panel so the page gets the whole
  window, and ⌘S again brings it back with focus still on the page, as in Arc. It works
  wherever the panel sits, in either sidebar. A page that saves with ⌘S (Google Docs, Notion,
  Figma) keeps it, and in a text editor ⌘S is still Save. ⌘⇧S still opens a new shell.

## [0.9.455] - 2026-12-03

- Sessions (⌘⇧K) is the home page: on a wide tab, Needs you sits on the left, every session
  grouped by topic in the middle, and a rail on the right lists the pages open in the
  built-in browser and the six newest artifacts. A page says which session made it; a click
  brings its browser tab forward. All opens Artifacts. On a narrow tab the rail sits above
  the topics. Open pages need Agents: Let Agents Use the Built-in Browser.
- ⌘⇧H (Ctrl+Shift+H) no longer opens a new agent split below, so the editor's Replace in
  Files has its shortcut back. Agents: New Split (Below) stays in the command palette.

## [0.9.454] - 2026-12-02

- Sessions (⌘⇧K): one toolbar with Sessions and Artifacts, the filter (/ or ⌘F), Grid or
  Columns, and ? for the keys. The four filter views are gone.
- Needs you comes first, gold and foldable: every ask, stall or blocked agent, then every idle
  session whose last turn ended on a question (Asks) or left work undone (Unfinished), with the
  agent's own sentence. Each answers in place: its choices or a reply line, sent with one
  `agents feed answer`, or typed into its tab here; the card then says Sent.
- Columns pins Needs you at the left and packs the topics into columns that scroll sideways.
- A card's header holds peek, copy and ⋯; its age moved to the bottom (gold while it waits on
  you); ⋯ opens over everything and says the folder and machine. Your steps show your picture.
- Peek (its icon, or Space): what it asks, its last words, when it was last active, tokens,
  running time, tool calls, subagents, files changed and its last steps, beside the board. A
  click anywhere else on the card, its question included, still goes to the session.
- A click on an ask's box outside its words and buttons did nothing: the answer-undo setting
  on the box was taken for the Undo button.
- Keys: j and k move, n goes to the next one that needs you, Enter goes, r replies, 1 to 9
  pick an answer, Esc closes the peek.
- Artifacts: every page, image, document and PR the sessions made, newest first.
- Chip rows scroll under the mouse wheel and fade at the edge while more is hidden.
- The filter splits what you type on spaces; it split on the letter "s", so a search with an
  s found the wrong cards or none. ⌘K's "Made ·" line, which points at the matched page, had
  the same bug.

## [0.9.453] - 2026-11-27

- Sessions (⌘⇧K): one click on a card goes to its session; the drawer is gone. Each card
  shows its last three steps under its question.
- Resting the pointer on a Sessions card shows that session in the AGI panel's pinned card,
  without bringing any tab forward. Moving off the page gives it back to the tab in front.
- The pinned card's recap reads like a step: its age, two lines, no "Recap" label. A step
  that starts with "Recap:" drops the word.
- The Sessions tab uses the AGI sidebar's icon.

## [0.9.452] - 2026-11-27

- Sessions (⌘⇧K, Agents: Sessions): every session in the project as the sidebar's own cards in
  an editor tab, in a grid, grouped the sidebar's way, with the filter on top and four views:
  All, Needs you, Ready to merge, Something unread. A card opens a drawer with its question
  and answers, the whole recap, every step, the reply box, Focus its terminal, and everything
  it made or named. Esc closes it. ⌘⇧K no longer runs Spawn with Context, which stays in
  the command palette.
- A card's Made row lists every PR with its state in words (Ready, Failing, Conflicts,
  Checks running, Draft, Merged), the PRs its latest reply names first and marked “, and each
  page by its headline instead of a folder count. Green means only Ready; red means Failing,
  Conflicts or Changes requested; everything else has no color.
- Each page says when the agent last changed it, and each PR when it opened or merged. A still
  dot and bold mark one you have never opened, and "changed" one that changed after you
  opened it. Nothing moves.
- A Ready PR's chip ends in Review's merge ring: a click merges it with your Settings method
  after the 5-second Undo, then the chip says Merged.

## [0.9.451] - 2026-11-26

- Pages: type an address and press ☆ at the end of the search box to pin it without opening
  it first.
- Recent lists the built-in browser's whole history, 30 pages at a time; Show more adds the
  next 30.
- Arrow keys move between your pages: ← → in order (turning the page at its edge), ↑ ↓
  between the two rows, down into Recent and back up to the search box.

## [0.9.450] - 2026-11-26

- Pages: typing in the search box filters Recent only; your pinned pages always show. Enter on
  a word opens the first page Recent matched, never a pinned one.
- Your pages take at most two rows. More go on further pages: ‹ ›, the dots under them, or a
  two-finger sideways swipe turn the page. Hold a dragged page over ‹ or › to drop it on
  another page; ⌥← ⌥→ carry it across the edge. The section keeps its height, so Recent
  stays put when the page turns.

## [0.9.449] - 2026-11-26

- Pages: drag a pinned page onto another to reorder your pages; a gold line shows where it
  lands. ⌥← and ⌥→ move the focused page one place. The order is saved, so every window
  shows it.
- The Pages tab has its own icon, a grid of four tiles, instead of the editor's blank
  document icon.

## [0.9.448] - 2026-11-24

- The Marketplace and Open VSX page is written for someone installing the extension: what it
  does, two screenshots of real agents, the steps that work today, and what it touches (your
  editor, your disk, permissions, where code and keys go: no telemetry). The contributor
  guide moved to `docs/DEVELOPING.md`.
- Drag a session's card onto another topic's section to move it there. The section you would
  drop on gets a dashed outline; on the drop, agents-cli files the session under that topic on
  the machine it runs on (`agents ps topic`, agents-cli 1.23.54 or later), and the card moves
  when the stream reports it. "Moved to <topic>" floats at the panel's foot, with Undo when the
  card came from another topic. The topic
  you pick stays: the title job never changes it back. Cards drag only while sessions are
  grouped by topic; the pinned card and ended sessions don't move.

## [0.9.447] - 2026-11-24

- Rename a session by clicking its title, on the pinned card and on every card in the list.
  The title turns into a text box; Enter types `/rename` into the session's tab, Esc or
  clicking away cancels. Only Claude sessions with a tab in this window can be renamed; the
  pinned card's other titles still copy the session.
- Sections that need you come first: a section holding a session that asks moves to the top,
  the longest wait first, and its header says how many need you. ⇅ > Sections and Settings >
  Sessions > Order switch between Needs you first (the default) and Your order.
- The pinned card's Activity fills the card: steps show whole, newest first, while they fit,
  and the list stays on the newest step through redraws and resizes unless you scrolled up.

## [0.9.446] - 2026-11-16

- Move a section of the Sessions list up or down: hover its header and use ↑ or ↓. Your order
  is remembered; a new topic keeps its own place, and Settings > Sessions > Section order resets
  it.
- A click on a section's header now always folds it. A section holding your front tab's session
  used to stay open, so a one-session group ignored the click; that session is still in the
  pinned card.
- Ended sessions are off by default. Settings > Sessions > Ended sessions shows the last 10, the
  last 25 or all of them; a capped list says how many older ones it leaves out, and ⌘K still
  finds every ended session. ⇅ > Show > Ended turns the last 10 on and off.
- Settings is organized into six sections (Sessions, Cards, Header, Shortcuts, Pull requests,
  pages and more, Devices), with jump buttons at the top.

## [0.9.445] - 2026-11-16

- Sessions group by topic. A live session now sits under a group named for what it is about,
  such as "Rush Mac" or "Ahrefs SEO", so related sessions on different machines and windows
  read together. The name is the session's `workstream`, which agents-cli 1.23.51 or later
  writes with its title in one batched call; with an older agents-cli, or until a session is
  named, it stays in its place group as before. Turn it off with ⇅ > View > Group by topic.

## [0.9.444] - 2026-11-12

- Agents can drive this editor's built-in browser with the `browser` CLI they already use. Each
  open window is a profile in `browser profiles list` (`vscodium-agi-ext`, labeled
  `VSCodium window "agi-ext"`, with browser-cli 0.2.10 or later), and its pages open as editor
  tabs beside your work, where you can watch, type a captcha or take over. Nothing picks it on
  its own: you or your `.agents` rules name it. An agent sees only the tabs it opened, never
  yours. Run Agents: Let Agents Use the Built-in Browser once: it adds the extension to
  `enable-proposed-api` in `argv.json` and asks you to quit, since the editor reads that file
  only at startup.

## [0.9.443] - 2026-11-12

From the owner's 2026-11-11 11:18 PM screenshots of ⌘K:

- A ⌘K row's PRs, pages and images scroll sideways with two fingers instead of stopping at the
  panel's edge. Every one the session made is on the row; the side that hides more fades.
- A page is named by its title ("Where Rush signups come from, and what PostHog misses"), not
  `index.html`, with its path on hover. The title is the one the stream already carries from the
  page's `.artifact.json`.
- ⌘K finds a session by the titles and paths of the pages it made: "where rush sign" finds the
  session that made that page, and pasting a page's path finds the session that wrote it. Such a
  row outlines that page's chip, scrolls it into view, and says "Made · <title>" with your words
  marked, until the words change.
- A row with chips keeps its recap line for these explanations, so ⌘K stays two lines a row.

From the owner on 2026-11-12:

- Swipes over the pinned card can follow each other without a pause. A swipe used to be ignored
  until the trackpad had been still for 300 ms, so a quick second swipe did nothing; now a new
  swipe (faster, or the other way) counts 200 ms after the last one, while the trackpad's own
  momentum still never counts twice.

## [0.9.442] - 2026-11-12

- Swipe sideways with two fingers over the pinned card to move to another agent: forward goes to
  the next agent that needs you (as Agents: Next Agent That Needs You does), back to the tab you
  were in before, one further back on each swipe. The card still shows the tab in front and
  slides in from the side you swiped to. A row inside it that scrolls sideways, like what it
  made, still scrolls, and the swipe never takes the editor back a page.

## [0.9.441] - 2026-11-07

From the owner's 5:56 AM and 8:30 AM videos on the Project panel, after reviewing a prototype:

- The pinned card stays put. It shows the tab you are in and nothing else changes it: ‹ ›, ⇤ ⇥
  and "Tab 2 of 10" are gone, with their Settings. Agents: Next Agent That Needs You is still a
  command.
- The pinned card keeps one height for every session. Drag the grip under it to set the height;
  double-click to reset. Its recap and steps scroll inside it, what it made stays at the bottom
  in one row that scrolls sideways, and the reply box is always last.
- An ask is one line: the question, and the Lead's draft as one ★ button. ▾ opens the full
  question, every choice, Other… and Edit the draft. Without a draft the choices stay on the
  card. The "Asks · …" label and the "Blocks a merge · waiting 8m" row are gone: the card's
  color says it asks, and why is on the age's hover.
- An ask agents-cli ranks high or urgent (a High ticket, a long wait) is red, like a blocked one.
- A ★ on a listed card answers that agent from the list without changing the tab in front.
- ⋯ holds only actions: Rename, Add to Favorites, Copy session id, Copy folder, Close the tab.
  The host, tab, model, folder, account and project are on the age's hover.
- Hovering a card turns its age into ⧉ in the same spot. A click on the agent's logo stars the
  session; ☆ is gone from the hover icons. A click on the pinned title copies the session; Rename
  is in its ⋯.
- An ended card opens in place on a click, with ▶ Resume and how long it ran. Ended sessions with
  no title and nothing said are hidden behind one "N empty sessions hidden · Show" line.
- The recap on the pinned card shows three lines.

## [0.9.440] - 2026-11-06

From the owner's 12:05 AM notes on the Project panel's Ended group:

- An ended card no longer says "Ended · ran 1d 1h" or "Nov 4 7:00 PM → yesterday 8:42 PM". The
  group already says Ended; how long it ran and when are on the age's hover.
- Hovering a card no longer cuts its title: ☆, Copy, ▶ and ⋯ sit on the card's last row beside
  the machine, and the age stays put.
- ⋯ is always the last icon, after ▶ or ↗.
- An ended session is not offered ☆; one you already starred keeps ★ so you can unstar it.

## [0.9.439] - 2026-11-05

From the owner's 3:24 AM notes on ⌘K:

- A row no longer writes the app it runs in ("Ghostty", a window's name, "Terminal"). The app's
  icon sits under the agent's logo instead, named on hover, so what the session made starts the
  second line. Typing the app's name still finds the row.

## [0.9.438] - 2026-11-05

From the owner's 12:23 AM video and 2:21 AM note on the Project panel's header:

- One header row: the panel's own row of tabs is gone. VS Code's row above it now holds
  Sessions, Review, ⚙ and ⋯, and the shown tab's button is drawn pressed.
- The title is the project's name only, "AGI: RUSH": no milestone, and no "PROJECT:" prefix
  after you move the view into another sidebar.
- Settings > In the header turns Lead, Review, Issues, 🔍, ⇅ and ⇄ on or off, like the macOS
  menu bar. Lead and Issues start off; ⌃1–⌃4, a ticket tile and a Lead ask still open their
  tab. Settings > Session list holds View and Sort. The old Settings > Tabs choices are not
  carried over.
- ⋯ holds View, Filter and Sort…, Switch Project…, Move into New Window and Refresh.
- ⌘K is the one search: the session palette on Sessions, and the list's filter on Review and
  Issues, shown only while you filter.
- A session that asks puts an amber dot on Sessions' button and its count on the AGI icon.
- Undo and refusals float at the panel's foot for 6 s.

## [0.9.437] - 2026-11-04

From the owner's 5:57 PM video and 6:01, 9:42 and 9:49 PM notes on the Project panel:

- ⌘K rows are compact and roomier: no tab number and no device name, only the app a session
  runs in (another window's workspace, Ghostty, Terminal), and its age in one unit ("1d", "12h").
- ⌘K finds a title through a typo ("prpject" finds "Project member picker"), but only after
  every direct match, under "Close matches for …".
- 🔍 on Sessions opens ⌘K, which reopens holding your last words, selected. Review and Issues
  keep their own filter.
- ☆ is one click, on a card's hover icons and on ⌘K's selected row; it replaces Add to
  Favorites in ⋯.
- Enter on a session that runs in Ghostty or a terminal with no tab here opens it in place in
  ⌘K, with its question to answer, instead of a resume that agents-cli refuses.
- Settings > A card shows draws a real card under those sections, redrawn on every check, with
  ‹ › through sessions of different shapes and Listed / Pinned.
- No toasts: "Opening …", "Copied" and "Added to Favorites" are gone (the clicked thing rings,
  Copy turns ✓). An Undo or a refusal shows for 6 s in the header row's free space. Pages
  shows a refusal in its hint instead.

## [0.9.436] - 2026-10-27

From the owner's 1:19 PM video and 1:26 PM note on the Project panel's header:

- One header row, the same on every tab: the tabs, then 🔍 and ⇅ in the same place. Before,
  each tab brought its own controls (search only on Sessions, ⇅ only on Review), so the icons
  moved as you switched tabs.
- 🔍 turns the row into the filter field for that tab's list until Esc; each tab keeps its
  words. Sessions' separate filter row is gone, so the list starts right under the header.
- The project and its milestone move to VS Code's top row: "AGI: RUSH / 0.2.1 - Stable for
  running agents". The goal line is gone, and Issues' ⇅ picks which milestone it lists.
- ☀ "on today" is an item in Sessions' ⇅ (Only today's goal).

## [0.9.435] - 2026-10-27

From the owner, 12:45 PM: ⌘⇧B is where the browser starts.

- ⌘⇧B opens Pages, so your pinned pages are the first thing the browser shows; a click on one
  opens it in the built-in browser. New Secondary still has no default shortcut.
- New Split (Side) is back on ⌘⇧V.

## [0.9.434] - 2026-10-27

- A Review row no longer says its state in words: it is the title, "#4020 · agi-cli · 8d"
  and the ring. The ring's tooltip and the group header still name it, and a refused merge
  gives GitHub's reason in the red ring's tooltip.

## [0.9.433] - 2026-10-27

From the owner's 12:07 PM screenshot of the Review tab, drawn the way the AGI Menu draws PRs:

- Each PR row ends in one ring instead of Merge, Conflicts and Fix buttons: a green ✓ when it
  is ready, a red ! for conflicts or failing checks, an amber arc while checks run, a dash
  for a draft. The verdict was a colored word on the meta line ("Ready to merge", "Conflicts
  with main", "2 failing"); 0.9.434 drops it, so titles get the width.
- Merge is a click on the green ring: it fills with a merge mark on hover, drains for 5 s
  (click again to stop), spins while merging, then turns violet with "Merged". A merge that
  did not happen turns the ring red with the reason on the meta line.
- Fix is the agent's logo beside a red ring, shown on the row's hover.

## [0.9.432] - 2026-10-27

Pages, from the owner's 10:41 AM to 11:04 AM prototype rounds:

- ⌘⇧V opens Pages, an editor tab with the pages you open every day as one row of icons, each
  with your own name under it. A click on the icon opens the page in VSCodium's built-in
  browser in the same tab; ⌘-click opens a new tab. Settings › Pages swaps the two.
- Click a name to rename it; clearing the name brings back the page's own title.
- Recent lists the built-in browser's history, newest first; ☆ pins a page and ✕ on a tile
  unpins it. Typing filters both; a typed URL and Enter opens it.
- Every pin keeps an icon: the one VSCodium already saved, else the one the page declares,
  else the site's /favicon.ico, else a colored letter. An icon drawn for dark themes gets a dark
  chip so it never disappears on a light background.
- New Split (Side) moves from ⌘⇧V to ⌘⌥V.
## [0.9.431] - 2026-10-27

From the owner's 4:44 AM to 6:11 AM screenshots and 5:48 AM video on the Project panel:

- The Lead tab shows a turn the Lead took on its own, drafting answers for new asks, as the
  Lead's ("for new asks"), not as something you said. Needs agents-cli 1.23.45.
- The Lead tab updates itself when agents-cli writes its history; its ⟳ is gone. The speaker
  moved to Settings > Lead > Read answers aloud.
- Issues is one line per ticket: the assignee's Linear profile picture, the title (a long one
  scrolls sideways under the pointer instead of wrapping), and under it the priority in color,
  the id and the milestone. Needs linear-cli 0.33.0 for the pictures.
- The agent's logo on a ticket starts that agent in one click and, while a session works on
  it, opens that session. ▾ beside it picks another agent and where it runs (Auto, This
  machine, or Ask). ↗ opens the Linear page.
- A click on a ticket shows its description and the sessions on it, with no buttons or hints
  of its own.
- The milestone in the header is a menu: pick one to list only its tickets.
- Profile pictures (Issues and Review) download once into `~/.agents/.cache/avatars/` and
  are drawn from there, not fetched again per draw, window or restart.

## [0.9.430] - 2026-10-27

From the owner's 9:24 AM video on the Sessions tab:

- The pinned card's title has the row between ‹ › to itself and wraps to three lines, so you
  read all of it at sidebar width (it showed "S…" before). Its state sits beside it; the line
  under it is the machine, "Tab 3 of 17" and the age, then Copy and ⋯, always shown.
- A working agent is its green dot, without the word Running; Asks and Idle keep their word.
- Add to Favorites moved into ⋯, since starring is rare and Copy is the common action. ★ still
  shows after a favorite's title.
- No dot beside a machine name: a colored dot only ever says an agent's state.
- Group headers lose their row of state dots.
- A session in another repository says so on its last line, beside the machine
  ("agi-ext · s0"), instead of a row of its own.

## [0.9.429] - 2026-10-27

- Stop assigning Cmd/Ctrl+Shift+B to New Secondary. The command remains available for a custom shortcut, and Settings no longer advertises the removed default.

## [0.9.428] - 2026-10-22

From the owner's 8:50 AM video on the Project panel:

- Three states you can tell apart at a glance: Asks is amber with its slow ring, Blocked (an
  agent that says it is blocked, or one the CLI saw stall) is red with the same ring, and
  Running is green and breathes. An agent waiting on its own background work now reads
  Running, not a blue Waiting. Idle and ready-for-review cards lose their yellow tint, so amber
  only ever means an ask.
- Listed cards show an ask's question without its answer buttons; the pinned card keeps them.
  Settings > Asks on listed cards > With answers brings them back (that choice was also
  impossible to keep before: the setting read it back as the default).
- A saved Settings > State word choice is not carried over; the pill is on until you turn it off.
- Every card carries ⌘K's state pill beside its age (Asks, Blocked, Running, Idle), and the
  separate row of ▸ ⑂ ◉ background-work counts is gone: hover the pill to see that work.
  Settings > A card shows > State turns the pill off.
- Image previews have their own switch in Settings > A card shows, apart from PRs, tickets and
  folders.
- ⇅ on the list has a View choice: Default, or Compact, where each listed card is three rows
  (the title with its state and age, the agent's latest line, what it made).
- The pinned card's header is one row: ⇤ ‹, the title and state, where it runs, its place among
  the tabs and its age, › ⇥. Copy and ⋯ show on hover.
- This window's group is named by its workspace ("agi-ext 5"); the icon already says VSCodium.
- A filter bar at the top of Sessions filters the list as you type; ⌘K still searches every
  project.
- The pinned card is about a sixth shorter: a two-line recap with the full text on hover, and a
  shorter Activity box, so more of the list shows under it.

## [0.9.427] - 2026-10-22

From the owner's 6:42 AM video on the Project panel:

- The pinned card's header reads "● s0 · 2/10 · 4m ago": where it runs, its place among this
  window's tabs and its age, without the words "This tab". ⇤ and ⇥ beside ‹ › jump to the
  first and the last tab; Settings > ⇤ ⇥ on the pinned card turns them off. A long host name
  is trimmed to 14 characters.
- A card's ⋯ menu copies any value on a click, with a faint "copied" beside it and the menu
  left open. It says Host instead of Machine, the account's full email, and the project with
  its Linear project.
- The shell command a working agent runs is no longer under its words by default; Settings >
  Command brings it back. The pinned card's Activity box can be turned off (Settings >
  Activity on the pinned card).
- No separate Idle and Ready for review groups: a finished session with no tab here stays in
  its place, after what asks and before what works. Settings > Ready for review and Idle
  groups brings them back.
- The list's ⇅ menu sits on its first group header (in the header row when nothing is
  listed, so Show can always be turned back on) and holds Show, then Sort (Tab order, the
  default, Last active, Newest, Name); there is no grouping choice. This window's tabs are
  headed by the editor and workspace ("VSCodium agi-ext 5"), and Show calls them "Tabs in
  this window".
- The header row shows the project's next Linear milestone with its date and progress
  ("0.2.1 - Stable for running agents · Oct 23 · 12%"), the company goal in its tooltip. The
  goal line no longer goes blank after the panel is moved or popped out: the rebuilt page gets
  the last line at once; after a project switch the old project's line is cleared at once.
- ✳ Lead is the first tab. Settings is the last of the panel's title icons.
- Review: the header no longer grows "1 open · 9 drafts hidden" when the list arrives; hidden
  drafts are a "+9 drafts" line under the list.

## [0.9.426] - 2026-10-22

- A click on a Project panel card no longer opens the Active Session sidebar when you closed
  it. An open sidebar still switches to that session at once; a closed one shows it when you
  open it.

## [0.9.425] - 2026-10-20

- ⌘K finds a session by what was said in it, not only its title: the agent's latest reply,
  the question it asks, your last four messages, its newest steps, its recap and what you
  started it with. A row found that way shows the words around the match, the match in
  gold. Title matches still come first, and nothing new is read: the words are already on
  the session's row.

## [0.9.424] - 2026-10-19

- ⌘V, ⌘C and ⌘X work in the ⌘K search box and in the box that renames a session. Both boxes
  kept every key to themselves, so the editor's paste never saw ⌘V.
- A card and a ⌘K row show a green dot before the machine while the session's agent is
  running ("Running on yosemite-s0" on hover), so a red card that asks also says whether the
  agent behind it is still there.
- Clicking, pressing Enter in ⌘K or ↗ on a session that is still running somewhere with no
  tab on this machine no longer resumes it. Resuming started a second agent on the same
  conversation; now a notice says where it runs and nothing starts.

## [0.9.423] - 2026-10-19

- A card asks when the agent really asks. With agents-cli PHNX-4439, a Claude card turns red
  on any question the agent leaves you ("Tell me which ones to cancel" no longer reads Idle),
  or headed Not done when it stopped waiting on nothing that will wake it, and it stays red
  until someone answers instead of fading after 30 minutes. The question's own options show
  as buttons.
- The project Lead's suggested reply shows under the question as Lead … Send · Edit. Send is
  the same answer a button sends; Edit opens Other… holding its words. The Lead sends nothing
  on its own.
- An answer from a card, or `agents send`, now reaches a VSCodium tab whose agent runs on
  another machine. agents-cli puts the text on the session's row, the window that holds the
  tab types it, and the answer reports Sent only once the agent took it; otherwise the card
  says it was not delivered. Several lines go in as one paste. The `swarm-ext://…/inject`
  URI is gone.
- A reply from the reply box to Claude presses Enter only after the text is in, so a long
  reply is no longer cut at the first line.

## [0.9.422] - 2026-10-19

- Agent tabs no longer start with "CC", "CX" or another harness code: the logo already says
  which agent it is, so the whole tab goes to the session's name. Until the session has a
  name, the tab says where the launch is: "Placing…" while agents-cli picks a machine,
  "Starting…" when it runs here or on a machine you chose, then "New session" once agents-cli
  reports the agent running. Before, a new tab sat at "CC" with nothing else for as long as the
  launch took. The Active Terminal sidebar's card says "New session" too, where it said "CC".
- After a window reload, agent tabs still come back as Claude, Codex and the rest with their
  session, though the name no longer says which. A tab VS Code revives on its own comes back
  with only its name and its process, so the extension now finds that tab's record by its
  process.
- Settings > Session titles drops Labels in titles, Replace base title, Hide labels off focus
  and Full agent names. Each one only decided where the harness code went. Session id (the
  short id before the name) is off for new installs; your current setting is kept.

## [0.9.421] - 2026-10-19

- The Project panel responds at once. A card click moves the selection straight away. Clicks, tab switches and new session activity no
  longer stall for up to 3 seconds once a minute while the project list is reread; the list
  you had keeps showing and updates in the background. Review starts loading pull requests
  straight away instead of rereading the project list first. Activity in other projects no
  longer redraws your list.
- A long error in the panel, such as a Linear project id that is no longer live, wraps
  instead of running off the side.

## [0.9.420] - 2026-10-19

- When you ask the Lead something, the Lead tab now always scrolls down to your question and
  its answer. Before, when the question plus its "Working…" card was taller than 80 px, the
  tab stayed put and the newest turn was hidden under the ask box. If you have scrolled up to
  read, it still leaves you where you are.

## [0.9.419] - 2026-10-19

- A link an agent prints in its tab now opens as a tab in the editor's browser, like the PRs
  and tickets in the panels, instead of your default browser. Use the terminal's usual link
  click: ⌘-click on a Mac, or ⌥-click when `editor.multiCursorModifier` is `ctrlCmd`. To make
  this work, tabs the extension starts from now on print links as plain text, so a markdown
  link in Claude's answer shows its URL in parentheses after the text. Terminals you open yourself
  are unchanged, and `agents.links.openIn: browser` keeps today's behavior.

## [0.9.418] - 2026-10-19

- The Lead no longer reads its answers aloud unless you ask it to. A speaker beside ⟳ in the
  Lead tab's heading turns reading aloud on or off for every window, starting with the next
  answer (`agents.lead.speak`, now off by default).

## [0.9.417] - 2026-10-19

- ⌘K (and the search icon in Sessions) now opens a search drawn inside the Project panel
  instead of VS Code's picker. It lists sessions only, from every project, in a fixed order:
  favorites, then asks, running, idle, and ended sessions last, dimmed and marked Ended. Each
  row aligns its state, machine, age and tab to the right, and shows the PRs and pages the
  session made, the images you attached (click one for a quick look) and its recap's first
  sentence instead of the model. ↑↓ choose and Esc closes; Enter brings a tab here forward,
  a session running elsewhere forward where it runs (as its ↗ does), and resumes an ended one
  (as its ▶ does). Artifacts, tickets and PRs are no longer separate results.
- ☆ on a session card (it shows on hover, after the title) stars the session. A starred card
  keeps ★ visible, and a Favorites group right under the pinned card lists every starred
  session, each still in its own group too. Stars are yours, kept across reloads and windows.
  Settings > Session list > Favorites group turns the group off.
- A card whose agent has not said anything yet shows your prompt as "You: …", so it no longer
  reads as the agent's words.
- A click on the pinned card's title renames a Claude session: type the name, Enter types
  `/rename <name>` into its tab and the title follows when the session reports it; Esc cancels.
  Other harnesses have no rename, so their title says so instead. Agents: Rename Session now
  presses Enter as its own keystroke too, so its `/rename` is submitted rather than left typed.
- Clicking a card, a PR or ticket chip, a folder, an image or the pinned card's Made shelf
  rings what you clicked and says "Opening …" at the bottom of the panel until it has opened.
  The panel's notices (Undo included) no longer vanish when the session list redraws.
- Settings > Session list > Show the session list: off leaves Sessions with only the front
  tab's card and its ask; ⌘K finds every other session.

## [0.9.416] - 2026-10-19

- Open tabs lists every agent tab in this window, whatever project agents-cli filed its
  session under. A tab whose session has no project (an agent started in a folder outside
  the project) used to be missing from the list. Project attribution still decides which
  sessions without a tab here are listed, and the resume picker is unchanged. Such a tab also
  counts under a ticket's On it now and for Close all, like any tab in the list.

## [0.9.415] - 2026-10-19

- An idle session whose done-check is unchecked reads plain Idle again; only "✓ Done" and
  "Not done" take Idle's place. "Unverified" is gone from the cards, the pinned card and the
  Active Session sidebar.

## [0.9.414] - 2026-10-19

- The tab in front keeps its card in Open tabs, with the gold selected rail, as well as on the
  pinned card at the top, so switching tabs no longer reorders the list or makes a card vanish.
  The pinned card carries the answer buttons when that session asks; its listed card shows the
  question.
- The Sessions list no longer jumps to the top when you switch tabs. A card you click stays
  where it was on screen while the pinned card above it changes; a tab brought forward by the
  arrows, the command or the editor scrolls into view only when none of its cards shows.
- Settings > Session cards > "‹ › on the pinned card": Tab order (as before), Next that needs
  you, or Off. In Next that needs you, › goes to an agent asking you that you have not looked at
  since it asked, then one whose turn finished since you last had it in front, then the other
  idle tabs in turn, never one that is working; ‹ goes back to the tab you were on, like Back
  in a browser. Each arrow names its destination on hover.
- Agents: Next Agent That Needs You does the same from anywhere. It has no default key because
  Cmd/Ctrl+Shift+R is already Agents: Reload; bind it under Keyboard Shortcuts.
- Cards no longer show a "started: …" line. Settings > A card shows > First message brings it
  back, as the faint words alone.

## [0.9.413] - 2026-10-19

- The Lead is a tab in the Project panel: ✳ Lead, after Sessions, Review and Issues. It is
  the project's one Lead conversation (its history, then this window's turns): what you said
  and what it answered, with the tickets, PRs and sessions it named as links. What it runs
  to get there stays out of sight.
- Anything the Lead would change waits for your ✓: answering another agent, typing into a tab,
  starting an agent, acting on a PR, stopping a session. Each is a row with the exact words it
  will send; several have ✓ Confirm all.
- ⌥Space brings the Lead tab forward and starts or stops talking; the tab's reply box has the
  same mic, and Enter asks. Every ask tells the Lead which tab is in front and which tabs are
  open, so "this one" works, and the answer is read aloud (Settings: `agents.lead.speak`).
- The Lead's quick-input overlay and its editor tab are gone; the status bar opens the panel's
  Lead tab. Needs agents-cli with `agents lead ask --context/--speak` and the held Lead tools.

## [0.9.412] - 2026-10-18

- A session whose turn finished says whether its work is done, in place of "Idle": a chip on
  the card's title row reading "✓ Done", "Not done" (hover for the gaps in words, such as "a
  PR it opened is still open") or "Unverified" when nothing checkable backs it. It sits before
  the age on a card, right after the title on the pinned card, and in place of Idle on the
  Active Session sidebar's state line; no new row. Working, waiting and asking sessions are
  unchanged. Settings > A card shows > Done verdict turns it off in both panels. Needs agents-cli's
  `doneVerdict` on the row; without it the card reads Idle.

## [0.9.411] - 2026-10-18

From the owner's 8:59 PM recording: the Project panel takes less room.
- The project's name is the view's title ("PROJECT: RUSH"; ⇄ beside it switches it), so the
  panel's header is one row: the goal with its date (this week's goal and today's goal in
  its tooltip), then the tabs as icons, search and ⇅.
  Settings › Tabs turns Review and Issues off.
- The pinned card has no state row: "This tab · 2 · s1 · 5m ago" sits between ‹ and ›, and
  the state is the card's tint (its word in the tooltip).
- Made is one row of chips by default; Settings › What it made › Previews brings back the
  tiles. The same setting applies to the Active Session sidebar.
- ⇅ › Show › Open tabs hides the tabs open in this window; one that asks still shows.
- Every card has Copy (its title, session id, machine and folder, and its recap). A card whose
  tab is in this window has no ↗: its click already brings the tab forward.

## [0.9.410] - 2026-10-18

- The Project panel's Sessions tab pins the front tab's card on top, opened up (owner,
  2026-10-18): ‹ › at its top bring the tab before or after it forward, its own agent's
  question comes first with its answers, then its state, Claude's own recap ("Recap · 26 min
  ago", dimmed with "before your last message" once you have written since), what it made,
  every step with its time in a box that scrolls on its own (newest at the bottom), Open
  the sidebar ›, and a reply box with the mic. Made is the Active Session sidebar's shelf:
  every PR, the ticket and every ticket it created (agents-cli `createdTickets`), then its
  files; what it only acted on (`touchedPrs`, `touchedTickets`) follows as chips once
  agents-cli sends them, in both panels.
  The recap needs agents-cli 1.23.30 or later (`recap` on the row); without one the card
  shows the agent's latest words.
- There is no Asks group any more: a session that asks is a red card at the top of its own
  group, Open tabs for a tab in this window, by urgency and then how long it has waited.
- An editor tab shows at most 34 characters of the session's name, cut at a whole word with
  "…"; the card and the status bar show the whole name.
- A forked session has ⑂ beside its title (agents-cli 1.23.31 `forkOf`), never "fork of".

## [0.9.409] - 2026-10-18

- A session that opened several PRs shows a chip for each on its card and a tile for each in
  the Active Session sidebar; it showed only the newest. Needs agents-cli 1.23.30, whose rows
  carry `prs` (phnx-labs/agi-cli#3989).

## [0.9.408] - 2026-10-18

- The Project panel and the Active Session sidebar each have Move into New Window in their
  title bar, so either can sit on another monitor (owner, 2026-10-18). Its sidebar shows
  Bring it back here meanwhile, closing the window puts the panel back, and the window
  comes back after a restart.

## [0.9.407] - 2026-10-17

The owner's two videos from 2026-10-17 (3:08 and 4:39 AM) and the 5:18 AM screenshot, built from
the approved prototype:

- A card click brings the session's tab forward wherever its agent runs. A session on s0, s1
  or m1 with its tab in this window stayed behind the tab in front; only a local one came
  forward. ⌘K then Enter does the same, and Settings > Card click can keep the tab where it is.
- An editor-tab click moves This tab and the Active Session sidebar together, also for a new
  tab that has no session yet. With a plain shell in front the sidebar says so instead of
  showing the last session.
- A card shows its state as its tint: red when it asks or is blocked, green while it works,
  yellow when it is idle or ready for review. The status pill and the `⌘3` tab number are gone
  (the word is in the tooltip; Settings > State word brings the pill back), the PRs, tickets
  and folders stay on one row that scrolls sideways, and Close the tab moved into the card's ⋯.
- Settings > A card shows turns off the description, chips, machine, age or state word, down
  to a card that is only the logo and title on one line.
- An answer goes at once and brings that agent's tab forward; the 5 s Undo is now a setting
  (Settings > Undo before an answer is sent).
- The Project panel header is two rows: the goal sits beside the project, and the Sessions
  heading row is gone (search and ⇅ moved onto the tab row). Settings is the gear in the
  title bar, with Refresh inside it, and ⌃1–⌃4 switch Sessions, Issues, Review and Settings
  while the panel has focus.
- ⌘K lists sessions waiting on you first, under Needs you, and each session row shows its
  harness logo and its activity as a line of bars.
- The Active Session sidebar shows the agent's newest feed post under the title, in gold, and
  its posts are gold in the feed. Fork moved from the title into ⋯. The reply box stays at the
  bottom of the sidebar.
- Made shows a rendered page once when the row lists its source beside it (`plan.md` and
  `plan.html`), marked "from plan.md".

Also in this release:

- Terminal readiness (shell, prompt and agent ready, and shell adoption) is detected by one
  probe implementation. A window whose monitor connection is down now runs the same detector
  the monitor runs, instead of a second copy that could drift from it.
- Shell-adoption diagnostics have one writer to `~/.cache/swarmify/shell-adoption.log`; it
  records arming, forwarding and the adopted agent, no longer every 2 s poll.
- Clear and the startup auto-open relaunch a Claude tab on this machine (or on the device the
  tab runs on). They used `--device auto`, so a local tab could come back on another machine.
- The startup auto-open, Clear and the Reader's Ask Claude start every harness through
  `agents run` in the open workspace, like New <Harness>; Codex, Antigravity and the rest no
  longer start as their raw binaries there.
- Resume (Pick Harness) and Resume in Best Profile pass the workspace as `--cwd` and start in
  `--mode auto`, like every other launch.
- Go to Terminal draws each tab's last-activity time and first ask from the session stream
  instead of reading Claude, Codex, OpenCode and Cursor transcripts itself, so it opens without
  touching disk. The detail line no longer ends in a count of transcript lines, which the stream
  does not carry: `Ship the fix (42)` is now `Ship the fix`, and a tab with no first ask shows no
  detail instead of a bare `(42)`. Tabs whose session runs on another machine now show both too.
- Close Terminal With Recap asks the CLI's session index for the transcript
  (`sessions <id> --json`, once per use) instead of searching harness folders. The extension's
  transcript reader (`sessions.vscode.ts`) and its `sql.js` dependency are gone, which shrinks
  the VSIX from 15.1 MB to 5.6 MB.
- A session card says what the Active Session sidebar says. A PR with green checks and a
  conflict read "ready to merge" on its Project panel card and "Conflicts" in the sidebar; the
  card's PR chip now carries the sidebar's word and color (Conflicts, Changes requested, Needs
  review, Checks passed, Ready, …).
- The Active Session sidebar draws a harness's light logo on a light theme (Codex, Cursor, Grok,
  Droid were near-invisible white marks).
- The resume picker and the Project panel's Name sort name a session as its card does: Claude's
  `<folder>-<n>` placeholder and a bare slash command are no longer a name. The sidebar no longer
  falls back to the raw stream label for a session the stream has no title for.
- One theme for both sidebars: Project panel cards take the sidebar's card (10 px corners,
  9×11 px padding, a top sheen) and hover tone; the Today chip's border, which read an undefined
  color, now shows. "Ready for review" has the same indigo dot in the sidebar as on the card, and
  "Running · no transcript" the same green group dot in the Project panel as in the sidebar.
  A card's age reads "now" through its first minute. A ticket delegated to an agent shows that
  agent's logo on its Issues row, where it drew an empty circle.
- Reopen Last Closed Session focuses the tab already showing that session instead of opening
  a second one, like Resume.
- The Reader's Send to Agent submits the selection: it was typed into Claude after a flat 5 s
  but never sent. It now goes in once Claude is ready, followed by its own Enter, and the tab
  is tracked like other agent tabs (readiness, label, closes on a clean exit).
- A tab the editor opens after the window starts gets back the session id and version it was
  launched with, and its device from the restore store. It came back with no session.
- Every agent tab is opened one way, so they all wait at most 10 s for their shell before
  registering (six waited forever), and a shell tab opened by a dispatch or the startup
  auto-open keeps your environment like New Shell instead of being scrubbed as an agent.
- A tab label with a long unclosed run of `<` no longer takes quadratic time to clean.

## [0.9.406] - 2026-10-17

The project menu lists every Linear project, so a wrong or missing detection is one click to fix
(owner, 2026-10-17):

- The menu shows each live Linear project through the agents project that links it, with its
  repositories, so Issues and Review follow the pick. A Linear project no agents project links
  shows its tickets only. Agents projects whose Linear link is gone (agi-ui's "AGI UI")
  are listed after, marked so.
- Detection still picks first and marks its row "found from this folder"; a pick wins and is
  remembered per workspace, and Use detection again clears it. With nothing found the header
  reads "No project" instead of disappearing. Switch Project offers the same rows.
- Issues reads `linear tasks --project <id>`, so a renamed board keeps working and a link to a
  project Linear no longer has shows linear-cli's error instead of an empty list. Every
  `linear` call runs in the project's Linear workspace (`LINEAR_PROFILE`, `default` when unset).
- 0.9.405 read Issues and goals through `agents projects tickets|goals`, which no agents-cli
  release has; this version reads them with `linear` again.

## [0.9.405] - 2026-10-17

The Project panel reads Linear through the project, as Review already reads GitHub:

- Issues, a ticket tile's page and the goal lines run `agents projects tickets <name>`,
  `agents projects tickets view` and `agents projects goals <name>`. agents-cli knows
  which Linear project (and, with profiles, which workspace) a project is; the extension no
  longer runs `linear` itself or looks for its binary.
- A project is read by the Linear project id it records, not the board's name, so a renamed
  board keeps working. A link to a project Linear no longer has shows linear-cli's error and
  `Relink it: agents projects link <name> --linear`, instead of an empty list or "not found".
- The project menu names each project's Linear project beside its repositories.
- A picked project is remembered by name and read fresh from `agents projects list`, so its
  repositories and Linear project are always current.
- Needs an agents-cli with `agents projects tickets`; an older one says to run `agents upgrade`.

Issues is a list you act from, now that a ticket opens as its Linear tab (owner screenshots,
2026-10-17):

- A click on a ticket opens its Linear page as a tab and unfolds a peek under the row: the
  description's opening lines, the sessions already on it, and ▶ Start. A second click folds it.
  The peek comes from the Issues read; it reads nothing.
- ▶ on every row, shown on hover, starts the delegated agent (else your default) on the ticket
  in one click.
- The in-panel ticket page and its comment box are gone: you comment on the Linear page.
- New setting `agents.links.tabs`: `reuse` (default; a page already open comes forward),
  `single` (every link in one browser tab) or `new` (a tab per click). Default zoom and the
  browser's other settings are the editor's own: `workbench.browser.pageZoom`,
  `workbench.browser.newTabPlacement`.

## [0.9.404] - 2026-10-17

PRs and tickets open as editor tabs, from the owner's screenshot of 2026-10-13, where the whole
ticket was squeezed into the sidebar and every link left VSCodium for another app:

- A PR, a ticket's Linear page, a goal line and every other web link the extension shows open as
  an editor tab in the editor's integrated browser, beside your agents, where you can review,
  merge, comment and change status on the real site. A second click on the same page brings its
  tab forward instead of opening another.
- A ⌘, Ctrl or ⌥ click opens your default browser. The new `agents.links.openIn` setting (`editor` or
  `browser`) sets the default; editors without the integrated browser keep opening your browser.
- Clicking a ticket in Issues opens its Linear page as a tab and leaves a compact card in the
  panel: state, title, who it is delegated to and Start. The description and comments are
  folded.
- Review rows carry the ↗ open icon from the Active Session header on hover.
- Fix on a failing PR, and on one that conflicts with its base, starts your default agent in a
  new tab with the PR's link, its branch, the failing checks' names and where the repository is
  checked out. The PR's title, branch and check names are fenced as data the agent must not
  take instructions from. It tells the agent to check the PR out in a new worktree with
  `gh pr checkout` (forks included), fix the cause rather than weaken a check, rebase onto the base for a conflict, push to the PR's own branch, and report the run
  that passed. Conflicting PRs get their own group above Failing, and never offer Merge
  (owner screenshot, 2026-10-14).
- Sign in to GitHub and Linear once in the integrated browser; it stays signed in across
  workspaces. With the Linear desktop app installed, linear.app hands each link to the app; turn
  off Preferences › Open in desktop app once in the tab (a per-browser preference).

## [0.9.403] - 2026-10-14

The sessions sidebar follows the front tab and shows one name (PHNX-4387):

- **Follows the front tab.** Switching between terminal tabs in the editor area now moves the
  selection in Sessions and the Active Session sidebar; before, only the panel terminal's event
  was heard and editor tabs were missed. The selected card has its own look, a gold rail on its
  left edge (it looked the same as hover), the front tab's card is headed "This tab", a folded
  group holding it opens, and it scrolls into view without flashing.
- **Open tabs.** The "<workspace> · VSCodium · this window" group is now **Open tabs**: every
  tab in this window keeps its card there, in tab order, working or finished, with its tab number
  ("⌘3"). A tab's number comes from the terminal itself, so two tabs with the same name no longer
  get the same number. Only an ask leaves Open tabs, for the pinned Asks group where you answer it.
  Idle and Ready for review hold only sessions with no tab here.
- **One name.** The tab, the card, the status bar and the Active Session sidebar show the same
  name: the CLI's title, else its label. The extension no longer makes up tab names (the
  headless title generator, the first-five-words fallback and Agents: Re-label from Activity are
  removed) and no longer sends a tab's title back to the CLI as the session's label. When the
  CLI reports what a session was started with, the card shows it on a faint "started: …" line.
  The "started: …" line needs an agents-cli release newer than 1.23.24; until then no card
  shows it.
- **Rename renames the session.** Agents: Label is now **Agents: Rename Session** (Cmd+Shift+L):
  it types Claude's `/rename` into the tab and keeps no name of its own; the new name arrives
  through the stream. Other harnesses have no rename the CLI reads, and the command says so.
- **Fork tabs are named.** A fork's tab reads "fork of <title>" before it starts, and
  "fork failed: <title>" when `agents fork` exits nonzero. An agent tab whose launch fails now
  leaves that status as the command's status, so the shell's prompt shows the failure too.

Also in this release (documented as 0.9.402, which was never published):

- **Settings > Devices** shows where `--device auto` places agents. Each device that may be placed
  on has a checkbox (in the pool or not, `agents devices enable|disable`), a star (preferred,
  ranked first), its free disk, free RAM and load, and agents-cli's reason when Auto skips it (off,
  loaded, disk low, unreachable). Personal, desktop, non-worker and offline devices are one line
  each. Needs agents-cli with `autoSkip` in `agents devices list --json`; an older one says to run
  `agents upgrade`. Every other setting is unchanged.

## [0.9.401] - 2026-10-14

Agent asks reach you (PHNX-4369), from the owner's recording of 2026-10-13, where 11 of 12
"Your move" cards were idle and a 46-minute urgent ask sat among them:

- Your move is only a real ask. Sessions now pins **Needs you now** (asks agents-cli marks urgent
  or high) and **Asks** (normal and low), each ordered by urgency, then longest wait. A stall or a
  failure still needs you. Then **Ready for review**, then **Idle · finished, nothing asked**,
  folded by default with its count, then Running and Ended as before. The Sessions badge counts
  asks only.
- An ask's card shows why it is urgent under the title, in agents-cli's words ("Blocks a release
  (npm publish) · waiting 46m"), then the question in two lines (the full text on hover and on a
  click) and its answers as one-line buttons, "1 Yes, publish from zion", with each option's
  description on hover. Keys 1 to 9 answer the selected card. Other… takes a typed reply;
  Try another way tells the agent to go on without you or park the task. A permission ask shows
  its command and Approve, Approve for session and Deny.
- An answer waits 5 seconds as "Sending “…” in 5s · Undo", then runs one
  `agents feed answer <key> --choice <id>` (or `--text`). When the CLI could not deliver it, the
  card says why and offers the answers again.
- Settings has a Session cards section: Asks on cards (With answers, Question only, Off),
  Answer options (Titles only, Titles and details) and Question text (Two lines, Full).
- The extension no longer posts its own notifications: Approval alerts and Alert style are gone.
  Banners for asks, with reminders by urgency, come from the AGI Menu.
- States read the same on every surface: Asks, Stuck, Ready for review, Idle, Running, Waiting,
  Ended; an agent that posted it is blocked reads Blocked.

## [0.9.400] - 2026-10-13

The Lead, docked (round 16):

- ⌥Space opens the Lead at the top of the window, from the editor, the sidebars or an agent's
  terminal: VS Code's quick input titled "Lead · <project> · <state>". Type and press Enter, or press ⌥Space again (or the mic) to talk through the reply
  box's dictation. It shows the current turn: each tool with a spinner, then a check; the answer;
  then one row per ticket, PR and session it named, with the Linear and GitHub marks. A ticket
  opens in Issues (or Linear), a PR on GitHub, a session in its tab. Stop and kill arrive as a
  Confirm row. Esc closes it and the Lead keeps working; Esc while talking sends nothing.
- The status bar shows "✳ Lead · <last summary> · <age>", spinning while the Lead works. Click it
  for the Lead tab: the whole conversation with linked ids, tool receipts and Confirm buttons, and
  beside it the Lead's session, engine, brief, memory and allowed tools.
  `vscode://swarmify.swarm-ext/lead` opens the same tab.
- "Lead: Float as a bubble" (also in the status bar's hover) hands ⌥Space to FastWispr's bubble
  through `~/.agents/lead/surface.json`; "Lead: Dock into VSCodium" takes it back. The status bar
  and the tab stay either way.
- Needs agents-cli with `agents lead`; an older CLI says to upgrade.
- On macOS, docking or floating the Lead from FastWispr is noticed even after `~/.agents/lead` is
  removed and recreated: the extension also watches `~/.agents` and rereads the switch every 2 s.

From the owner's recording of 2026-10-13 and the round 16 design:

- Waiting, a fourth state: a session whose turn ended but whose own subagents, background
  shells or monitors still run reads Waiting, with a slowly breathing blue dot and chips that
  count each kind (⑂ subagents, ▸ shells, ◉ monitors); hovering lists them with how long each
  has run. It is not Your move, so Your move counts only sessions that truly wait on you.
  Needs the feed's `pending` field (agents-cli); without it nothing changes.
- The session sidebar lists that work under "Waiting on its own work".
- A quieter card: no workspace name (a card names its repository only when it is not this
  window's), the machine dimmed at the bottom right, and tab, model, folder, session id (with
  Copy) and account in a ⋯ menu on the card. ⚡ marks fast mode and ◆ high, xhigh or max effort when
  the CLI reports them.
- Sessions the CLI files under a project's old name show again: until agents-cli maps old
  names, the Project panel and Resume Session also list a session working in one of the
  project's repositories when the CLI gave it no project or a name no project has; a session
  of another project in the same repository stays with that project. Its ⋯ menu says what
  the CLI called it.
- Card thumbnails no longer flash on a refresh: they load once as a small cached copy in a
  fixed box, and a card that did not change is left alone.
- ⌘K finds artifacts. It now has sections: Artifacts (by the page's real title, "made by
  <session> on <machine>"), Sessions, Tickets and Pull requests. Enter goes to the session,
  an artifact's included; its ↗ button opens the page. With nothing typed, the sections show
  as headings, newest first; once you type, VS Code's own matching orders the rows (each row
  names its kind). The artifact list refreshes in the background, so the picker opens at
  once, and a page is read only for its first 512 KB.
- ⌘K offers "Ask the Lead: “…”" for a sentence of two or more words when the Lead is
  installed; it hands your words to the Lead.

## [0.9.399] - 2026-10-13

From the owner's video reviews of 0.9.398 and the round 14 and 15 prototypes (2026-10-12):

- The Sessions list holds still. An update patches the list in place instead of rebuilding it,
  so the Your move chip no longer blinks and a hovered card no longer flickers.
- A card always shows the same preview and never grows on hover: the question in an amber box
  (click it to read all of it), else the agent's latest words, up to three image previews, and
  chips with the GitHub and Linear marks. Hover only shows its icons.
- A question shows how long it has waited, ticking every second ("12s", "5m 02s", "18h 4m"),
  from the CLI's attention time. A question that just arrived makes its card glow three times;
  after that its dot rings slowly. Your move lists the longest wait first.
- Clicking a card brings its tab to the front when the tab is in this window (and still shows
  it in the session sidebar); it never resumes a session you closed. Switching tabs moves the
  list's selection to the card for the tab in front.
- ⌘K in the Agents views or an agent tab (macOS; Ctrl+K in the Agents views elsewhere) opens Agents: Search Sessions: type part of a title,
  ticket, PR, model or machine and Enter takes you to it. Detach and attach moved from
  ⌘K ⌘B / ⌘K ⌘A to ⌘⇧⌥D / ⌘⇧⌥A.
- Titles skip the note Claude Code inserts when another session writes in ("Another Claude
  session sent a message: …"), sub-agent hand-backs and bare slash commands.
- The Sessions header drops its "N tabs · N live · N your move" line; the tab already says it.
- Review: the author's face is on the left and the PR's state is the rightmost control: Merge
  when checks pass, a ring while they run, "✕ 2" for failing checks, Draft. Merge is one click
  with the method you pick once in Settings (squash by default), after a five-second
  "Undo · 5" (leaving Review cancels it). It merges only the commit the list showed. A ⇅ menu groups by status across repositories (the default), repository, author
  or none, and shows or hides drafts (hidden by default) and recently merged PRs.
- Issues: a ticket names who it is delegated to and lists the sessions already on it, with
  Open. Start launches the delegated agent (else your default) and says it opens a new tab.
- The session sidebar: "Running 17m" with a dot that pulses while the agent is active (the time
  is its tooltip); the account moved to the ⋯ menu. Steps show 8 by default, in larger type,
  with a Show 4 / 8 / 16 / all choice. Its Merge uses the Settings method when you chose one.

## [0.9.398] - 2026-10-13

From the owner's video review of 0.9.397 (2026-10-12):

- The Active Session sidebar holds still while the agent works. A stream update now patches
  the card in place instead of rebuilding it, so it no longer jitters, hover and a scrolled
  Made row stay put, and the reply box keeps its caret and what you typed. A draft belongs to
  its session and comes back when you return to it.
- The reply box has a mic. Click to talk, click again to stop; the words land in the box to
  edit before Enter sends them. It records the default microphone with `ffmpeg` and
  transcribes on this machine with whisper.cpp's `whisper-cli`
  (`brew install ffmpeg whisper-cpp`); the model is the `agents.dictation.model` setting,
  `~/.cache/whisper-models/ggml-large-v3-turbo.bin` by default. On macOS the first use asks
  for microphone access.
- ‹ › at the top of the sidebar go back and forward through the sessions it showed, and name
  where Back leads. A Project panel card, a Related chip or a tab switch all leave a stop.
- The PR tile in Made shows its checks as a bar and a count (6/6) and opens the PR on GitHub.
  The PR card that unfolded under the row is gone; Merge and Merge ▾ are in the ⋯ menu.
- The ticket is a tile in Made and on Project panel cards, with its title and state once this
  window has read them (the Issues list, read when Sessions shows at most once a minute, or a
  ticket you opened). Clicking it opens the ticket in Issues, with its comments.
- A file that cannot be copied from the session's machine says why in full. A file written in
  an agent worktree that has since been removed names that worktree and where the merged copy
  is. The tile shows that the file is opening while it copies.
- The Project panel shows which project it is on, above the goals, and whether it was found
  from the folder or picked. Its menu lists the projects with a repository in this window's
  folder; picking one is remembered for the window.
- Review fills in per repository as each one answers, instead of waiting for all of them.
- An Ended card says how long the session ran ("Ended · ran 13h 8m"), and opened, when
  ("yesterday 6:50 PM → today 7:56 AM").

## [0.9.397] - 2026-10-12

- The Active Session sidebar is one card (owner review, 2026-10-12). The title carries three
  quick icons: open the tab (or resume a session with no tab here), fork, and ⋯ (model,
  account, host and the session details moved there). Under it, one state line, the goal, an
  open ask, and what you asked; then **Made**, one row of previews you scroll sideways: the
  PR first with its state word and glyphs (it opens its card, with checks and merge, right
  under the row), the other PRs and the ticket, then every artifact file, newest first.
  Pages, docs and images on this machine carry Share, which runs
  `artifacts share <file> --visibility org|me|unlisted` and copies the link. Last, the activity
  strip: drag across it to choose any range (no more phase chips), and the feed under it
  (steps, You, Failed, the heavy filters, and now Files, Subagents and Checklist as chips)
  follows that range; artifacts made outside it dim in place. "N more" stays open across
  updates. The reply floats over the bottom of the panel. A Running session with no output
  for 5 minutes shows "Running, but quiet since …", revealed by a CSS delay, not a timer.
- Session states are three, by who has the ball, on both panels: **Your move** (asks · idle),
  **Running**, **Ended**. Needs you, Your turn and Stopped merge into Your move; a crashed,
  orphaned or abandoned process is Ended, with no claim it succeeded; a live stall is idle.
  The Project panel pins every Your-move session, a question first.
- Merge ▾ on the PR card offers squash, rebase or a merge commit, and an admin merge that
  bypasses branch protection. Each runs `agents projects prs merge … --sha <head> --method <m>`
  once, after a dialog; `--admin` runs only from that menu, after its own warning.
- The Project panel opens with the company goal and today's goal as two quiet lines above
  the tabs, read once from `linear goals --json` when the panel shows; each opens in Linear.
- Sessions on today's goal carry ☀, and the Sessions header's "☀ N on today" shows only them.
- The session card shows a Related line: up to three sessions on the same ticket, PR or branch,
  or with a similar request, picked from the rows already in memory; a chip opens that session.
- A ready PR in the Project panel's Review tab merges from its row: one read of that PR for its
  head commit, then squash, rebase, merge commit or admin merge, each confirmed.
- The Project panel's tabs are Sessions, Issues and Review (and the Settings gear); Overview is
  gone, since the goals and cycle sit above the tabs. Issues show their people (the delegated
  agent's logo, the assignee as a colored initial); Review shows each author's GitHub avatar.
- An agent's own status posts (`agents feed post`) appear in the session feed (an Updates chip,
  and among the steps under All). When its latest post says blocked and you have not written
  since, the session is "Your move · blocked": a red strip in the sidebar with its words, and
  pinned first in the Project panel.
- Removed code the new layout no longer reads: the Overview tab and its status read, the
  per-snapshot worktree walk, the transcript-tail activity parser, the quick-action, links,
  worktree and cwd cards, and their styles.

## [0.9.396] - 2026-10-12

- The packaged extension no longer carries compiled code from deleted source files
  (PHNX-4344). `scripts/build.sh` compiles into an empty `out/`; before, the release box's
  reused clone kept old output, so 0.9.395 shipped the deleted `settings.vscode.js`, which
  still named `agents sessions resume`. Nothing loaded it, but the package no longer
  contains any `agents sessions` or `agents focus` call.

## [0.9.395] - 2026-10-12

- The extension stops calling the `agents sessions` and `agents secrets` command groups, which
  agents-cli is removing (PHNX-4227). Resume Session, the side panel's Focus and a Project card
  click open the agent in its project's window with
  `agents run <harness> --resume <id> --terminal vscodium-agent`, run from the session's folder;
  the resumed run still recovers on the session's own machine. A session from another machine
  whose folder is not here opens in this window's folder named like its project, else this
  window's first folder; a local session whose folder is gone says so. A tab the CLI opens through a
  node-installed agents-cli (`node …/agents-cli/dist/index.js run cursor …`) now wears its agent's
  icon instead of a plain shell's. Transcript reads, the session pickers and Copy Session Trace
  use the standalone `sessions` CLI (found the same way as `agents`, so a Dock-launched editor
  still finds it); closing a tab runs `agents ps stop`, Detach runs `agents ps detach`, Fork runs
  `agents fork`, a restored or reopened tab runs `agents run auto --resume <id>`, and a remote
  tab's label comes from `agents ps preview`. `scripts/release.sh` reads the marketplace tokens
  with `secrets list` and `secrets exec`.
- The sidebar's Tool calls filter lists the session's calls again: it reads the tool-search
  answer of `sessions <id> --include tools --json`, where the old call returned a shape the
  filter could not read and showed nothing.
  A session the tool index has not reached yet says so instead of showing an empty list.
- Copy Session Trace works again (`sessions trace <id>`; the old `--trace` flag was gone).
- `Agents: Fork (Pick Session)` lists this machine's sessions, and another device's when you
  switch to it (`sessions --host <device>`). Before, one unreachable fleet device turned the
  whole list into an error.
- The lost-connection line on a remote tab now points at `agents ps`.

## [0.9.394] - 2026-10-11

- Removed the Fleet dashboard webview and everything only it used (Foreman voice orb, Dispatch
  modal, bench, recap ledger, the watchdog MCP bridge, cloud task polling). Removed commands and
  keybindings, and what replaces each:
  - `Agents: Dashboard` (`agents.configure`, ⌘⇧F): the Project sidebar (sessions, Needs you,
    pull requests, tickets, Settings).
  - `Agents: Dispatch a Task` (`agents.dispatchTask`, ⌘⇧D): `Agents: New <Harness>` and its
    (Pick Host), (Pick Project) and (Pick Account) variants, or `agents run` in the CLI.
  - `Agents: New Agent Composer` (`agents.focusQuickSpawn`, ⌘K in the dashboard): the same launch
    commands, or `Agents: Spawn with Prompt` (⌘⇧J).
  - `Agents: New Task` (`agents.newTask`, ⌘⇧N): `Agents: Spawn with Prompt`, or Start on a ticket
    in the Project sidebar's Tickets tab. The Reader's "Ask Agent" slash command now opens
    Spawn with Prompt.
  - `Agents: Watchdog (Enable)` / `(Disable)` (`agents.watchdogEnable`, `agents.watchdogDisable`):
    `agents watchdog enable` / `disable` in the CLI, which already ran the watchdog.
  - The `agents.openaiApiKey` setting (Foreman only) is gone.
- The extension no longer writes `agents.<harness>.enabled` into `~/.agents/config.json` on every
  settings save; nothing in the extension could change that value any more.

- The Project sidebar's session cards lead with the harness's logo and end their meta line with
  the model the CLI reported (`opus-5-5`). No chip when the CLI did not report one.
- Ended sessions now show in a folded Ended group by default, so a session to resume (▶) is one
  unfold away. Saved preferences that never turned Ended on get the same default.
- Needs you in the Project sidebar is ordered by why the agent stopped: a question, then a
  permission, a plan review, a failure, a stall, a review.
- Clicking a ticket in the Tickets tab opens it in the panel instead of the browser: state,
  title, assignee, milestone, the description, the last three comments, and a box to comment.
  Start an agent on this ticket opens your default agent in a new tab with the ticket as its
  task. Open in Linear ↗ is still one click away.
- A Settings tab (the gear, last) holds the session-title toggles, the default and second agent,
  the ⌘⇧1 to ⌘⇧9 quick-launch agents, the Reader for .md and .html, and approval alerts.
- Approval alerts now fire whenever a session with a tab in this window starts needing you,
  not only while the Fleet panel is open. They respect the on/off switch, which they used to
  ignore, and the alert style: a native OS notification or an editor toast. Alerts are off
  by default; turn them on in Settings › Approval alerts.

## [0.9.393] - 2026-10-11

- The Project sidebar's Sessions tab groups a session open in another VSCodium window under
  that window's workspace (`svatlas`, `agents-cli`) even when agents-cli does not name the tab.
  Before, those sessions fell under "Other terminals".

## [0.9.392] - 2026-10-11

- The Project sidebar's Sessions tab reads at a glance.
  - Each session is a compact card: title, a state pill (dot and word), where it runs, the
    agent's latest line, and a strip with its PR, ticket, artifact folders and tiny images.
    Hover or select it for the full card: your ask with the images you attached, the agent's
    words, and Made, everything it produced, with thumbnails of images it rendered.
  - A ⇅ menu sorts (last active, newest, name), shows or hides tabs with no agent and ended
    sessions, and groups by App, Machine or State. Needs you stays pinned on top.
  - Grouped by App, each group shows the app's icon and the workspace: this window, each
    other VSCodium window by its workspace (`agents-cli`, `svatlas`), Ghostty, the background,
    and tabs whose agent exited.
- A click selects a session and never jumps to its tab. A focus icon goes to the tab, a play
  icon resumes a tab whose agent exited, and × closes the tab, with Undo. Closing the tab of a
  working or waiting agent asks first, because it ends the agent's process. A session with no
  tab here can be hidden until it moves again. ⌘-click several to close them together, and
  Close all clears tabs whose agent is not running.
- Needs agents-cli 1.23.7 for other windows' workspace names; with an older CLI those sessions
  group as other terminals.

## [0.9.391] - 2026-10-11

- `Agents: Resume Session…` (Cmd+Shift+Alt+R) resumes a session you pick by name.
  - It lists this window's project's sessions on every machine, newest first.
  - Each row shows the title, the machine, your last message, the agent's last line,
    how long ago, and OPEN when a tab already shows it. Typing filters by title or message.
  - Enter brings an open tab to the front, or opens the live agent in the window that owns
    the project. A notification says where it went, or why it could not.
- Fleet's Resume button, the side panel's Focus and ↻, and a Project sidebar card click do
  exactly the same thing, with the same notification. None of them types a resume command
  into a terminal any more. A multi-root window lists every folder's project, and the list
  says "loading machines" until every machine has reported, for at most 8 seconds. After that it
  shows what it has and names any machine that has not answered ("mark-1 didn't answer"); a
  late answer still appears. Fleet's connecting state uses the same bound.
- Removed the commands this replaces: `Agents: Resume`, `Agents: Resume (Pick Session)` and
  `Agents: Session Resume`. Pick Host, Pick Harness and Best Profile are unchanged.

## [0.9.390] - 2026-10-11

- The Project panel's Sessions tab shows where each live session runs. Sessions attached to
  an editor tab sit under In your tabs; headless runs, team members, cloud tasks and sessions
  sent to the background sit under Background with a chip naming which (from the CLI's
  `context` and `presence`). An ended session whose tab is still open in this window says
  "tab open · agent not running"; clicking it closes the leftover shell and resumes the
  session. A click always prefers a tab that is actually running the agent, even when the
  stream still says the session ended.

## [0.9.389] - 2026-10-11

- A tab you close stays closed after a crash or restart. Every window used to rewrite one
  shared tab file, so a window holding a stale copy brought closed tabs back and could
  erase another window's tabs; each window now keeps its own file, and a closed tab leaves
  it immediately.
- Restore opens one tab per session (no more two or three copies of the same session),
  keeps each tab's remote device, and skips a session the window already shows. A
  multi-root workspace keeps its tabs apart from a window opened on its first folder.
- The second crash-recovery store (`workspaceState`), which could reopen tabs without
  their device, is gone.
- `/spawn` from the CLI opens a tab only in a window whose folders contain the session's
  project, focuses the existing tab instead of duplicating it, and answers with an ack file
  (`opened`, `focused-existing`, `wrong-window`, `failed`) so `agents sessions resume`
  can say where the session actually opened. A request that names no project is refused.
- A restored or resumed tab now runs the CLI's in-place resume (`agents sessions resume <id> -q`),
  so the tab itself becomes the live agent. It used to run `--vscodium`, which from inside a tab
  asked the CLI to open yet another tab and left the first one on the CLI's output.
- `agents.resumeSession(<id>)`: one command that focuses the session's tab in this window or
  opens it in its project's window through the CLI, and returns the ack status.
- A session another open window already shows is not reopened in this one after a restart.
- Restored tabs open once their process runs, so none appears as "The editor could not be
  opened", and each tab keeps its own title.
- Reload Agent replaces the tab once the old agent has exited, instead of typing the resume
  command above it; if the agent does not exit, it says so and opens no second copy.
- A `/spawn` request the window cannot read still gets a `failed` answer when it names a nonce.
- A corrupt or empty tab file restores nothing; it never brings back tabs from the old shared file.
- The Project panel is one view with four icon tabs (Overview, Sessions, Pull requests,
  Tickets) instead of four stacked views, so each list runs the full height of the
  sidebar. The active tab shows its label; a badge on Sessions counts sessions that need
  you as of the last time Sessions was shown; the active tab is remembered and each tab
  keeps its scroll while the panel is open. Only the active tab loads (PHNX-4289).
- Sessions shows every session as a card that says what is going on: your last ask (with
  thumbnails of images you pasted, which open the full image), where the agent is now in its
  own words, its question when it asks you, the command it is running, and chips for its PR,
  ticket, worktree and files changed. The device moved to the tooltip. Sessions that never
  said anything fold into one line at the end; merged PRs are listed instead of folded.
- Clicking a session card goes to it: the tab holding it comes forward (in this window, or
  in another window through `agents ps focus --attach-only`), or it opens in a new tab with
  the CLI's resume command for its device. Hover shows Focus or Open.
- The Project panel no longer sticks on "Loading…". Its first draw could be posted before the
  panel's script was listening and was then lost, and a view whose data was already cached
  never drew again. The panel now asks for its content once it is ready.
- One set of state words on every surface (Project panel, session sidebar, Fleet rows):
  Needs you, Stopped, Working, Your turn, Unknown, Ended. A session waiting on a question or
  permission used to show as working in the Project panel and as idle in Fleet, and an
  exited process read "Done" (✓), which said the work was finished when only the process
  had exited.

## [0.9.388] - 2026-10-11

- Fleet session rows say where and what. The header shows the machine and the working
  folder as chips (`yosemite-m2`, `~/…/acme/atlas`); under the title, `You ›` is your latest message
  (it was the first one) and `Agent ›` is the agent's latest reply. Live and Previous rows
  both read these from the session stream; a Previous row without a reply on the stream
  takes the newest thing the agent said in its timeline, and shows no Agent line when the
  stream carries neither.
- Expanding a row shows the latest reply in full, then the session's Artifacts and
  Timeline exactly as the Active Session sidebar draws them: the activity strip with idle
  gaps and your numbered turns, the time chips for each stretch of work, the Summary, You
  and Failed filters (Agent, Tools and Reasoning too for a session on this machine), the
  newest steps with their tool counts and ages, the earlier-steps counter, and the gallery
  with image previews for a session on this machine (the dashboard now reads files under your
  home folder, as the sidebar already did). Both surfaces render these from one
  shared module, so they cannot drift. The old Fleet activity bar is gone; it drew a grey
  all-idle bar on every remote session, and the Timeline's strip replaces it.
- Rows are as tall as what they show. Every row used to reserve 146px, which left an empty
  block under rows with only a title and one line; every row now measures itself.

## [0.9.387] - 2026-10-09

- The session sidebar shows what the agent produced first. Artifacts and the Pull request
  card now sit right under the header (and Needs you), ahead of the goal, request and
  timeline; the checklist and changed files follow, then subagents and activity, and the
  reply field stays last (PHNX-4289).
- Artifacts is a gallery by default: the newest image the session made is a large preview
  with its title, type and age, the other images follow as a two-up grid of bigger tiles,
  and pages or documents without a preview are compact tiles marked by their type. Clicking
  any of them opens the file as before. Group by app is still one click away.
- The Pull request card reads at a glance instead of as a line of words: a ring that spins
  while checks run, closes into a check when the PR is ready (once, as it turns green; not
  under reduced motion) and turns red when it fails, one status word, the branch, and an
  icon strip with a segmented check bar (`passed/total`), a review glyph and a merge glyph.
  Hover any icon for its words; click the bar to list the checks with links to their runs.
  Merge and Merge when green work exactly as before.
- A Project container in the left activity bar shows the open workspace's project while
  the right sidebar keeps the session you are in (PHNX-4289). Overview: progress, open
  tickets by state, the current milestone (or that there is none). Sessions: the project's
  sessions from the stream already in memory, three lines each (title, what it last said or
  asks, and its facts as icons), with its state as the icon on the right; clicking one
  points the right sidebar at it. Pull requests: every open PR across the project's repos
  with its check ring. Tickets: open Linear tickets by state with priority bars. Switch
  Project and Refresh sit in each view's title bar; nothing polls.

## [0.9.386] - 2026-10-09

- The live-terminals registry (`~/.agents/.cache/terminals/live-terminals.json`) carries the
  session each tab is bound to now, and republishes within 300 ms of a rebind. It used to
  carry the id a tab launched with, so a Codex or Grok tab (which get their id after launch)
  or a rebound tab published none or a stale one, and `agents ps focus <id>` or an
  artifact's "Open session" link could not find it (PHNX-4312).
- The Agents Reader opens an artifact's links outside the editor. Clicking "Open session"
  (`agents://`), a PR or any web link in a rendered artifact used to blank the preview:
  the reader rewrote `agents://` links into missing files and let other links navigate
  its own frame. They now go to the OS, the same place a browser sends them (PHNX-4312).

## [0.9.385] - 2026-10-07

- The sidebar has a Pull request card for the session's PR. One line gives its checks,
  review and conflicts ("3/4 checks passing · 1 running · review required · no conflicts"),
  and the checks are listed by name when the agents CLI reports them. When the PR is ready
  the card offers **Merge**, and while checks run it offers **Merge when green** (GitHub
  auto-merge). Either one asks for confirmation in a dialog, then runs a single
  `agents projects prs merge|automerge <project> --repo … --number … --sha <head>`, pinned
  to the head commit you saw, so GitHub refuses if the branch moved. It never uses
  `--admin`. If the PR changes while the dialog is open (a check fails, changes are
  requested, a new commit lands), confirming does nothing and says why, and a second click
  while one is in progress is ignored. The head commit, title and per-check list come from
  the agents CLI's session row (phnx-labs/agi-cli#3833, not yet released); until an agents
  CLI with it is installed (1.22.122 and earlier lack it), the card shows the status and
  Open on GitHub, and says that merging from the sidebar needs a newer CLI.
- An opened subagent shows the model it ran on and what it was asked, above its result,
  when the agents CLI reports them.
- With a timeline range chosen, "Show tool calls" (local sessions) loads that session's tool
  calls with one `agents sessions <id> --include tools` call and draws them as a zoomed lane
  over the range, failed calls in red and your messages marked above, followed by the list.
- The Active Terminal header is compact. The face of the card is the harness icon, the
  session title, and the model, account and host. Everything else (the session id with
  copy and the Set Session ID pencil, project, branch, worktree, start time, tokens and the
  raw identity lines) sits in a `⋯` menu that opens a drawer inside the card and remembers
  whether it is open. The pencil now appears for a Codex or Grok tab that has not reported
  a session id yet, so you can set one from the sidebar instead of the command palette.
- Under the header, one line says where the session is, using the CLI's own phase:
  "Running 1d 2h · active 2 min ago", or "Waiting on you", "Idle · ran 26h", "Done",
  "Failed". It replaces "Started … · tokens · tok/s". Durations past a day read in days.
- Subagent rows show each one's type, how long it ran (or has been running) and its tool
  count without opening it. Running subagents come first; finished ones past the newest
  three fold behind "N more finished".
- Files is a tree. A folder with a single child folder folds into one row
  (`rush/api/scripts`), so a long worktree prefix appears once. Tree / List switches back to
  the flat list, and the choice persists. Files are marked with Source Control's A, M, D.
- The timeline can be narrowed to one stretch of work. When the session has more than one
  (they are split at the idle gaps), a chip per stretch, named by when it began, dims the
  bars outside it and narrows the steps and the You and Failed lists to it. Clear range
  returns to the whole session.
- A turn the harness wrote for itself, such as a background task's
  `<task-notification>` or a `<system-reminder>`, no longer shows as the "working" line,
  as one of your messages, or as a timeline step. Its marker leaves the timeline too, so
  marker N and turn N stay the same message. Fleet reads the same cleaned rows.

## [0.9.384] - 2026-10-07

- The Active Terminal sidebar has a new look, the same visual language as getrush.ai and
  artifacts-cli. Section labels are set in Jost capitals, the interface in Inter, and every
  card is glass with a fine edge over a faint sky instead of a flat box. In a dark editor
  theme the panel reads white glass and zinc type; in a light theme, ivory glass and ink.
  Gold now marks only the primary action, filter chips and Group by app select with an
  outline rather than a blue fill, links are underlined text instead of blue, and the
  timeline draws gray bars with failed calls in red and outlined turn markers. The harness
  icon in the header is smaller. High-contrast themes keep VS Code's own colors. Jost and
  Inter ship inside the extension (OFL), so nothing is fetched to draw the panel.

- Codex, Grok and every other non-Claude tab are now published to
  `~/.agents/.cache/terminals/live-terminals.json`, the file the CLI builds this machine's
  terminal rows from (PHNX-4263). The extension used to publish a tab only when it had minted
  the session id at launch, which only Claude gets. Each tab is now published by its terminal
  id with its harness, and the session id when one is known. The tabs bind to their session,
  instead of staying on "(tracking session)", once the agents-cli release that reads entries
  without a session id is installed.
- The Active Terminal sidebar follows focus to a Codex or Grok tab that has no session id yet
  (PHNX-4263). It used to keep showing the previously focused tab's session, so setting the
  id with "Agents: Set Session ID for Terminal" changed nothing on screen. The sidebar now
  shows the focused tab, and renders that session's row as soon as its id is known.
- `live-terminals.json` lists each tab once. Slices left by reloaded windows are dropped after
  10 minutes even though their terminals are still running; they used to pile up, and a tab
  could be read two or three times.

## [0.9.383] - 2026-10-06

- A remote session's artifacts open. Clicking one copies that file from its machine with one
  `agents ssh` call (about half a second for a 380 KB report) into
  `~/.agents/.cache/remote-artifacts/`, then opens it in the Reader as a rendered page. It
  used to fail with "Unable to resolve resource vscode-remote://ssh-remote+<host>/…" when no
  Remote-SSH connection was open. Only the clicked file is copied, so a report's relative
  images or stylesheets beside it do not come along; self-contained reports render fully.
- Images you pasted into a request show as thumbnails even when the agent runs on another
  machine: they are found by name in this machine's `~/.agents/.history/attachments/`.
  Request thumbnails use the same downscaled path as artifact tiles.
- The Request card shows who asked: their avatar (Gravatar, as artifacts-cli shows it, which
  sends gravatar.com a hash of the owner's email) over their initial, and their name.

## [0.9.382] - 2026-10-05

- Artifact thumbnails no longer hold full-size images in memory. Each image is fetched
  once when it scrolls near view, downscaled to a 176 px WebP (transparency kept) and cached;
  decodes run one at a time, and a file still being written is retried after 30 s. With 18 real 3–6K renders open in the sidebar, the webview's extra memory
  dropped from about 503 MB to 77 MB. A pending tile stays blank instead of showing a
  broken-image icon.

## [0.9.381] - 2026-10-05

One Artifacts section in the session sidebar:

- Everything a session produced for you sits in one Artifacts section: its files grouped
  into their folders, its PR and its ticket. A folder shows thumbnails of its images (and
  a type tile for HTML, Markdown, PDF or video) in a strip that scrolls sideways; its caret
  opens it as a grid that scrolls in place, ↗ reveals it in Finder, and a tile opens the file.
- Sort sits under the heading (latest edited first by default, oldest, name), next to
  Group by app (Finder, GitHub, Linear). The heading folds the whole section to one line
  with the newest thumbnails, the apps involved and when the newest changed. All three
  choices persist.
- The Timeline moves above Artifacts and shows the newest three steps, with the rest
  behind "N more".
- Images, video, PDFs and folders the agent names in its replies appear once the CLI ships
  the matching reader change (phnx-labs/sessions-cli#28); until then the section shows the
  plans, documents, PRs and tickets the CLI already reports.

## [0.9.380] - 2026-10-04

Monitor ownership across editor windows:

- Windows that open in the same instant elect exactly one leader, which alone binds the
  monitor socket and starts one `agents feed watch` child. A window running an older
  installed version keeps its leadership; the new window follows it.
- A window that can't bind the monitor or watchdog socket because another process serves
  it leaves that server alone and retries with backoff up to 30 s, logging the failure
  once, instead of leading with nothing behind it.
- Closing or replacing a leader never deletes the socket its successor just published,
  and a leader that crashed is taken over along with its leftover socket.
- A sidebar or dashboard that asks for the session stream while the new leader is still
  starting gets the stream, instead of waiting on "Waiting for the session stream…".

## [0.9.379] - 2026-10-03

Active Terminal sidebar, read at a glance:

- The header leads with the session's title (your `/rename`, else the CLI's generated
  title) and the running model, instead of the harness prefix. The short session id sits
  under it with copy and the rebind pencil. Chips show project, branch, a `worktree` badge
  only when the agent works in a linked worktree, and the host.
- An open ask from the harness appears under the header in its own words, with how long it
  has waited, Reply and Focus.
- Times read as clock times ("yesterday 10:13 PM", "5 min ago").
- Failed and policy-blocked tool calls collapse into one line that appears only when there
  are any; it opens to each call's time, command and error.
- Pasted images show as thumbnails in Request, and Artifacts sits directly under Request.
  A plan or report opens as an editor tab in the Agents Reader instead of a browser.
- The Timeline gets a seek bar of tool activity across the whole session, with idle
  stretches collapsed and markers for your messages, subagents and the open ask. Filters
  switch to your messages, the failures, or (one `agents sessions --include` call per
  click) the agent's messages, tool calls or reasoning. A heavy filter that was open
  before the panel reloaded, or whose reply arrives after you switch sessions, shows
  Summary until you click it again, instead of sitting on "Loading…".
- Subagents list what each one did, its verdict and a link to its transcript.

The model, failure list, seek bar, your-messages filter, subagent list, image thumbnails
and plan titles need the agents-cli release that adds those row fields; with an older CLI
those parts show counts only or stay hidden.

## [0.9.378] - 2026-10-02

Active Terminal sidebar:

- A Details disclosure now holds the version, full session id, cwd, branch, host and the
  Source Control buttons. The header shows the account slot label (or email), and Focus
  and Resume become compact icon buttons. Clicking the session id copies it.
- File rows keep the filename visible in compact paths (`scratchpad/merge-tb.sh`,
  repo-relative, `~/…`), including Linux scratch, Windows separators and remote hosts.
- Deliverables becomes Artifacts: numbered PRs, CLI-provided plans and documents
  (labelled by the CLI's bucket), and tickets, each openable. Timeline rows expand with
  mouse or keyboard, and the expansion survives stream updates.

Session binding:

- Add "Agents: Set Session ID for Terminal" (also the pencil in the sidebar header). A
  manual binding persists and holds until a different session appears for that terminal.
  It survives reload, and re-sent old rows cannot undo it.
- A terminal keeps its identity across Clear and an agent restart, and publishes it to the
  CLI's live-terminal registry. Once the agents-cli release with PHNX-4218 is installed,
  restarting `claude` inside a tab rebinds that tab to the new session automatically.
- Restore prefers the persisted, stream-rebound session over the shell's launch id, and
  Clear stays unbound across reload. Process, transcript and recency-based session
  recovery during reload is removed; identity comes from persisted metadata, the launch
  env and the stream.

## [0.9.377] - 2026-10-02

- Fleet menus support keyboard navigation and Escape; dialogs trap and restore focus.
  Clicking outside the Dispatch panel now closes it, like other dialogs.
- The Fleet follows the editor theme, including high-contrast themes, through shared
  VS Code-backed design tokens.
- Remove the agents-dbg Electron shell (`app/`), which was never part of the extension.

## [0.9.376] - 2026-10-01

- Add New <Harness> (Local) for every active harness. Local defaults, Pick Host’s
  This Machine choice, and hostless version pins now emit `--local`, preventing
  bare interactive launches from being automatically placed on another device.
- `scripts/install.sh` skips an editor CLI that cannot list extensions (for example a
  `cursor` on PATH that is the Cursor agent CLI, not the IDE) instead of aborting
  before VS Code and VSCodium are installed.

## [0.9.375] - 2026-09-15

- Fix HTML Reader rendering blank on documents containing `</script>` tags
  (e.g. artifacts-cli plans). The browser's HTML parser prematurely closed
  the host script block; escape `</script` in the srcdoc template literal.

## [0.9.373] - 2026-09-13

- Exclude internal agent workspace files from the extension package and fail
  packaging if any `.agents` content is included.

## [0.9.372] - 2026-09-13

- Watchdog requests and replies use validated newline-delimited JSON, so a
  client no longer has to close its connection before receiving a reply.
  Stream frames are structurally validated without dropping large fragmented
  resets, and leader teardown completes before releasing socket ownership.
- Remove proven-unused session classifiers, readiness shortcuts, device-stat
  wrappers, layout helpers, and editor commands. Live session and command paths
  are preserved (#74).
- Dashboard and reader builds now enforce their strict TypeScript configuration,
  including tests and imported shared source. Correct initial harness status,
  editor command refs, and optional-data handling without relaxing compiler checks.
- Validate cloud dispatch requests before execution and pass arguments literally
  through a native task terminal, preserving CLI prompts and budget enforcement.
  Refuse malformed shared configuration updates without overwriting existing data.
- The Active Terminal panel fills its canvas with the sidebar theme background,
  including the space below short content. Timeline, checklist, and usage colors
  use editor theme tokens throughout (PHNX-3938, original PHNX-3809; #36).
- The status bar shows a compact session ID with a copy icon. Hover shows the
  full session ID and remote host; switching to an editor or plain terminal
  clears the tooltip. Remote attach titles drop host-only placeholders without
  inferring an execution host from task text (PHNX-3938, original PHNX-3809; #37).
- Delete deprecated Gemini integration, including automatic `GEMINI.md` symlinks, CLI probes and setup, watchdog registration, prompt packs, transcript parsing, prewarming, and UI choices. Old explicit `GEMINI.md` alias mappings no longer create files; existing user files and supported aliases are preserved.

## [0.9.371] - 2026-09-11

Internal refactor (PHNX-4044, wave 1). No user-visible behavior changes: the
palette commands, settings panel, and session preview render as in 0.9.370.

- **Dead-code gate.** `knip` runs in `scripts/build.sh` before compile
  (`bun run lint:dead`), so a release build fails on a new unused file, export,
  type, or dependency. 31 dead files (about 19,900 lines: unrendered UI panes,
  design explorations, reference mockups, four unused core modules) and 49
  unused exports and types are gone. (#68)
- **One shell quoter, one `agents` resolver.** Twelve copies of the POSIX
  single-quote escaper collapse onto `shellQuote()` in
  `src/core/deviceDispatchShell.ts`; three binary resolvers and two PATH
  builders collapse onto `resolveAgentsBin`/`bootstrapPath`/`runAgents` in
  `src/core/agentsBin.ts`, with the newest nvm node ahead of the binary's own
  dir. (#65)
- **Smaller VSIX.** `node-pty` and `@vscode/webview-ui-toolkit` were shipped but
  never imported; both are removed along with five duplicated root
  devDependencies. `sql.js` stays: it reads Cursor chat previews. (#66)
- **UI harness tables derive from the CLI catalog.** `ui/settings/constants`
  no longer hand-writes labels, prefixes, and title maps; they come from
  `src/core/agents.cli.ts` and `BUILT_IN_AGENTS` through `src/shared/agents.ts`,
  with a drift test. Values are entry-for-entry identical to 0.9.370. (#67)

## [0.9.370] - 2026-09-10

- **`Agents: New <Harness> (Pick Account)` — pin the account, auto-pick the
  device.** The orthogonal twin of Pick Host: where Pick Host pins the device and
  balances the account, Pick Account pins the account and lets the CLI place it.
  It launches `agents run <harness>@ --interactive --device auto`, so agents-cli
  routes to a picker-eligible worker and shows that device's interactive account
  picker there — the same usage-aware picker as elsewhere, with each account's
  remaining headroom, and sign-in-required accounts selectable so they can
  authenticate in place. Registered for every runnable harness (Claude, Codex,
  OpenCode, Cursor, Antigravity, Grok, Kimi, Droid). Per-harness only: `run auto@`
  has no concrete harness to pick an account for, so there is no device-agnostic
  variant.
- **`Agents: New <Harness> (Pick Host)` now balances the account on the chosen
  device instead of prompting for it.** Picking the device no longer stops on a
  second account/version prompt; the launch adds `--strategy balanced`, so the CLI
  routes around signed-out or throttled accounts on that box, weighing usage
  headroom where it can read it. To choose a specific account, use the new Pick
  Account command.

## [0.9.369] - 2026-09-10

- **Fix: reused agent terminals follow their new session (PHNX-3939).** Exiting
  session A and starting session B in the same still-focused Agents terminal no
  longer leaves the status bar and Active Session sidebar pinned to A. Accepted
  session-row stream facts now reconcile the terminal registry before either
  consumer refreshes. During the brief A/B overlap, distinct live claims remain
  ambiguous regardless of start time, leaving the existing A binding unchanged.
  Removing A makes B authoritative, while a later `previous: true` A row cannot
  steal the tab back. Terminal-selected sidebar state follows the exact tab across
  that rebind; an explicit Fleet selection remains session-based. The focus path
  now uses the same stream join, with no local state-file read, poll, transcript
  read, or cross-device raw terminal-ID fallback.

## [0.9.368] - 2026-09-10

- **Fix: ordinary launches preserve the exact workspace locally and remotely (PHNX-3970).**
  New, Auto, and Pick Host used `agents projects view <workspace>` to turn any
  containing managed-project match into `--project`, then dropped the exact
  `--cwd`. When several child projects shared one monorepo root, the lookup's
  first weak match silently sent the terminal to that child's `defaultPath`.
  Ordinary launches now carry the open workspace through unchanged — either the
  monorepo root or a specifically opened nested project directory. Only the
  explicit Pick Project command may replace it with a project's configured path.
  Local, version-pinned, and queued launches now pass that cwd explicitly too;
  legacy custom commands and shells start their terminal in the active workspace.

## [0.9.367] - 2026-09-07

- **Contain process leaks that could orphan a fork-bombed subtree and crash the
  host.** In the agents-cli 1.22.85 incident, a spawned `agents` child
  fork-bombed `secrets __serve`; every spot in the extension that spawns a
  killable `agents`/CLI child killed only the direct pid, so the runaway
  grandchildren were orphaned instead of reaped — swap exhaustion, then a Mac
  crash. Three independent fixes, from the same crash-risk audit:
  - **Process-group kill.** `labelgen.ts`, `commitgen.ts`, `draftPrompt.ts` and
    `prewarm.simple.ts` now spawn their killable child detached (its own POSIX
    process-group leader) and reap through a shared `killProcessTree` helper
    (`src/core/processTree.ts`, SIGTERM then SIGKILL on the whole group) instead
    of `child.kill()` on the direct pid alone.
  - **Circuit-breaker the feed-watch respawn.** The elected stream leader's
    `agents feed watch` child already backed off exponentially to a 30s cap
    (PHNX-3818), but still respawned forever. It now trips a breaker and stops
    respawning — with a loud, actionable error (`agents doctor` / `agents
    upgrade`) — after 5 consecutive crashes within 3s of starting; a single
    valid protocol event resets the streak, so a merely-flaky child never trips
    it. A stop/start cycle (demand dropping to zero and back) gives a tripped
    breaker a fresh slate.
  - **Don't pile label-gen onto a restore burst.** Restoring a crash's persisted
    tabs already fans out one resume per tab (PHNX-2477); each restored tab also
    used to arm a headless `agents run claude` label-gen call immediately,
    multiplying the CLI-spawn fan during the most fragile boot window. Label-gen
    is now suppressed for the duration of the restore batch — each tab still
    gets a label via the existing first-N-words fallback — and resumes normally
    once the batch finishes.

## [0.9.366] - 2026-09-06

- **The Active Terminal sidebar is the ONE session preview, and it finally has
  data (PHNX-3939).** Three changes that only make sense together.

  *The cards finally have data.* Deleting the producer in 0.9.361 also deleted the
  sidebar's only data source, so 0.9.363's Goal/Progress/Checklist cards were built
  on a store nothing wrote to and the panel rendered a header and "No checklist
  yet" forever. The demand-gated producer restored above is what feeds them; every
  card below is a synchronous read of that warm store, with no fetch on tab switch.

  *Dead code went with it.* `DetailPane`, `HostDetail`, `SessionPreviewCard`,
  `AgentDecision` and the `sessionPreview` normalizer existed only to render inside
  the rail; they and their two `?view=` preview-harness routes are deleted rather
  than left behind to look used. The vestigial `selectedHostId` / `hostConfigError`
  / `hostInventories` state and the host-inventory message listener go too — their
  entry point had been dead since PHNX-3594 and the rail was their last reader.

  *One preview, two triggers.* The sidebar's subject is the last of {the focused
  agent terminal, a clicked Fleet row}. A session with no tab in this window still
  renders, from the stream row alone. The Fleet webview's right-hand detail rail is
  gone — the stats dump, the tool histogram, tests/errors/hooks/dirs, the reply box
  and the close button — along with the `rightOpen` layout pref that used to
  restore a blank third-width column with nothing selected (the PHNX-3938 defect,
  now impossible rather than merely gated). Its three real actions moved into the
  sidebar: **Focus** and **Resume** in the header, the reply field in the footer.
  The list keeps search, filters, grouping, the row Resume button and
  expand-in-place, and selecting a row now spawns no CLI process at all.

  *New cards.* **Request** shows the user's own sentence in bold, with images,
  files, `@dirs`, pasted terminal and slash commands lifted out into chips and the
  whole turn (plus the first one) behind a "Full request · N chars · T turns" fold
  — never a rewrite. **Timeline** shows the CLI's narration-anchored fold: one step
  per thing the agent said with its tool calls folded into counts, newest five,
  three more on demand, one counter for everything older, an amber now-line on the
  live step carrying the harness's own label for the running tool, and chips for
  the verb mix, failures, blocked calls and milestones. User turns render as hollow
  dots with quoted text; a harness that wrote no narration renders muted as
  derived. **Files** lists what the harness recorded as created/modified/deleted.
  `◈ Goal` no longer falls back to the topic — with the Request card leading, that
  fallback printed the same line twice.

  *States it stops faking.* When the presentation store has seen no `reset` for the
  subject's scope, the Timeline card says "Waiting for the session stream…" and
  names the command it expects. When the CLI marks a harness's timeline
  `unavailable`, the card says so with the reason. On an older CLI the request
  falls back to the cleaned prompt then the topic, the timeline falls back to the
  summarizer checkpoints, and the Files card does not render — no value is ever
  invented.

- **Fix: Focus on a local session no longer pins the tab to a device that does
  not exist (PHNX-3939).** The sidebar's **Focus** button passed the projected
  `sessionHost` straight through as the device, and a local session's projected
  host is the `this-mac` sentinel — so focusing a local session with no tab in
  this window opened it tagged as remote. The auto-label poller then took its
  offloaded branch and ran `agents sessions <id> --json --device this-mac` on
  every tick, resolving to no registered device and failing into a silent catch
  forever. Focus and Resume now share one `remoteDeviceArg` fold (the only
  converter from a projected host to a `--device` argument), which also replaces
  the third hand-copied list of local identities in `settings.vscode.ts`.
- **Deleted the last of the Fleet rail's side channel and the code it orphaned
  (#59 review).** The `fetchSessionPreview` host handler and the
  `agents sessions preview <id> --json` spawn it dispatched to survived the
  rail's deletion with only the webview caller removed; both are gone, and the
  no-subprocess guard now scans the extension host too instead of just the pane.
  `WatchdogDetail`, `CloudActivityFeed` and the `cloudActivity` module only it
  used had no importers left; the dead `.detail-col` styles went too, with the
  Foreman overlay clearance they carried moved onto the feed column that now sits
  under the orb.

## [0.9.365] - 2026-09-06

- **A desktop-launched worker session keeps its real execution host on a local
  editor tab (PHNX-3939).** `toFloorAgentFromUnified` no longer clobbers a
  projected session's `host`/`hostLabel` to `this-mac`. It carries the CLI's
  canonical reconciled row through unchanged, so a session that runs on a remote
  worker box but is attached to a tab in this window is attributed to the worker —
  while the **live terminal in this window stays the reply transport** (a separate
  concern from the execution host). A session already running on this machine still
  reports `this-mac`, so the local case is byte-identical.
- **The Sessions row no longer fakes a "You ›" line from a task label
  (PHNX-3939).** The compact card only prints "You ›" when the CLI carried a
  genuine first user turn; a synthesized label (topic, worktree slug, tab name)
  stays the row title instead of being quoted back as the user's own words.
- **Restored the canonical session stream — behind a demand gate (PHNX-3939).**
  The elected leader again owns one `agents feed watch --json` producer feeding
  the `sessionPresentationStore` every window reads (the receive side survived the
  e0f4831 removal but was left unfed, so live host/attention attribution silently
  went stale). It now spawns **only while a window needs it** — a visible Fleet
  dashboard or active-session sidebar, or a tracked-but-unresolved agent tab — and
  is torn down when none do, so the always-on CPU/ssh load that e0f4831 removed
  does not return. One producer serves every follower; a window that gains demand
  is replayed the current rows and then live events.
- **Fix: a new question no longer hides behind a resolved one (PHNX-3939).** The
  presentation store's attention join returned the first item by insertion order
  regardless of state, and kept a resolved copy — so *ask A → resolve A → ask B*
  left the card showing the stale, resolved A. Resolved attention is now dropped to
  a receipt and the join prefers the live (open, most-recent) item.

## [0.9.363] - 2026-09-05

- **Active Terminal sidebar leads with Goal + Progress + an always-on Checklist
  (PHNX-3939).** The work card used to open with the raw, rambling first request.
  It now shows a clean **◈ Goal** (1–2 lines), a live **Progress** list of the
  agent's checkpoints, and an **always-on Checklist** — in that order — with the
  full request demoted below into a collapsible **Request** section. The three new
  signals (`goal`, `checkpoints`, `summaryChecklist` + `summaryState`) ride the
  existing `agents feed watch` session stream from a companion agents-cli change;
  the extension only renders them. Nothing new is fetched, spawned, or parsed on a
  tab/terminal switch — the switch path stays synchronous off the warm
  `sessionPresentationStore`, so the refresh is instant (the owner's zero-overhead
  requirement). The Goal falls back to the session topic and the Checklist falls
  back to the live TodoWrite list on an older CLI that carries none of the new
  fields; while the summarizer is still working the Checklist shows "Summarizing…",
  and "No checklist yet" once it settles.

## [0.9.362] - 2026-09-04

- **Fix: the Fleet view no longer opens with a blank detail rail on the right
  (PHNX-3938, folds in PHNX-3592).** `rightOpen` is a persisted layout pref that
  is re-saved `true` every time a session detail is opened, but the selected
  session itself is not persisted. So on the next extension open the rail was
  restored open with no selection and rendered its "Select an agent or issue…"
  placeholder — a blank column eating roughly a third of the width for nothing.
  The detail rail now renders only when it is open **and** something is actually
  selected (a session on the Sessions/Agents center, or a device on the Hosts
  center); the now-unreachable empty placeholder is removed. Before: the session
  list shared the width with an empty rail on every open. After: the list uses
  the full width until you click a session, which opens the rail as before.

## [0.9.361] - 2026-09-03

- **Perf: removed the always-on `agents feed watch` load hog from the monitor
  host.** The elected-leader window spawned `agents feed watch --json` 24/7 via
  `SessionCliStream` to feed a session-*presentation* store. In practice that
  command busy-polls at ~31% CPU and fans out accumulating ssh connections to the
  whole fleet without reaping them — on a real box two watchers pinned ~63% CPU
  for 6+ hours feeding a view that does not render, never gated on the Fleet panel
  being visible. Deleted `src/monitor/sessionCliStream.ts` and stripped the
  `sessionCli` detector + follower-replay wiring from `host.ts`. The session
  *browser* (`agents sessions --json`) is a separate path and is untouched; the
  harmless receive-side plumbing (protocol fact, `sessionPresentationStore`,
  extension routing) is left for a follow-up since it causes zero load.
- **The empty Dispatch bar is gone from the Fleet view; Dispatch moved into the
  top header (PHNX-3925).** With the center counter tabs removed (PHNX-3594) and
  no task tab open, the `FloorSubtabs` strip collapsed to a blank full-width band
  whose only content was the green Dispatch button stranded on the right — a
  wasted toolbar row under the FLEET/BENCH/PANEL header. The strip now renders
  only when at least one task tab is open, and the lime **Dispatch** button lives
  in the top header, just right of the search box. Before: a full empty toolbar
  band with a lone right-pinned Dispatch button. After: no band, Dispatch pinned
  in the header where it is always reachable. The header button appears only on
  the Fleet tab; opening a task tab still brings the sub-tab strip back.
- **Fix: the returning sub-tab strip no longer double-renders Dispatch
  (PHNX-3925 follow-up).** When a task tab was open on the Fleet tab, the
  `FloorSubtabs` strip still carried its own right-pinned Dispatch button
  alongside the new header one — two identical lime **Dispatch** buttons on
  screen at once. The strip's button (and its now-dead `onDispatch` prop, whose
  handler always dispatched with no ticket because `selectedTicketId` was never
  set) is removed; the header button is the single Dispatch entry point in every
  Fleet-tab state.

## [0.9.360] - 2026-09-03

- **The host badge moved off the agent tab title into the status bar, and shared
  fleet stems are shortened (PHNX-3893).** A session dispatched to another box
  used to title its tab `CC - [host/yosemite-m3]` — the CLI's `[host/<device>]`
  fallback label crowding the tab. That fallback is now dropped from the tab
  (the tab reads `CC`, or its real topic/name if it has one), and the executing
  device shows in the focused terminal's status bar instead (`$(vm) m3`),
  alongside the existing model/account/session content. When several fleet
  devices share a common prefix (`yosemite-m3`, `yosemite-m2`, …) the badge
  shows only the unique suffix (`m3`), cut at a real token boundary so a name is
  never sliced mid-token; a device with no shared prefix shows its full name.
  Shortening only applies when the result still identifies a box: if two
  devices would reduce to the same badge (`prod-m1` and `staging-m1` → `m1`),
  or a suffix would collide with another device's real name, the colliding
  devices keep their full names; and an all-digit suffix is refused outright,
  so `mark-1` alongside `mark` stays `mark-1` rather than becoming `1`.
  Local sessions and sessions with a real name/topic are unchanged. The host
  rides the stream's structured `machine` field — no label string-parsing, no
  new fetch (`src/core/deviceName.ts`, thin-client rule).

## [0.9.359] - 2026-09-03

- **The Previous band no longer looks empty for a user returning after a long
  gap (PHNX-3811).** `previousInitialCount` bounded Previous (resumable)
  sessions to the last 7 days, capped at 50 — but returned 0 when every
  resumable session was older than that window, even though resumable history
  existed further back. It now falls back to up to 10 most-recently-active
  Previous rows when the 7-day window itself is empty; "Show more" still pages
  further back from there, and the bounded-window behavior is unchanged
  whenever it yields at least one row.

## [0.9.358] - 2026-09-03

- **A plain Sessions row click no longer opens two detail surfaces at once (PHNX-3879).**
  Clicking anywhere on a row fired both the inline expand (row grows in place)
  and the right detail rail — duplicated detail for one gesture, and the list
  jumped under the cursor as the row grew. A plain click now only selects the
  row for the right rail; inline expansion moved to its own chevron control
  (`sx-expandbtn`, keyboard-reachable, `aria-expanded`) matching the row's
  existing icon-button idiom.

## [0.9.357] - 2026-09-02

- **Bound three subprocess-spawn paths that could each independently storm the CPU (PHNX-3816/3817/3818).**
  Follow-ups to the PHNX-3768 crash fix, from the same crash-risk audit:
  - **Auto-label spawns are now concurrency-capped** (PHNX-3816). Each unlabeled
    agent tab summarizes itself by spawning a headless `agents run claude`; a
    mass-open (e.g. a crash-restore reopening many tabs) fired one per tab at
    once. A shared bounded-concurrency limiter (`src/core/concurrencyLimiter.ts`)
    now runs at most two at a time and queues the rest.
  - **The elected stream leader backs off when its `agents feed watch` child keeps
    dying** (PHNX-3818). A broken or half-upgraded `agents` bin used to respawn the
    watch child every 1s forever; the restart delay now grows exponentially up to
    30s and resets the instant a valid event proves the child healthy.
  - **The dispatch plan-watch poll is backed off and deadline-bounded** (PHNX-3817).
    It polled `agents sessions <id> --json` every 2s for 20 min (up to 600
    subprocesses per plan); it now backs off to an 8s cap. (The full fix — reading
    the plan from the stream with no fetch — is tracked as PHNX-3819.)

## [0.9.356] - 2026-09-02

- **Fix a multi-window crash-recovery resume storm that could pin CPU and crash the host (PHNX-3768).**
  Terminal-to-session crash-recovery state (`prewarm.mappings` and
  `prewarm.cleanShutdown`) was stored in the extension's **machine-global**
  `globalState`, read and written by every open window. After a non-clean
  shutdown, *every* window's activation iterated the entire machine's mapping
  set, reopened and re-resumed each recorded session into whatever window had
  just opened, and wiped every other window's recovery state in the same pass.
  With several windows open across projects this became an N-window storm of
  `agents sessions resume` processes that oversubscribed the CPU and could crash
  the machine. The state now lives in per-workspace `workspaceState` (mirroring
  the already-workspace-scoped `restoreAgentTerminals` disk path), so a window
  only ever restores or clears its **own** workspace's sessions — no
  cross-workspace resurrection and no cross-window state wipe. A one-time,
  workspace-scoped migration folds any pending pre-upgrade crash-recovery data out
  of the old machine-global store so an in-progress restore survives the upgrade,
  and folder-less ("empty") windows skip prewarm recovery entirely (matching the
  disk-persist path).

## [0.9.355] - 2026-09-02

- **New `Agents: New <Harness> (Pick Project)` command variant** (PHNX-3800).
  A fourth per-harness palette command alongside the default, `(Pick Host)`, and
  `(Auto)` variants — generated for every active harness (Claude, Codex,
  OpenCode, Cursor, Antigravity, Grok, Kimi, Droid). It never prompts for a host:
  placement stays automatic (`--device auto`) with balanced account rotation
  (`--strategy balanced`), exactly like `(Auto)`. It first shows a quickpick of
  your projects (name + description, sourced from the existing
  `agents projects list --json` consumer) and launches the agent landed in the
  chosen project's path on the auto-selected worker via `--project <slug>` — the
  CLI resolves the remote cwd. An empty or unavailable project list, or a
  cancelled pick, aborts the launch cleanly rather than opening an agent with
  nowhere to land.

## [0.9.354] - 2026-09-02

- **Fleet: filter sessions by project, and no more blank "no project" group (PHNX-3796).**
  - **Project filter.** A searchable `Project` control joins Group and Sort on the
    Sessions toolbar: every project in view with its session count, plus **All
    projects** and **Unassigned** as first-class picks. The pick scopes the row list
    AND the status-chip counts (All / Active / Idle / Blocked / Favorites / Needs you),
    and is remembered across reloads. A remembered project that has left the fleet
    falls back to All projects instead of an empty list.
  - **Widened attribution.** A session's project no longer comes from its cwd alone.
    `sessionProjects.ts` walks the hints the projected row already carries — cwd or
    worktree path, the CLI's repo word, the PR's `owner/repo` slug, then branch,
    worktree slug, and team — matching each with the same `matchLinearProject` the
    host uses to bind a folder to a Linear project. Repo slugs keep its (word-wise)
    containment match; weak hints must match an already-known project exactly, so a
    branch that merely carries a project's word never files work under it.
    Prompts are deliberately not mined. No new fetch, no
    polling: every hint is a field already on the stream, and the extension host now
    keeps the CLI's own project word for a cwd-less row instead of dropping it
    (`normalizeActiveSession`).
  - **Unassigned is a real bucket.** Sessions no hint can attribute get `''`, which
    renders as a labeled **Unassigned** group stating its reason ("cloud & no-repo
    runs — no cwd to match") instead of the old `—` placeholder that read as a blank
    header, and it always sorts last however large it is. Each row offers **+ assign
    project**, the group header offers **assign all**; both open the same searchable
    menu (managed projects included) and persist locally, like pinned favorites.
  - **`linearProjects.ts` moved to `src/shared/`** so the host and the webview match
    project identity with one implementation instead of two. Its containment fallback
    is now WORD-wise rather than character-wise: `crush-cli` normalized to `crushcli`,
    which contains `rush`, so an unrelated repo used to file itself under a short
    project name. `agents-cli-web` → `Agents CLI` still works; `crush-cli` → `Rush`
    no longer does. Historical rows also resolve their cwd before the CLI's project
    word (they had the precedence reversed), so a user project rule wins there too.
  - **One word for one state.** The agent feed's Group-by-Project bucket for a session
    with no project now reads **Unassigned**, matching the Sessions surface, and the
    Recap ledger runs its rows through the same attribution so a cwd-less row can never
    render the run-context word "cloud" as a project name. (Tickets keep "Unlabeled" —
    a ticket with no project is a different thing.)
## [0.9.353] - 2026-09-02

- **Dead-code sweep (non-overlapping subset).** Removed ~200 LOC of unreferenced
  code that no call site, test, or command contribution touches, verified with a
  repo-wide reference scan:
  - `ui/settings/utils/formatting.ts` — dropped 9 orphaned formatters
    (`formatTimeSince`, `formatTimeAgo`, `formatSessionTimestamp`,
    `formatTimeAgoSafe`, `formatPreview`, `getTaskSummaryStatus`,
    `formatAgentCount`, `getAgentDisplayName`, `formatActualTime`); only
    `formatPreviewTerminalTitle` was ever imported.
  - `ui/settings/components/panel/TuneSection.tsx` — dropped the two dead
    exports `EditorSection` (its toggle is inlined in `PanelTab`) and
    `NotificationsSection`. Note: `NotificationsSection` was the only renderer of
    the "Notify when agent needs approval" control, but nothing mounted it — it
    was already non-rendering, so this removes dead code without changing current
    behavior. Re-adding that settings control is separate feature work.
  - `src/vscode/settings.vscode.ts` — removed `setDefaultModel` (dead raw
    agents-config writer, no callers).
  - `src/core/panel.helpers.ts` — removed `parseWorktreeListPorcelain` (no
    callers; `agentPanel.vscode.ts` builds its own `WorktreeRef[]`). The
    `WorktreeRef` interface stays — it is still imported.
- **README keybindings corrected** against `package.json` contributions:
  `Cmd+Shift+C` is Continue-from-selection (Clear is `Cmd+Shift+X`),
  `Cmd+Shift+D` is Dispatch-a-task (Dashboard/configure is `Cmd+Shift+F`), and
  Resume (Best Profile) is `Cmd+Shift+Alt+J` (plain `Cmd+Shift+J` spawns with a
  prompt).
- Deliberately left the prewarm / `sessionParse` / poller debt untouched — that
  is being deleted wholesale by the in-flight session-identity refactor.

## [0.9.352] - 2026-09-01

- **Projects management moved to Settings (PHNX-3592).** Removing the Fleet
  view's left rail (PHNX-3594) left the managed-Projects pane unreachable —
  nothing called `setCenter('projects')` anymore, so the pane was dead code in
  `UnifiedAgentsPane`. Projects (add / remove / link a Linear project) now lives
  in the **Settings → Projects** section (`FleetProjectsSection`), self-contained
  for its own data like the other Panel cards. The Fleet view keeps a lean
  `managedProjectsData` fetch only for the sidebar top-3 and the feed's
  linked-project lookup; its dead `ProjectsPane` branch and now-orphaned
  Linear/folder-picker state are removed.

## [0.9.351] - 2026-08-30

- **Sessions view UX overhaul (PHNX-3621).** Full pass on the Sessions row,
  expanded card, and list controls:
  - **Real prompt as YOUR REQUEST.** The row now shows the genuine first user message
    (`firstUserMessage`, backfilled from the CLI index) instead of the recap
    header, with a "See more" expansion — never a synthesized title.
  - **Metadata pills that navigate.** Ticket and PR links open through the
    extension host's `openExternal` bridge, and the repo pill is derived only from
    a real `github.com/<owner>/<repo>/pull/<n>` URL — falling back to copy-on-click
    when no safe URL is available; all pills stop row propagation.
  - **Readable timing.** Row timestamps read as compact relative ages (`2h ago`,
    `3d ago`) with an absolute start–end range on hover.
  - **Logo-only headers, device shown once.** The header shows the harness logo
    only (no redundant name); the owning device is stated a single time in the card.
  - **One Resume.** A single compact "Resume" reopens the session on its owning
    device and opens immediately; right-click offers "Resume on a different
    device…", a context menu that lists online/offline reachable peers and uses
    the CLI migration verb before focusing the confirmed-live target. Remote
    transcript paths are never reused as local terminal working directories. An
    unpresented CLI harness keeps its opaque recovery identity across editor
    reloads instead of borrowing another harness's prefix. "Resume here" is gone.
  - **Real grouping + status model.** Group by Project / Device / Status / None
    (the Previous band honors the grouping too), with status filter chips —
    Active (green) / Idle (amber) / Blocked (red) / Favorites — driven by one
    shared `sessionStatus` classifier so chips and Group: Status agree.
  - **Refactor.** The oversized `SessionsPane.tsx` is split into focused
    components under `sessions/` (`SessionRow`, `RowLinks`, `sessionActions`,
    consolidated row styles).
  - **One Sessions stream.** Previous/recoverable rows now come only from the
    canonical watch projection; opening Sessions no longer starts a separate
    fleet-wide history sweep.
- **Test infra: host bridge is resettable (`resetVsCodeApi`).** The webview host
  API is a process-wide singleton resolved on first use; a test that installs its
  own `acquireVsCodeApi` now resets it so its stub is actually observed instead of
  silently inheriting whichever host an earlier test file resolved first.
- **Declutter the FLEET view (PHNX-3594).** The Fleet is now just the session list.
  The left icon rail (`FloorRail`) and its expanded projects/devices sidebar are
  removed entirely, and the Backlog / Recap / PRs centers leave the Fleet — Backlog
  already lives in BENCH, and their now-dead derivations (`floorTickets`,
  `fleetDevices`, `recapDays`, `prRows`) and the lazy `fetchRecap` sweep are deleted
  so nothing computes for chrome that no longer renders. Dispatch stays pinned in the
  header, and the rail's **Needs-you** scope survives as an amber “Needs you N” badge
  on the Sessions surface (a toggle over the list, distinct from the All / Active /
  Favorites chips). The Projects + Devices filters move to **Settings**: project
  mapping via the existing Project Rules section, and a new **Devices** section that
  lists the registered fleet (name + online) from the same `listDevices` round-trip.
- **“Host” → “Device” across the UI.** Every user-visible “Host(s)” label is now
  “Device(s)” (the session Group-by option, the sidebar section header, the
  saved-views axis, ticket detail, and the empty detail-pane copy). Internal
  identifiers (`hostFilter`, `hostId`, `host` data fields) are unchanged.

## [0.9.350] - 2026-08-30

- **Sessions detail pane closes cleanly (PHNX-3593 follow-up).** With the right
  detail panel no longer gated by center, its “×” now fully collapses the pane
  (drops `rightOpen`) instead of only clearing the selection — on the Sessions
  view there is no side-panel toggle, so the old behavior wedged the column open
  on the empty “Select an agent…” placeholder. The remote/cross-host session
  detail, which had no close control at all, gains the same “×”. The left nav
  rail/sidebar stays off the decluttered Sessions list.
- **Sessions rows: clickable metadata pills + an expanded card that adapts to data
  (PHNX-3593 follow-up).** Every metadata pill (ticket, PR, repo, branch, device) in
  both the collapsed row and the expanded Catch-up now copies its value on click and
  calls `stopPropagation`, so clicking a ticket copies it instead of toggling the row
  (the reported bug — expand fires only from the row body). The expanded card shows
  the prompt once (the duplicate `Goal` summary renders only when it genuinely differs
  from the ask), and ENDED/Previous sessions — which have no tool stream — drop the
  all-grey activity bar and empty attachment thumbnails for a one-line meta
  (`Last active … · started … · resumable on <device>`). Live sessions keep the
  activity bar and checklist.

## [0.9.349] - 2026-08-30

- **Fix the previous-sessions classification + declutter the FLEET view
  (PHNX-3593 / PHNX-3594).** A session that is still live is no longer mislabelled
  Previous — classification keys strictly on the CLI's `state: 'inactive'`, not the
  `context: 'recent'` tag the picker fetch stamps on every row, and only
  genuinely-inactive rows fold into the Sessions surface (so live picker rows never
  duplicate the live roster). The row no longer draws a per-session `PREVIOUS`
  badge (the band header already says it), and the Resume/View action + age + dot
  now live in their own fixed column that can't overlap the title or the lone
  phase pill in a narrow panel. Previous defaults to at most 50 rows from the last
  seven days; its header reports “shown of total,” ten-row paging is explicit, and
  both Resume-all actions count only shown resumable rows. The FLEET view is
  decluttered to the session list: the center counter pills are gone (Dispatch stays
  pinned in the header), the All-projects/All-hosts dropdowns are removed, and a
  one-time preference migration defaults both the left rail and right detail panel
  closed. Selecting a session opens its detail in place; the Foreman debug panel also
  starts closed.

## [0.9.348] - 2026-08-30

- **Sessions list shows previous (crashed/ended) resumable sessions (PHNX-3593).**
  After a reboot prunes dead PIDs, the durable transcript index still knows every
  resumable session — the Sessions surface now folds those in from
  `agents sessions --json` as a bounded **Previous · resumable** bottom band
  (last 7 days / 50, with "Show 10 more" paging further back and a group
  **Resume all N**). Live rows always win over an index row for the same session,
  and previous rows never leak into the live feed. Every row is device-labelled;
  per-row **Resume** runs the CLI's own recovery command
  (`agents sessions resume <id> --device <device>`), while a non-resumable harness
  (grok / gemini / droid / cursor) shows **View** instead of a dead Resume. The
  filter chips are now exactly **All · Active · Favorites** (the Orphaned chip and
  the tmux-era reconnect concept are gone; Starred is renamed Favorites). Rows are
  compact by default and click to expand into a full detail card — the ask,
  an activity bar, the checklist, and a catch-up row (ticket / files / session /
  device / Resume here).

## [0.9.347] - 2026-08-30

- **Repair the Sessions browser and reload restoration (PHNX-3580).** Session
  recap rows now use the same 108px box geometry as the virtualizer, constrain
  transcript text to the available width, and collapse secondary controls in a
  narrow VS Code view instead of rendering 140px clipped bands. Window reload
  no longer mistakes an unresolved terminal-editor input for a live agent tab:
  a scanned terminal without a backing process is left to the persisted-session
  path, which recreates and resumes the actual Claude/Codex terminal.

## [0.9.346] - 2026-08-30

- **Replace the Active Terminal utility stack with an outcome-oriented Active
  Session work card (PHNX-3574).** The focused-agent sidebar now leads with the
  original request and attachments, then renders session metrics, checklist
  progress, created plans/artifacts, ticket and PR links, spawned-team summary,
  current activity, and a compact recent-files disclosure. Removed the generic
  Quick Actions, Quick Prompts, worktree/CWD navigation, empty Plan card, and the
  separate Issues webview so the sidebar answers what the agent was asked to do,
  how far it is, and what it produced. New live fields remain a projection of the
  canonical `agents feed watch --json` row; the extension adds no transcript scan,
  polling loop, or filesystem fallback.

## [0.9.345] - 2026-08-30

- **Fix the Active-Terminal sidebar stuck forever on "Loading…" (PHNX-3517).** The
  panel's webview never rendered — on every session, silently — because a single
  mis-escaped regex in the inline script (`/^[/\\]/` written inside a template
  literal shipped as the malformed `/^[/\]/`) threw a `SyntaxError` that crashed the
  ENTIRE webview script on parse, so it never attached its message listener or asked
  the host for a snapshot. The instant/todo-forward work in 0.9.344 was correct but
  had no effect because the script was dead on arrival. Replaced the regex with a
  backslash-free char-code check (so template-literal escaping can never mangle it
  again) and added a regression test that compiles every `<script>` block renderShell
  emits and fails on any syntax error. The sidebar now renders the session preview
  (agent, activity, checklist, PR, recent files). Source:
  `src/vscode/agentPanel.vscode.ts`, `src/vscode/agentPanel.webview-syntax.test.ts`.

## [0.9.344] - 2026-08-30

- **Instant, todo-forward session preview in the Active-Terminal sidebar (PHNX-3517).**
  The `agentsPanel.terminal` sidebar used to hang on "Loading…" and took seconds to switch
  because `buildSnapshot` rendered all-or-nothing behind 2–8 serial CLI subprocess spawns
  (`agents sessions … --include tools` for the checklist, `agents teams status` per team)
  and a webview handshake with no timeout — unusable at 200+ open agent tabs. It now paints
  **synchronously from the CLI-normalized session stream** — `presentedSessions()` (the ext's
  mirror of the `agents sessions watch --json` shape) → `RemoteSession`, the same normalized
  rows the Fleet already reads. topic, last message, the todo checklist, the "now" activity,
  PR url, branch, and version/account come straight off those normalized fields with **zero
  subprocess** and **no re-derivation in the extension**, so switching among hundreds of tabs
  repaints instantly. The card is reordered todo-forward (header → what it's doing now → the
  checklist → the rest), and a handshake fallback re-posts the snapshot until the webview
  acks so a dropped `ready` can never wedge "Loading…" again. The teammate-DAG spawn is
  dropped from the hot path (the Fleet panel owns that view). Two fields that
  were only available via the removed spawn are intentionally dropped from the
  instant card — the "N messages" count and the recent-files list — since they
  are not on the warm stream; they can return as a lazy enrich of the active tab
  (`fetchSessionPreview`) without touching the instant paint. Source:
  `src/vscode/agentPanel.vscode.ts`.

## [0.9.342] - 2026-08-28

- **Removed dead client-side re-derivation left by the zero-dup cleanup (PHNX-2484).**
  The Phase-0 slice of the zero-duplication audit: pure deletions of extension code with
  zero non-test callers, superseded by canonical agents-cli JSON. Gone are the floorModel
  question heuristics the PHNX-2975 rebuild orphaned — `parseStructuredQuestion`,
  `structuredQuestionFromToolCalls`, `structuredQuestionFromRemote` and their private
  helpers (`slugifyQuestion`, `extractChoiceOptions`, `questionCore`, `stripLeadIn`,
  `cleanOption`) plus the `RemoteQuestionInput` type — the adapter now sources the
  structured question from `structuredQuestionFromAttention` (CLI attention stream). Also
  gone: the device-probe parsers superseded by `agents devices status --json` —
  `deriveHostLoad` / `parseRemoteCpuRatio` (`dispatchRanking.ts`) and `parseUptime` /
  `parseVmStat` / `parseLinuxMemInfo` (`deviceHealth.ts`). No behavior change; the live
  question path, `latestTodos`, `isDeviceOnline`, `DeviceStats`, and the `StructuredQuestion`
  type are untouched. Source: `floorModel.ts`, `dispatchRanking.ts`, `deviceHealth.ts`.

- **Rebuilt the Fleet "Needs you" surface on the CLI attention stream (PHNX-2975).** The
  extension used to re-derive "needs you", stall, and the section's order client-side, and
  got it wrong (a wall-clock "stalled" guess could sort above a session actually awaiting
  input). The client classifiers are deleted — `derivePhase` (multi-signal phase
  re-computation), `deriveNeeds`, `deriveStalled`, `STALL_THRESHOLD_MS` + `heartbeatLevel`
  (the invented 90s "stuck" heuristic), and `PHASE_RANK`-as-needs-ranker. The "Needs you"
  section's membership, per-row reason, and order now come entirely from the CLI attention
  rows (`RemoteAttention` on `agents feed watch --json`): membership is
  `attention.state === 'open'`, and order is the attention KIND — question → permission →
  plan_review → declared → failure → stall → review (`ATTENTION_KIND_RANK`,
  most-stuck-first within a kind). Stall is now the CLI's `attention.kind === 'stall'`, not
  a client heartbeat; `FloorPhase` no longer carries a `stalled` member (it is a straight
  rename of the CLI status via `phaseFromStatus` for an unindexed local tab, else
  `RemotePhase`). The phase-progress ordering the Sessions surface and idle/running/done
  lanes use is preserved as `PHASE_PROGRESS_RANK` (still shared with `sessionsModel` to
  avoid the RUSH-2838 drift) — it orders a CLI-provided field and is not the needs-you
  ranker. Idle-above-running invariant preserved. Source: `floorModel.ts`,
  `floorAdapter.ts`, `UnifiedAgentsPane.tsx`, `FeedItem.tsx`, `AgentDecision.tsx`,
  `sessionsModel.ts`, `docs/session-projection.md`.

- **Bounded the one-shot `agents` refresh spawn so a hung child can't orphan (PHNX-3467).**
  `src/core/handoff.ts` `runAgentsSessions` was the only agents-CLI runner in the
  extension without a timeout (siblings `agentsBin.ts` 30s, `foreman.sources.ts` 3s,
  `tasks.vscode.ts` 15s all bound theirs). Driven by the agent panel's session-tool-stats
  refresh and per-terminal handoff, a wedged `agents sessions` child — the sleep/wake or
  stuck-read failure mode — was never killed: it orphaned (reparented, untracked) and,
  because callers coalesce onto one subprocess via `toolStatsInFlight`, latched the
  in-flight guard so that session's stats never recovered. Added a 15s deadline
  (`killSignal: 'SIGTERM'`); Node's `execFile` timeout SIGTERMs the child on expiry, and
  the three callers already degrade to null/empty/zeroed stats on rejection. Regression
  test `src/core/handoff.timeout.test.ts` proves a hung child is killed near the deadline.

## [0.9.341] - 2026-08-28

- **Removed the settings dashboard's last three ACTING poll timers (PHNX-3447, PHNX-3435).**
  Finishes the one-scheduler cleanup PHNX-2833 started (the agents-cli daemon, or a CLI
  command it drives, is the only scheduler). `ui/settings/App.tsx` still owned three
  `setInterval` fetch loops: the Linear/GitHub backlog (30s `fetchUnifiedTasks`), the floor
  tasks + terminals (30s `fetchTasks`/`fetchAllTerminals`, PHNX-3435), and the watchdog log
  (15s `getWatchdogLog`). All three are gone. The floor is already streamed from the host
  on every session-CLI-stream change (`refreshFloorFromSessionStream`), so the live path
  needs no poll; the ticket backlog and watchdog log — neither of which is agents-cli daemon
  state fed by that stream — now refresh on real signals instead: panel-visible and VS Code
  window-focus-regained, the same Issues Panel precedent PR #9 set. The host forwards focus
  via `vscode.window.onDidChangeWindowState` → a new `windowFocusRegained` message, consumed
  by the `useWindowFocusRegained` hook. Trade-off (same as the Issues Panel): the backlog and
  watchdog log no longer tick during a long, continuously-focused session with no alt-tab —
  the visible/focus signals and the manual refresh cover that gap. Also adds regression
  coverage for PR #9's previously-untested replacement paths
  (`notifyAgentPanelSessionUpdate`, `refreshIfVisible`/`armFocusRefresh`,
  `computeFloorThroughput`/`pushFloorThroughput`). Source: `ui/settings/App.tsx`,
  `ui/settings/hooks/useWindowFocusRegained.ts`, `src/vscode/settings.vscode.ts`,
  `ui/settings/shared/protocol.ts`.

- **The Agents feed is virtualized so a long fleet no longer renders every row (PHNX-2458).**
  The Floor feed used to mount a DOM node per session/activity row; a busy fleet made the
  panel janky and slow to scroll. It now reuses the Sessions tab's windowing primitive
  (`useVirtualList`) to render only the rows intersecting the viewport plus overscan, with
  spacer divs keeping the scrollbar honest. The idle-above-running ordering is unchanged.
  The window binds its `ResizeObserver` through a callback ref, not a mount-time effect, so
  it measures correctly even though the feed's scroll container only mounts when its tab
  becomes active (the mount-time effect saw a null ref and froze the viewport at a fallback,
  under-rendering rows on taller panels). Source: `ui/settings/components/mission-control/useVirtualList.ts`,
  `UnifiedAgentsPane.tsx`.

- **Removed the extension's ACTING poll timers (PHNX-2833).** Three timers fetched or
  re-parsed on a fixed cadence, violating the one-scheduler rule (the agents-cli daemon,
  or a CLI command it drives, is the only scheduler): the Agent Panel's 4s
  `setInterval(refresh)` (spawned CLI subprocesses + re-read the session transcript every
  tick), the Fleet dashboard's 2.5s `getFloorThroughput` poll from the webview, and the
  Issues Panel's 60s `setInterval(refresh)` (re-shelled to `gh`/`linear`). The Agent Panel
  now redraws only when the session CLI stream actually reports a change
  (`notifyAgentPanelSessionUpdate`, trailing-coalesced so a burst collapses to one rebuild
  plus a guaranteed catch-up run). Fleet throughput is now pushed from the host whenever
  the stream changes instead of pulled by the webview. The Issues Panel re-fetches on
  view-visible and on VS Code window focus regained instead of on a blind interval —
  Linear/GitHub tickets are intentionally NOT agents-cli daemon state (PHNX-2932), so a
  companion CLI stream isn't the right fix there; owning no timer is. Trade-off: tickets
  no longer refresh during a long, continuously-focused session with no alt-tab — the
  manual refresh button covers that gap.

- **The status bar no longer spawns a per-tab `agents sessions` process every few seconds (PHNX-3184).**
  Version + account hydration for a remote (`--device`) tab used to run
  `agents sessions <id> --device <host> --json` — one Node+SSH process per remote tab — re-fired
  by an event-pumped gate with no cache or backoff, so N remote tabs meant N subprocesses every
  ~4–5s (the 2026-08-25 CPU incident, load 10.2/18 cores; agi-cli#3019). That side channel is
  **deleted**. Version and account now ride the single `agents sessions watch --json` stream
  (`version` was already on the wire per RUSH-2205; `account` was added to the CLI backfill), and
  the status bar reads them from the broadcast row via `SessionPresentationStore.liveSession()` —
  zero per-tab subprocesses, and the account fills in on the next stream event with no polling.
  Also fixes a stuck fast id-resolve poller: `setSessionId` now clears it on the no-id→UUID
  transition, not only on a rerun/`/clear` id change. Requires the companion agents-cli change
  that projects `account` onto the watch row; until it lands the account renders blank (never
  wrong). Source: `src/core/sessionPresentationStore.ts` (`liveSession`),
  `src/core/statusIdentity.ts` (`resolveStreamIdentityStamp`), `src/vscode/extension.ts`
  (`applyStreamIdentity` replaces `tryHydrateSessionIdentity`), `src/vscode/remoteSessions.vscode.ts`
  (`fetchSessionIdentity` deleted), `src/vscode/terminals.vscode.ts` (`setSessionId`).

- **The Fleet detail panel now shows what `agents sessions` shows (PHNX-2973).** Selecting a
  session fetches its rich preview digest once — a one-shot `agents sessions preview <id>
  --json` verb (a user action, not a poll) — and renders a picker-parity card at the top of
  the detail pane: the version · shortId · model · account header, cwd · branch · created ·
  active · lasted, msgs · tokens · cost, then **Changes** (＋~− counts, files read, tool
  count, and a per-file diff list), **Tools** (Bash 280 · Edit 11 …), **Tests**, **Errors**,
  **Links** (PR/ticket), **Skills**, **Hooks**, **Repos**, and **Dirs** — in the CLI picker's
  order. The panel previously rendered only cwd/branch, the prompt, progress, checklist,
  latest, and a recent-files list. The CLI already computed every field; the per-file paths
  it used to discard now ride the digest (companion agents-cli change). No transcript parsing
  in the extension — the CLI computes it, the panel renders it (`SessionPreviewCard`,
  `sessionPreview.ts`, `fetchSessionPreview` verb).

- **A follower with no session reset shows degraded, never "0 sessions" (PHNX-2735).**
  `SessionPresentationStore` now tracks CLI stream `reset`s **per scope** (a `Set`,
  not a single global boolean). The elected stream fans out across the fleet and each
  device is its own scope that resets on its own SSH timeline, so the old global flag
  flipped `true` the instant the near-instant local scope reset and claimed the whole
  fleet had reported — flipping the merged Floor to a confident "No running sessions"
  while a real remote box was still en route. The `degraded` signal on the existing
  `allTerminalsData` broadcast now stays true until the stream has reset AND every
  peer the CLI fan-out will actually dial has reported (delivered its reset or been
  marked `unavailable`). The expected peer set (`dialablePeerScopes`) mirrors the
  CLI's own selection — online devices on a POSIX/Windows platform — so an approved
  Tailscale device the CLI never dials (an iPad / phone registered as
  `platform: 'unknown'`) is not waited on, and the gate cannot hang "connecting"
  forever on a box that will never answer. `hasSeenReset(scope?)` is now per-scope
  and a new `pendingScopes(expected)` returns the peers still en route; no side
  channel is introduced.

## [0.9.340] - 2026-08-28

- **Fleet detail panel now distinguishes loading, empty, and error states (PHNX-2976).**
  The detail pane used to render a blank area when upstream data was slow, genuinely
  empty, or failed. It now derives state from the same stream/props it already receives
  (`tasksLoading`, `unifiedTasksLoading`, `remoteSyncError`, and local/remote sync
  staleness) and surfaces a skeleton/spinner for loading, an explicit "No details yet"
  message for real empty states, and dedicated error/degraded states for upstream failure
  or stale snapshots. The fallback summary for cross-host agents also shows an inline
  loading/error/degraded banner while full details arrive.

- **Fork commands now delegate to `agents sessions fork` (PHNX-3409).** `Agents: Fork`,
  `Agents: Fork (Recap)`, and `Agents: Fork (Pick Host)` all run the CLI verb, which
  resolves the source across the fleet and launches a recap-seeded same-harness sibling.
  Fork and Fork (Recap) now behave identically since the verb is always recap-seeded. The
  extension only presents the command and tracks its terminal, so fork lineage, restore,
  and Fleet tracking keep working.

## [0.9.339] - 2026-08-28

- **A session that goes idle stops rendering as "running" (PHNX-2978).** Floor rebuilds
  were coalesced leading-edge only, so the *last* fact in a burst — structurally the
  running→idle transition, the one with no follow-up event — was observed but never
  rendered until a 30s backstop. Rebuild coalescing is now trailing-aware: a fact that
  lands mid-rebuild gets its own trailing rebuild, so the settled state always paints.

## [0.9.338] - 2026-08-28

- **Unreachable agents state the reason before you type, not after (PHNX-2980).** A
  "needs you" row whose reply channel is `none` (a raw non-tmux TTY on another box, a
  headless run with no live tab) used to render option chips, a free-text box, and a
  Send button — all non-functional. You only learned it was unreachable *after*
  clicking Send. The reply block now shows the already-computed reason up front ("Runs
  on `<host>` — open it there to reply") in place of the dead controls. Reachable
  channels (a live terminal, tmux, cloud, team) keep their full controls, and a genuine
  delivery failure on one of those still surfaces its error.

- **A local "New Claude" now labels its tab from the first tick (PHNX-2553).** The
  flagship `Agents: New Claude` command (`launchAgent`) minted no session id, so it
  emitted no `--session-id` and the auto-label poller never armed — the tab kept its
  bare `CC` prefix until something else hydrated it. It now mints the Claude session id
  up front and threads it through the launch command, the terminal env, and the tab
  registration, exactly as the other creation path (`openSingleAgent`) already did, so
  the two paths can no longer drift.

## [0.9.337] - 2026-08-25

- **Removed the obsolete Claude notifications installer.** The extension no longer
  contributes `Agents: Enable Notifications`, bundles the macOS-only `alerter`
  executable, or ships a private notifications MCP that mutates Claude's user-level
  MCP configuration. Fleet waiting/approval notifications and their settings remain
  unchanged; they use the extension's current notifier path.

- **No more "command not found" toasts from the dashboard (PHNX-3249).** Opening
  or restoring the dashboard webview could surface up to three `command 'agents.*'
  not found` toasts (the reported one was `agents.newClaude`). Three root causes,
  all fixed at the source:
  - **Registration ordered after the panel could fire.** `activate()` registered
    the webview panel serializer and opened the welcome-screen panel *before* the
    `agents.*` commands were registered, so a restored/opened panel raced its own
    commands. Both now run after every command is registered.
  - **Deprecated Gemini was still offered.** The extension deliberately never
    registers `agents.newGemini` (Antigravity is the replacement), yet the webview
    still listed Gemini in its spawn menus. Deprecated harnesses
    (`DEPRECATED_AGENT_KEYS`) are now filtered out of the menus, and the
    `spawnAgent`/`executeCommand` handlers refuse a deprecated/unregistered agent
    with a clear warning instead of firing an unregistered command.
  - **Two title commands were fired but never registered.**
    `agents.setDefaultAgentTitle` and `agents.setSecondaryAgentTitle` (fired by the
    quick-launch title dials) are now registered and persist the slot title to
    `globalState` plus the in-window module variable, so the title actually changes.
  - The webview command allowlist (`isAllowedWebviewCommand`) is now an exact set of
    the real registered command ids instead of a `startsWith('agents.new')` prefix,
    so an unregistered id can no longer slip through to `executeCommand`.

## [0.9.336] - 2026-08-25

- **Agent tabs stop hopping — the extension never steals focus to rename a tab (#3019).**
  With several agent tabs open (especially remote `--device` tabs), the active
  editor tab could cycle between sessions on its own, hands off the keyboard, and
  the machine's load climbed. Cause: renaming a VS Code terminal tab requires
  focusing it (VS Code exposes no rename-without-focus API,
  [microsoft/vscode#171175](https://github.com/microsoft/vscode/issues/171175)),
  and the title code ran on every focus change and renamed the tab you had just
  left — so each rename stole focus and triggered another rename, a self-sustaining
  loop that also re-spawned a per-tab `agents sessions <id> --device <host> --json`
  every few seconds. `renameTerminal` now renames **only the tab that is already
  focused**; a background tab stores its title and applies it the next time you
  focus it (`applyPendingTitle`), and an unchanged title is a no-op. The
  previously-focused tab is no longer renamed. Removing the focus loop also stops
  the per-tab subprocess storm it drove, since the status-bar identity fetch now
  runs only on a real tab switch, not on a self-generated flood of focus events.
  The daemon-side rework of tab naming is tracked separately.

- **A dropped `--device` agent tab no longer dead-ends at a cryptic crash line.**
  When the SSH link to a peer dropped and the CLI's bounded reconnect loop then
  gave up (exit 255), or the remote run ended unexpectedly (exit 254), the tab
  printed `Agent exited with status 255 — …`, which reads like a crash and gives
  no path back to the agent that is likely still running on the peer. Those two
  exit codes now render `Lost the connection to the remote agent — it may still
  be running on the peer. Reconnect from:  agents sessions --active`, and the
  shell stays open so the CLI's own recovery hint above it remains readable. A
  genuine launch failure (bad host, bad invocation, missing binary) keeps the
  plain status line — there is no session to rejoin. The wrapper deliberately
  does not auto-run `agents sessions resume`: a dead peer pane silently resumes a
  copy and loses the in-flight turn (RUSH-3139), so recovery stays a deliberate
  user action. Source: `src/core/agents.ts` (`wrapNativeAgentCommand`). RUSH-3125
  F6.

## [0.9.334] - 2026-08-23

- **A device reset no longer wipes every other device's Needs-You items.** The
  presentation store handled a `reset` envelope by calling `attention.clear()`,
  so one device re-sending its scope emptied the attention map for the whole
  fleet and cards vanished until each of the other devices happened to reset
  too. Attention (and agent rows) are now tracked by the scope the envelope
  arrived on, and a reset clears only that scope. Rows previously inferred
  their scope from the payload's `sourceDevice` field, which meant a row
  without one was never evicted; the recorded scope replaces that inference.
  Source: `src/core/sessionPresentationStore.ts`.

- **Resolution receipts survive the session leaving the list, and carry what
  was resolved.** `attention.remove` used to push the raw resolution object
  into the activity lane, so once the session's row aged out there was nothing
  left tying the receipt to a session or a question. The lane now records a
  typed `attention.receipt` — session id, question, source, fingerprint, state,
  and resolved-at — built from the attention item being removed. The card's
  receipt renders the attention source alongside the state. Source:
  `src/core/sessionPresentationStore.ts`,
  `ui/settings/components/mission-control/FeedItem.tsx`.

- **Receipts appear as they happen instead of on the next reload.** The floor
  push sent agent rows but never the activity lane, so a resolution only became
  visible when the webview was rebuilt. Every floor update now posts
  `feedActivity` and the Fleet pane applies it. Source:
  `src/vscode/settings.vscode.ts`,
  `ui/settings/components/mission-control/UnifiedAgentsPane.tsx`.

- **The watchdog history view no longer drops `undelivered` events.** The CLI
  watchdog now records a nudge it could not confirm delivery for as
  `undelivered` rather than booking it as a delivered nudge; the extension's log
  parser rejected the unknown kind and silently discarded those lines. Source:
  `src/core/watchdogLog.ts`.

## [0.9.333] - 2026-08-23

- **Fleet Needs You now projects `agents feed watch --json`.** The elected
  monitor carries CLI-owned agent and attention envelopes into one presentation
  store; local editor tabs join the same attention by session/terminal id. Both
  floor adapters use open attention and exact fingerprints/options instead of
  parsing transcripts, tool calls, response prose, failure state, or PR state.
  Cards show attention source and resolution receipts; the extension no longer
  runs its own `gh pr view` status poller.

- **The Fleet opens on the Sessions tab, not Agents.** The Floor 3-pane shell
  now defaults its center to `sessions` — the primary surface where an operator
  sees the work being landed — instead of the Agents roster, matching the
  "rank by progress, not liveness" doctrine. Source:
  `ui/settings/components/mission-control/UnifiedAgentsPane.tsx`.

## [0.9.332] - 2026-08-23

- **`scripts/release.sh` no longer loses the version when it re-enters under
  `agents secrets exec` (RUSH-2987).** The argument parser shifts every argument
  away, so the re-exec that picks up the marketplace PATs replayed an empty
  `"$@"`: the re-entered script found no version, fell through to `usage 1`, and
  every extension release died at the token step with a usage dump. The original
  argv is captured before parsing and replayed verbatim. Source:
  `scripts/release.sh`, covered by `scripts/release.test.sh`.

- **Closing an agent tab (Cmd+W) now shuts the agent down instead of orphaning
  an idle session (#5b).** `onDidCloseTerminal` fired for a real user close AND a
  window reload, and the handler only unregistered internal state — it never
  killed the underlying agent (which survives in a detached tmux/mux session), so
  Cmd+W left a still-running idle session behind. On a genuine user close the
  extension now runs `agents sessions stop <id>`, which tears down the agent and
  its mux. A window **reload/restore** does not — the two are distinguished by
  `terminal.exitStatus.reason` (`TerminalExitReason.User` tears down; `Shutdown`,
  `Extension`, `Process`, and the ambiguous `Unknown` do not), so crash-restore,
  which re-registers the closed session, is never killed. The CLI owns the
  teardown; the extension only wires the user-close event to it. Source:
  `src/vscode/terminalReadiness.ts` (`shouldTearDownAgentOnClose`,
  `maybeTearDownAgentOnClose`), `src/vscode/extension.ts`.

## [0.9.331] - 2026-08-23

- **Fleet session rows are a consistent 3-line recap.** Every Sessions-surface
  row now shows title + provenance (`agent recap` / `last line` / `renamed`),
  a processed **You ›** prompt (image → `screenshot` chip with the path dropped,
  pasted command → `$ cmd`, skill boilerplate → `/continue`, text as-is), and a
  dimmed **Claude ›** last line with `⌄ more` expanding the full last message
  inline. Role tags are a fixed column. Chips carry repo, PR + CI dot, branch,
  and host. Each row has **↻ Resume** in addition to the group's **Resume all N**,
  posting the same resume action. Source: `ui/settings/components/mission-control/{SessionsPane.tsx,recapModel.ts}`.
  Spec: `.agents/artifacts/2026-08-23/mockup-session-row.html`.

- **Fleet resume and crash recovery reopen agent sessions as full editor tabs.**
  Fleet Focus, background Attach, remote tmux focus, command-palette Resume,
  and unclean-shutdown recovery now share one registered editor-terminal path.
  Restored tabs keep `AGENT_TERMINAL_ID` and session identity, while mappings
  absent from the CLI's reaped session list are folded away. Crash restore
  dedupes the eager prewarm mappings against the tabs the persisted-terminals
  pass already reopened, so no session is opened or resumed twice. Source:
  `src/vscode/{extension,settings,prewarm}.vscode.ts`.

- **`Agents: New <Harness>` opens an agent again instead of asking which account
  (RUSH-3057).** 0.9.329 put the account picker on the bare command, so the
  keybinding everyone presses dozens of times a day emitted
  `agents run claude@ --interactive --device auto --mode auto` and stopped on a
  seven-row prompt before anything launched. The default is balanced rotation
  again — `agents run <harness> --interactive --device auto --strategy balanced
  --mode auto`, which already skips signed-out and rate-limited accounts — and
  explicit choice moves to `(Pick Host)`, which asks for the device and then
  shows that device's versions/accounts. `(Auto)` is unchanged. Source:
  `src/core/launchTarget.ts`.

## [0.9.330] - 2026-08-21

- **Remote editor tabs replace provisional topics with the canonical session
  name (RUSH-3011).** A tab no longer locks onto an early `/continue …` title:
  the existing fleet session stream reconciles later harness-generated names
  into matching tabs, while user-set labels remain authoritative. Raw slash
  commands are no longer accepted as task-title topics. Explicit remote launch,
  resume/fork, and host-inventory commands now emit the CLI's canonical
  `--device` flag instead of the retired `--host` spelling. Source:
  `src/core/sessionTabLabelSync.ts`, `src/core/{agents,hostInventory,resumeInBest}.ts`,
  `src/vscode/extension.ts`.

## [0.9.329] - 2026-08-20

- **New Agent separates placement from account choice (RUSH-2961).**
  `Agents: New <Harness>` lets agents-cli resolve the configured device target,
  then opens the version/account picker populated by that device. `(Pick Host)`
  asks for the device and then the account; `(Auto)` keeps choosing both.
  Source: `src/core/launchTarget.ts`, `src/core/agents.ts`,
  `src/vscode/extension.ts`.

## [0.9.328] - 2026-08-20

- **A "needs you" reply button on the Fleet feed no longer fails silently.**
  Clicking an option on a row whose agent has no reachable reply channel — a
  headless run with no terminal tab, or a session on a raw non-tmux TTY on another
  box — called `replyToAgent`, which set an inline error and returned. But
  `FeedItem` did not accept an `error` prop at all, so it rendered
  `StructuredReply` without one: the error existed and only the detail pane could
  show it. On the feed the click produced no visible change whatsoever, which
  reads as a dead button. `FeedItem` now takes `error` and forwards it, and all
  seven feed call sites pass it, so the row states why the reply could not be
  delivered ("Runs on <host> — open it there to reply"). Source:
  `ui/settings/components/mission-control/{FeedItem,UnifiedAgentsPane}.tsx`.

- **Agent prose renders as markdown on the Fleet feed, and a card stops restating
  its own title.** `AgentDecision.tsx` imported no markdown renderer at all, so an
  agent's response rendered raw — literal `**bold**` and backticks in an unbroken
  wall of text; `StructuredReply.tsx` rendered its question the same way. Both now
  go through the same `renderMarkdown` (marked + DOMPurify) every other surface
  uses. Separately, a card's title IS the first line of its prompt, and the TASK
  block below restated it: a single-line prompt rendered the identical string
  twice and cost the card ~120px, so the first card ran ~500px and roughly one and
  a half agents filled the pane. The block now renders only when the prompt has
  more than that first line — compared by line count, not by text, because
  `firstLine()` strips markdown and a text comparison leaves the duplicate in
  place for exactly the cards that read worst. Source:
  `ui/settings/components/mission-control/{FeedItem,AgentDecision,StructuredReply}.tsx`.

- **The session detail panel stops stalling once a workspace has ~20 agents open.**
  Resolving a Claude transcript meant stat-ing one filename under every project dir
  of every Claude version root, with no cache, and the floor rebuild did that once
  per agent terminal on every refresh. Measured on a real home (10 roots, 343
  project dirs): 20 agents whose transcripts sit in the last root cost **5,911
  `statx` + 1,192 `getdents64`, 726ms**; 20 agents with no transcript yet cost
  exactly 343 x 20 = **6,860 `statx`, 740ms**. Nothing debounces the rebuild, so
  those walks stacked and the panel — which has no fetch, spinner or timeout of its
  own — simply rendered empty until they drained. `getSessionPathBySessionId` now
  builds one shared filename index and memoises each resolved path. Measured with
  the real concurrent caller pattern over four refreshes, 20 resolvable agents drop
  from **15,196 to 1,478 `getdents64`** calls; 20 agents with no transcript drop
  from **58,516 to 3,644 `getdents64`**, and the miss refresh falls from **501ms to
  109ms**. A candidate from either cache is still confirmed with a single `stat`,
  so a transcript that was deleted or moved re-resolves instead of serving a dead
  path, and a session that starts writing after the index was built is picked up on
  the next lookup past a 500ms window. Source:
  `src/vscode/sessions.vscode.ts`.

- **The Fleet payload no longer waits on the cloud API, and rebuilds stop
  stacking.** `pushFloorUpdate` awaited `getFloorTerminalDetailsForWebview` and
  `swarm.fetchTasks` together before posting either, and `fetchTasks` ends in an
  HTTP request to the Prix API (`fetchCloudRuns`). The detail panel renders
  entirely from the `terminals` message, so a slow cloud API held back the one
  message it needs. The two now post independently. The rebuild is also wrapped
  in `cachedInFlight` with a zero TTL, so the rebuilds triggered by every
  session-stream fact coalesce instead of stacking — a zero TTL coalesces
  concurrent callers without ever re-serving a stale snapshot. Source:
  `src/vscode/settings.vscode.ts`, `src/core/cachedInFlight.ts`.

- **The Fleet feed stops re-deriving every agent once a second.** The list memo
  folded in a `useNow(1000)` ticker, so every second the whole feed was re-adapted
  — `derivePhase`, `splitActivity` and a per-agent question regex for each agent —
  cascading through the memos downstream. A comment above it claimed the ticker was
  "deliberately NOT a dependency of the agent adapters" while the dependency array
  two lines below always said otherwise. It now ticks at 5s, the interval
  `useNow`'s own docblock prescribes for a value folded into a list memo, and the
  comment states what the code does. The visible live age is unchanged: `FeedItem`
  keeps its own 1s leaf heartbeat and overrides `since` for running and stalled
  agents. Source: `ui/settings/components/mission-control/UnifiedAgentsPane.tsx`.

- **Every compact Fleet row now says what its agent is DOING, not just what it is
  called.** A compact row's title is the agent's name, and the one-line preview
  under it was gated on the full-card layout — so a compact row only ever showed
  prose if that agent happened to have produced a response. Every other row read
  `heartbeat-lastactivity  agents-cli  running` and nothing else. The preview now
  renders on compact rows too, falling back down `sessionTaskLine`'s existing chain
  (prompt -> summary -> response -> worktree slug) so a row is never contextless.
  It stays exactly one line: when the agent has produced a response, that response
  is the line rather than a second one being added beneath it. Full cards are
  unchanged. Source: `ui/settings/components/mission-control/FeedItem.tsx`.
- **The Fleet panel stops burying idle-but-unfinished work below running work
  (RUSH-2838).** The root `AGENTS.md` "Purpose" section makes idle-but-unfinished
  the highest-risk state — the one most likely to be silently abandoned — and says
  no status surface may rank it below running. Three sites did exactly that, and
  each had a passing test pinning the wrong order as correct. `PHASE_RANK` ranked
  `idle` dead last, below `done`, so `Sort: Needs you` put an abandoned session at
  the bottom of the list. `partitionFloorAgents` pushed idle sessions into the same
  `active` bucket as running ones, so the feed rendered them interleaved with agents
  that need nothing. And the Sessions surface's `Sort: Status` used a second,
  hand-maintained rank table that had drifted into the opposite order from the
  `Group: state` bands rendered fifty lines below it. Now: the feed grows an **IDLE**
  section above **RUNNING**; `Sort: Needs you` orders
  `waiting < failed < stalled < idle < running < done`; and `Sort: Status` defers to
  that one shared `PHASE_RANK` instead of a copy, so the sort and the band grouping
  can no longer disagree. No new field was needed to tell a finished idle session
  from an abandoned one — `derivePhase` already maps a finished agent to `done` and
  only an unfinished one to `idle`. Source:
  `ui/settings/components/mission-control/floorModel.ts`,
  `sessionsModel.ts`, `UnifiedAgentsPane.tsx`.

## [0.9.327] - 2026-08-17

- **The markdown Reader renders again instead of a blank pane.** The reader
  webview (`agents.markdownEditor`) loaded the Vite editor bundle with a
  classic `<script>` tag, but the bundle is an ES module carrying top-level
  const bindings — prosemirror-view's `const chrome` browser sniff — which in
  a classic script collide with the webview's global `chrome` binding and
  throw `SyntaxError: Identifier 'chrome' has already been declared` before
  React mounts. Every `.md` opened through Reader showed an empty page. The
  script tag now carries `type="module"` (matching the Fleet dashboard
  webview, which already did), the HTML shell moved to a pure
  `buildEditorWebviewHtml` in `src/core/editorHtml.ts`, and a regression test
  pins the module attribute. Source: `src/vscode/customEditor.ts`,
  `src/core/editorHtml.ts`.

- **Offloaded tabs get auto-labels again (`--device auto` / Pick Host).** Default
  `New Claude` emits `--device auto` and never records which box the CLI picked,
  so the label poller scanned this laptop's `~/.claude` for a transcript that
  lives on the worker. The fallback `agents sessions <id> --host` call has also
  been dead since RUSH-2494 removed `--host` (commander rejects the lookup). The
  watch stream already has `machine` + `topic`: we now stamp the host from that
  row, title the tab from its topic, and talk to the CLI with `--device`.
  Focusing a tab whose label arrived while it was unfocused also applies the
  title instead of leaving the bare `CC` chip.

## [0.9.326] - 2026-08-17

- **Device auto-launch reads the two-layer device-config store (PR #2622).**
  `deviceAutoLaunch.ts` now resolves per-device operator config from the tracked
  `devices/<name>/agents.yaml` `config:` blocks plus the central
  `fleet.defaults.config` fleet-wide defaults layer (written by
  `agents devices config --fleet …`), with a per-device entry winning over the
  defaults — replacing the retired single `fleet.devices.<name>.config` map. A
  corrupt config file still degrades to the documented defaults (every device
  enabled, none preferred, uncapped) with a note on the extension log.

## [0.9.325] - 2026-08-15

- **A release no longer claims "All running windows are live" without checking any window
  (RUSH-2724).** `activate.sh` picked the newest editor logs dir, but every
  `code`/`codium --install-extension` and `--list-extensions` call mints its own logs dir
  containing no windows — and a release run makes several of those *after* installing. The
  newest dir was therefore a decoy: the `window*/exthost/exthost.log` glob matched nothing,
  every window loop iterated zero times, and the script concluded all windows were live
  having inspected none, while the open Fleet panel still ran the previous bundle. It now
  picks the newest logs dir that actually holds windows, and reports UNVERIFIED rather than
  live when it inspects zero. Source: `apps/ext/scripts/activate.sh`.

## [0.9.324] - 2026-08-15

- **The Fleet panel no longer reports 0 sessions in a second editor window (RUSH-2733).**
  One window per machine wins the monitor lease and owns the single `agents sessions watch
  --json` child; that stream emits a `reset` once at startup and only deltas afterwards, so
  every other window depends on the host replaying a synthetic `reset` when it reports in.
  The host registered its request handler as `(payload) => handleRequest(payload)`, dropping
  the `socket` the broadcast server passes — and the replay is guarded by `if (socket)`, so
  it silently never ran. Follower windows were ACKed, received only deltas for rows they
  never had, and rendered "0 agents running" while agents were running. Source:
  `apps/ext/src/monitor/host.ts`.

## [0.9.323] - 2026-08-15

- **The Foreman orb no longer covers the Fleet session detail.** The orb, its speaker
  chip and its composer are a `position: fixed` bottom-right overlay, so the newest
  Activity line in the session detail column rendered underneath them and could not be
  scrolled clear (measured: 48-71px of the live `Bash:` line covered at a 430px column).
  The detail column now reserves the overlay's footprint. The composer's placeholder is
  also shortened to `Ask Foreman… (Enter to send)` — the old hint wrapped to a second
  line that the one-row input clipped (measured 17px). Source:
  `apps/ext/ui/settings/components/mission-control/floor.css`, `index.css`,
  `components/foreman/ForemanOrb.tsx`.

- **Fleet sessions list ranks by progress — idle work no longer hides below running.**
  The state-grouped Sessions list now surfaces a **Needs attention** band (live sessions
  that have stopped progressing — waiting on input, stalled, idle, or failed) *above* the
  **Running** band, ordered most-stuck-first so the highest-abandonment-risk session sits
  at the top. Detached/crashed work still leads in **Needs reconnecting**; finished
  sessions fold into **Recently finished**. Presentation-only grouping of the CLI's
  existing session states (no new lifecycle logic in the extension). Source:
  `apps/ext/ui/settings/components/mission-control/floorModel.ts`, `sessionsModel.ts`.

## [0.9.321] - 2026-08-14

- **`Agents: Attach` finds your backgrounded agents again (RUSH-2670).** A
  detached session's stream row names its terminal app in `host` — for a
  backgrounded agent that is the bare tmux server, so the presentation store
  (which fell back to `host` when the row had no `machine`) presented it as
  living on a machine called "tmux". The Attach command's this-machine filter
  then never matched, and `Agents: Attach` always reported "No backgrounded
  agents to bring forward" even seconds after a successful Detach. The store
  now takes device identity from `machine` (offloaded rows) or `sourceDevice`
  (everything else) and never from the terminal-app `host`. Source:
  `apps/ext/src/core/sessionPresentationStore.ts`.

## [0.9.320] - 2026-08-14

- **Crash-restart no longer reopens every tab in a thundering herd (RUSH-2477).**
  `restoreAgentTerminals` reopened each persisted tab and fired its resume with no
  cap or stagger, so N crashed tabs became N near-simultaneous resume processes
  within seconds of boot — the trigger that overwhelmed the resume path (DB-lock
  crashes, boot-time fleet fan-out). Restore is now bounded and staggered through a
  new pure `runStaggered` helper (`src/core/restoreThrottle.ts`): at most
  `RESTORE_MAX_CONCURRENCY` (2) tabs restore at once, and each start after the first
  is spaced by `RESTORE_STAGGER_MS` (300ms). A tab that fails to restore no longer
  strands the rest of the batch. Source: `apps/ext/src/core/restoreThrottle.ts`,
  `apps/ext/src/vscode/extension.ts`.

- **A failed agent launch no longer closes the terminal before you can read
  why (RUSH-2593).** Native-mode tabs prefixed the launch command with `exec`
  (RUSH-2026) so the shell process was replaced by the agent runner — closing
  the tab automatically once the runner exited. That was right for a clean
  exit, but a *launch failure* (an unreachable `--host`, an `agents run`
  rejection) killed the exec'd process just as fast, and the tab closed before
  the error text on screen could be read. `wrapNativeAgentCommand` now runs the
  launch command normally and checks its exit status: 0 still closes the tab
  (unchanged clean-exit behavior); nonzero prints
  `Agent exited with status <n> — terminal kept open so you can read the error
  above.` and leaves the interactive shell running instead of exiting. Source:
  `apps/ext/src/core/agents.ts` (`wrapNativeAgentCommand`).

- **`Agents: New <Harness>` runs where you say — and defaults to the fleet's worker
  boxes.** The per-harness New commands were hardcoded to this machine. New setting
  `agents.launch.defaultTarget`: `auto` (the default — the CLI picks a device), `local`
  (previous behavior), or `ask` (prompt for the host each time). Device choice stays with
  the CLI, so `auto` emits `--device auto` and lands on whatever the fleet's
  automatic-placement pool allows: mark boxes with `agents devices role <name> worker` and
  new agents rotate over those only. The `(Pick Host)` and `(Auto)` command variants are
  unchanged.

## [0.9.319] - 2026-08-10

- **Marketplace icon is now the agents-cli brand mark.** The listing used a
  pink/orange gradient "A" on white, which matched nothing on
  [agents-cli.sh](https://agents-cli.sh). It is now the site's own mark — the
  lime `#a3e635` tile with the near-black lowercase `a`, rendered from the same
  `favicon.svg` the website ships — as `assets/logo.png`. `assets/agents.png` is
  unchanged and still backs the shell/custom-agent tab chips, so no in-editor
  icon moved.

- **`New <Agent>` tabs get their identity back — logo, chip, session id, labels,
  and the commands that depend on them.** `launchAgent` had been rewritten to a
  bare `createTerminal`, which dropped the whole post-create sequence: every
  New-Agent tab showed the generic terminal glyph labelled `Agents claude`, the
  status bar read `Agents: Terminal`, auto-labels never armed, and the tab was
  never registered — so Copy Session ID, Copy Session Trace, Resume, Resume in
  Best Profile, Handoff, Continue in New Session and Fork all answered *"Active
  terminal is not an agent terminal"*, and a window reload lost the tab entirely
  because nothing scheduled its persistence. The per-agent Default Model
  (`--model`) and a workspace's bound project (`--project`) were silently
  dropped from the launch command too. Registration now lives in one
  `registerAgentTerminal` that both creation paths call, and the command is
  built by the existing `buildAgentLaunchCommand` rather than a second
  hand-rolled string. `Agents: New Agent` (the automatic launch, which has no
  harness until the CLI picks one) registers against the `shell` def and lets
  adoption re-key it, so it is a tracked tab from the first frame.

- **`New <Agent> (Auto)` now actually offloads.** Behavior change, surfaced by
  the above: `autoHost` has never been read — it is declared and passed by every
  `…Auto` command but nothing consumed it — and because those commands set an
  agent key, the old local/device test was false, so `(Auto)` emitted no device
  flag and quietly ran on this machine. It now emits `--device auto` and lets
  the CLI pick, which is what the command name promises. Device selection stays
  in the CLI rather than being scored in the extension. `New <Agent> (Pick Host)`
  answered with **This Mac** stays local, as it always should have.

- **Tab icons + status bar for Grok/Kimi/Droid/Antigravity and resumed sessions.**
  Shell-adoption only recognised the original five harnesses (`claude`/`codex`/
  `gemini`/`cursor`/`opencode`), so a New Grok tab (or any focus/resume that
  landed via the `/spawn` URI) stayed a generic terminal: wrong icon and status
  bar stuck on `Agents: Terminal`. The detector now covers every built-in runner
  (including `agy` for Antigravity). The `/spawn` payload also carries
  `agent`/`sessionId`/`title` so remote `ssh … tmux attach` resumes set the chip
  without process-tree sniffing (#2478). Process-title forms like `Agents grok`
  are parsed so a reloaded window rebinds the tab.

- **AGI EXT now delegates session recovery to agents-cli.** Opening the Resume
  picker performs one bounded `agents sessions --all --json --no-interactive
  --limit 60` read, and selected sessions execute `agents sessions resume <id>
  --vscodium`. The extension no longer joins a second active-session query or
  maintains a stale resume-candidate cache.

- **Fleet controls now use canonical CLI nouns.** Fork calls `agents sessions
  fork`, watchdog controls use `watchdog on|off` and `watchdog history --json`,
  and device reachability/load/session counts use `devices list/status --json`.
  The extension no longer SSH-probes CPU/memory, counts remote sessions itself,
  reads the watchdog JSONL/playbook, or maintains those policy implementations.

- **Task and panel acquisition are CLI-backed.** Unified tasks come from one
  `agents tickets list --json` response, session browsing uses the same bounded
  on-demand history command as Resume, and dashboard refreshes are driven by the
  elected session stream. Direct Linear/GitHub aggregation and session/team file
  watchers were removed.

## [0.9.315] - 2026-08-10

- **Launch Warp with the right command.** The Warp agent's `cliCommand` was still the
  legacy `oz`; it now matches the CLI's canonical `warp` (with `oz` kept as an alias),
  so launching Warp from the extension resolves correctly.

- **Launch-health sweep no longer pins the machine.** The 60s fleet health sweep used to
  spawn one `agents view <agent> --host <box>` subprocess for **every (agent × host) pair**
  — on a ~12-device fleet that is ~120 concurrent node + SSH probes per tick — with no
  concurrency cap and no guard against a fire-and-forget sweep stacking on a still-draining
  one, which drove CPU to a runaway load (100–447) and starved the UI. The sweep now makes
  **one batched `agents view --host <box> --json` call per host** (deriving every agent's
  usable-version flag from that single payload, the remote analog of the existing local
  batching), **bounds the per-device fan-out** to a small concurrency pool, and
  **singleflights** so overlapping ticks can't pile a second full sweep on top. A
  ~120-process burst becomes ~12 pooled, deduped calls. Fixes phnx-labs/agents-cli#2469.

- **Renamed to AGI EXT; the dashboard is now Fleet.** The editor tab and the navbar
  wordmark read **AGI EXT**, and the agent-status view formerly called "Factory Floor"
  is **Fleet** (the tab label, the command-palette entry "Go to Fleet", and the page
  title). A dashboard tab restored from a pre-rename build is reclaimed rather than left
  open beside the new one. Marketplace identity is unchanged (publisher `swarmify`, name
  `swarm-ext`), so existing installs and the `swarm-ext://` URI keep working. The
  extension's source also moved from `apps/factory` to `apps/ext` in the monorepo.
  Unrelated surfaces that share the word keep their names: the Factory.ai/`droid`
  integration, the `factory` cloud provider, and the beta-gated `agents factory`
  Software Factory command.

- **New Sessions tab — see and recover every session you own.** A dense, virtualized
  Sessions surface is now the first subtab on the Floor (before Agents). It lists every
  session across projects — local and remote, active and **orphaned** — and its whole
  reason for being is the reboot case: when your machine sleeps or drops off the network,
  the sessions that got detached (orphaned) or crashed float to a **Needs reconnecting**
  band with one-click **Resume** (and a Resume-all), each routed to the session's owning
  machine. **Star** any session (☆) to pin it to the top. Filter by All / Active /
  Orphaned / Starred, project, host, or free-text search; **group** by State / Project /
  Host / Flat and **sort** by Last active / Started / Status / Name / Tokens. It reads the
  roster Factory already polls and does all filtering/sorting/grouping client-side, and
  the list is virtualized, so hundreds of sessions stay instant. Under the hood the CLI's
  real lifecycle status (`orphaned`/`crashed`/`abandoned`) is now preserved end-to-end
  (`FloorAgent.liveStatus`/`pidAlive`) instead of being collapsed to `idle`.

- **Factory no longer maps a new Codex tab to an older same-folder session (RUSH-2430).** Newly-created tabs wait for their own rollout across managed Codex version homes, restored tabs retain recovery, and local or picked-host tabs replace a stored UUID when that device's live `AGENT_TERMINAL_ID` map proves it stale. Picked-host identity hydration now runs even when automatic tab labels are disabled.

- **Picked-host Codex tabs auto-label after remote ID hydration (RUSH-2411).** A
  `New Codex (Pick Host)` tab launches idless — only Claude's session id is minted
  up front — so its canonical UUID arrived later through the shared
  `agents sessions --active --host <device>` join, but the auto-label lifecycle was
  never started and the tab kept the bare `CX` chip. The moment a tab gains its
  canonical id (from the remote join or the local SessionStart watcher) it now arms
  the same auto-label lifecycle, so a remote Codex goes bare `CX` -> canonical UUID
  -> topic-derived title without a refocus. The id is resolved through the existing
  coalesced per-host active map (no per-tab SSH poll), and every hydrated sibling
  tab on that host enters labeling from the one fetch. Local Codex and Claude tabs
  are unchanged.

## [0.9.314] - 2026-08-07

- **`Agents: Fork (Recap)` now recaps the active tab without asking for a session.**
  The command starts a fresh sibling on the active session's host with the same
  harness and balanced account selection, queues `/recap <full-id>`, and records
  fork lineage. `Agents: Fork (Pick Session)` remains the explicit session browser.

## [0.9.313] - 2026-08-05

- **Resume delegates session lifecycle to agents-cli.** The picker keeps its
  cross-device session list but starts with no rows selected. A chosen row sends
  only `agents sessions resume <canonical-id>`; the CLI decides whether to attach
  a live pane or resume an inactive session on its owner. Closed/crashed retained
  panes are shown as inactive, and Factory waits for readiness before reporting a
  reopened terminal as successful.

## [0.9.312] - 2026-08-05

- **`New X (Auto)` offloads to the fleet on a cold cache (was: silently local).**
  `New Claude (Auto)` — and every `New <Agent> (Auto)` — resolved its launch host only
  from the warm health-cache snapshot. On a cold or >5-min-stale miss, `launchAgent` bailed
  straight to a local launch: the live favorites-aware `resolveBalancedHost` sweep was
  guarded out by `!opts.autoHost`, and `local: true` also suppressed the CLI `--device
  auto`, so the enable/prefer ranking never ran. Fix: on a cache miss, fall through to the
  same live `resolveBalancedHost` sweep the default New-agent path uses (honors
  enable/prefer, drops hosts with no usable version); it runs local only when no fleet
  device is genuinely eligible. Source: `src/vscode/extension.ts` (`launchAgent`),
  `src/core/launchHistory.test.ts` (regression), `AGENTS.md` launch contract.

- **Status bar session id: CLI join by `AGENT_TERMINAL_ID`, no per-tab poll thrash (RUSH-2192).**
  Grok / Codex / other non-Claude tabs often showed a bare `Agents: Grok` (no id) or a
  Codex `rollout-<timestamp>-<uuid>` stem instead of the real UUID. Root causes: only
  Claude mints an id at launch; the file watcher never tracks Grok; offloaded
  `--device`/`--host` tabs skipped live hydrate entirely; and when a Codex file *was*
  adopted, the full basename was used as the id.
  Fix: resolve the id from `agents sessions --active --json` (local: `--local`; offload:
  `--host <device>` — never `--where`) joined on this tab's `AGENT_TERMINAL_ID`, with
  **one subprocess per host** shared across all tabs (in-flight coalesce + TTL cache +
  hard timeout). Same-machine `--device <this-host>` still uses the local SessionStart
  state path. Status bar / clipboard always show the canonical UUID. Codex file-stem
  adoption also extracts the UUID only. Source: `src/core/canonicalSessionId.ts`,
  `src/core/sessionIdJoin.ts`, `src/core/sessionIdHydrate.ts`, `src/vscode/extension.ts`,
  `src/monitor/sessionParse.ts`, `src/core/remoteSessions.ts`.

## [0.9.311] - 2026-08-05

- **Extension no longer orchestrates tmux.** The Factory VS Code extension previously
  wrapped agent terminals in a local tmux session so it could reattach after window
  crashes or SSH drops. That layer is removed: every agent now opens in a plain
  native VS Code terminal running `agents run <agent> --interactive` directly. This
  fixes the long tmux init chain that could overflow the tty input queue and leave
  the agent unstarted. Reconnect/reattach responsibility moves entirely to the
  agents CLI. Deletes `src/vscode/tmux.ts`, `src/vscode/reconnect.ts`, tmux
  coordinate tracking in `src/vscode/terminals.vscode.ts`, and the tmux fields in
  `src/core/sessions.persist.ts`. Tests in `src/core/agents.test.ts` and
  `src/core/prewarm.test.ts` assert a new spawn sends only the `agents run`
  command and that a Claude resume with the original session id sends no tmux
  wrapper or extra input. Source: `src/vscode/extension.ts`, `src/core/spawn.ts`,
  `src/vscode/terminals.vscode.ts`, `src/core/sessions.persist.ts`.

- **Floor data pipeline: last-good snapshot, no recurring fleet fan-out.** The
  extension host persists the last successful Floor host/sessions, device-registry,
  and agent-inventory snapshots in `globalState` and returns them immediately. Activation
  (panel wire) seeds at most one `agents devices list --json` and one
  `agents sessions --active --local --json`. Remote fleet refresh is user-triggered
  only (`fetchHostSessions` with `force: true` → one bare `agents sessions --active
  --json`); failures keep last-good rows and record per-host freshness. Dispatch
  opens from cached inventory + last-good sessions and no longer probes per-device
  CPU/memory; sidebar/Dispatch device messages reuse the activation registry
  cache instead of rerunning `devices list`. SnapshotDetector's 4s tick no
  longer runs `agents view --json` (inventory is a persisted 60s SWR cache
  shared only by panel/dispatch). Protocol adds
  optional `force` / `hostFreshness` / `fromCache` fields on floor host/local
  session messages. Source: `apps/factory/src/core/floorSnapshot.ts`,
  `apps/factory/src/vscode/remoteSessions.vscode.ts`,
  `apps/factory/src/vscode/settings.vscode.ts`,
  `apps/factory/src/monitor/snapshotDetector.ts`.

- **Resume / restore always routes through `agents run --resume`.** Removed the
  per-harness raw binary fallback (`claude -r`, `codex resume`, `cursor-agent
  --resume=`, etc.) from `buildVersionedResumeCommand`. Every resumed session now
  emits `agents run <agent> --interactive --resume <id>`; offloaded sessions get
  `--host '<device>'`. `agents run --resume` resolves the originating version, so
  Factory no longer pins an explicit `@version` on resume. Source:
  `apps/factory/src/core/prewarm.ts`, `apps/factory/src/core/prewarm.test.ts`.

- **Remote session host survives a VS Code: window restart.** `scanExisting`
  rehydrates `EditorTerminal.host` from the persisted session when VS Code:
  restores a terminal before the extension activates. Without this, the restore
  path built a local raw resume for a session whose transcript lives on another
  device. Source: `apps/factory/src/vscode/terminals.vscode.ts`.

- **Resume payload is never typed when the agent fails to start.** The
  `launchResumeTerminal` "send anyway" rejection handler that typed `Continue.`
  into a dead shell prompt now surfaces a `showErrorMessage` and leaves the
  terminal alone. Source: `apps/factory/src/vscode/extension.ts`.

- **Resume picker: selection no longer clears, and rows say what differs.** The
  batch picker announced "N detached sessions pre-selected" while showing `0 Selected`
  and empty checkboxes. Two causes: the refresh swap filtered defaults by "was rendered
  before", which on the first background revalidation matched every default and dropped
  the whole selection; and `picked` on an item does not populate `quickPick.selectedItems`,
  which is what accept and the counter read. Pre-ticking now tracks the ids the user
  explicitly unticked, and `selectedItems` is assigned explicitly. Row labels also drop
  boilerplate that recurs across the visible rows (`Resume previous work: …`, `## Apps`)
  and fall through to project → cwd leaf when nothing distinctive is left, so a row reads
  as its device, id, and the part that actually differs instead of `(no topic)`. Measured
  on a real 222-session listing: 29 rows de-boilerplated, 117 that showed `(no topic)`
  now name their project. Selection bookkeeping lives in `nextPreselection`, which
  only treats a previously-ticked DEFAULT as user-unticked — marking every rendered
  row instead silently skipped a session that went idle -> detached mid-refresh. A
  topic that is entirely a shared phrase keeps its text rather than blanking, since a
  longer topic can mint a prefix equal to a shorter one's whole text, and only
  whitespace is trimmed after a prefix so content like `-1 open issue` survives.

- **Reader association fix + HTML artifacts + command titles.** Factory wrote
  `workbench.editorAssociations` as a legacy array (`[{ viewType, filenamePattern }]`).
  VS Code only accepts the object map (`{ "*.md": "agents.markdownEditor" }`), so the
  toggle saved but files kept opening as raw text. Now writes the object shape,
  migrates the old array on read, and pins patterns to `default` when disabled.
  Commands are renamed to `Agents: Reader (Enable)` / `Agents: Reader (Disable)`
  (same style as Watchdog). Reader also owns `*.html` / `*.htm` via a sandboxed
  HTML preview (`agents.htmlReader`) so artifacts-cli pages render instead of
  showing source. Floor/plan open paths no longer shell HTML out to the system
  browser — `openPlanPreview` and file clicks use `vscode.openWith` for the
  Reader, so `.agents/artifacts/**/*.html` (and plans/reports) open in-editor.
  Source: `src/core/editorAssociations.ts`, `src/vscode/workbench.vscode.ts`,
  `src/vscode/htmlReader.ts`, `src/vscode/settings.vscode.ts`, `package.json`.
- **Status bar no longer shows a stale/stranger identity for a tab (fixes a Kimi
  tab displaying a Claude `2.1.218` and a wrong `session_…` id).** Two independent
  defects. (1) The live-session-id lookup resolves a tab's session by reading the
  SessionStart hook's pid-keyed `<pid>.json` files across the tab's process tree;
  those files are never pruned, so the OS eventually recycles a dead agent's pid
  onto a live process under a different tab and the stale file binds. The
  terminal-age guard couldn't separate a ~30h-old stale file from a same-age
  long-running tab in the same repo — `liveSessionIdForShell` now also rejects any
  candidate pid whose CURRENT process (from `ps` ELAPSED) started after the record
  was written. (2) The status bar rendered whatever version/account were cached on
  the entry even when they were resolved for a *different* session left over in the
  same terminal; it now shows only the identity resolved for the session id it
  displays (`displayIdentity`, gated on a new `identityAppliedSessionId` distinct
  from the both-fields retry gate so a version-only harness still shows its
  version), and clears a field
  the current session doesn't carry (Grok/Cursor/Droid have a version but no
  account; Kimi has neither). Source: `src/core/liveSession.ts`,
  `src/core/statusIdentity.ts`, `src/vscode/extension.ts`,
  `src/vscode/terminals.vscode.ts`.
- **Removed the `agents.terminalMode` setting.**
  The extension no longer exposes an `auto` / `tmux` / `native` "terminal mode".
  The setting and the `src/core/terminalMode.ts` module are deleted, along with
  the mode reads at the launch / URI-spawn / split sites. Source:
  `src/vscode/extension.ts`, `package.json`.
- **Fleet health probes no longer stack duplicate `agents` subprocesses (fixes
  CPU thrash on a loaded box).** `countRunningAgents` — the per-host running-agent
  count behind the Dispatch panel's device health and the launch-health refresh —
  spawned a fresh `agents sessions --active --json --host <box>` subprocess per
  fleet device on every call, with no cache and no in-flight dedup (unlike its
  sibling `fetchDeviceStats`). Several uncoordinated callers each fanned out over
  the whole fleet, and on a loaded box where an `agents` cold-start alone exceeds
  8s the batches piled up into dozens of concurrent duplicate processes. Both
  probes now share one `cachedInFlight` guard: concurrent calls for a host
  coalesce into a single in-flight run, and repeats within 6s serve the cache.
  Source: `src/core/cachedInFlight.ts`, `src/vscode/deviceHealth.vscode.ts`.

- **Menu bar warns when a device is under high load.** A new `NEEDS YOU` row
  surfaces overloaded machines — local (`getloadavg()`, a native libc call, zero
  subprocess) and remote fleet peers (read from the daemon-warmed
  `.fleet-stats.json` cache with a 10-min freshness guard). The row reads
  `⚠ <device> — high load N%` (`✕` red when critical: load ≥150% or mem ≥90%);
  it counts into the header `⚠ N needs you` badge and tips the menu-bar icon.
  Action-required rows are bolded so items that need attention stand out. Never
  touches `agents doctor` (measured ~136s cold-start) — the load signal is
  `getloadavg` + one cache read on the badge tick. Source:
  `apps/menubar/src/loadedDevices.ts`, `apps/menubar/src/index.ts`.

## [0.9.310] - 2026-08-04

- **Every New-agent launch is balanced — `agents run <agent> --interactive
  --strategy balanced --mode auto`, with no per-harness exception (#1908).** Local
  **Grok, Kimi, and Droid** used to launch as raw binaries (`grok` / `kimi` /
  `droid`) with no account rotation and no `--mode`, because three disagreeing
  allowlists (`STRATEGY_LAUNCH_AGENTS`, `LAUNCHABLE`, `usesManagedAgentLaunch`)
  gated whether an agent got `--strategy balanced` and whether it even routed
  through `agents run`. Those lists are collapsed into one predicate,
  `isAgentRunner(key)` = `key !== 'shell'`. Local New-agent launches also pass
  `local: true` into the launch builder so they do not accidentally emit
  `--device auto` and leave this Mac. Source: `src/core/agents.ts`,
  `src/vscode/extension.ts`.

- **grok / kimi / droid / antigravity tabs now restore, reopen, and reload like the prewarm agents (#1747).**
  Resume past the picker was still gated on `supportsPrewarming` (claude/codex/gemini/cursor/opencode),
  so a grok/kimi/droid/antigravity tab did not come back after a window reload, a reopen-last, or a
  reload-active-terminal — even though its transcript exists and `agents run --resume` can resume it. The
  three surfaces now gate on the same registry check the picker uses (`agentKeyFromSession`), reload falls
  back to a generic Ctrl+C-twice exit sequence for agents without a `PREWARM_CONFIGS` entry, and the
  `openSingleAgent` launch path now tracks + polls those harnesses too so there is a persisted session to
  come back to.
- **Removed the `Agents: Enable Tmux` / `Agents: Disable Tmux` palette commands.**
  They were back-compat aliases that just flipped the `agents.terminalMode`
  setting, and the extension no longer needs its own tmux "mode" toggle — the
  `agents` CLI wraps interactive launches in tmux itself. The `agents.terminalMode`
  setting stays (set it to `native` in settings.json if you want VS Code editor
  terminals instead of tmux), and tmux-backed reconnect resilience is unchanged.
  Removes the two commands, their command-palette menu entries, and the now-unused
  `agents.tmuxEnabled` context key. Source: `src/vscode/extension.ts`,
  `package.json`.
- **BREAKING (settings): the extension's watchdog loop is deleted — the CLI daemon watchdog is the only watchdog.**
  `agents watchdog enable` (the `agents __daemon-run` routine) now owns
  rotate-on-exhaustion in addition to stall nudging: it injects the harness
  exit sequence, `agents run auto --interactive`, and the `/continue` replay
  into the SAME vscodium tab via the extension's `/inject` URI verb over
  live-terminals.json, and writes `rotate` events to the shared
  `~/.agents/.cache/logs/watchdog.log` (a skip is a `kind: 'rotate'` entry with
  a `rotate skipped:` message prefix — there is no separate skip kind) — the
  Factory Floor status card keeps
  working unchanged. Deleted: the `startWatchdog` tick + config listener, the
  no-healthy suppression machinery, `src/core/autoRotate.ts`,
  `rotateTerminalToBestVersion`/`RotateOutcome`, and the dormant monitor
  watchdog broadcast lane (`src/monitor/watchdogDetector.ts`, follower
  `setWatchdogWatches`, host broadcast, the `watchdog-watch` /
  `watchdog-versions` protocol types). **The `agents.watchdog.enabled`,
  `agents.watchdog.autoRotate`, `agents.watchdog.rotateCooldownSeconds`, and
  `agents.watchdog.tickSeconds` settings are removed** — the on/off now lives
  in the CLI (`agents watchdog enable|disable|status`); an explicit
  `autoRotate: false` is migrated once per user via the CLI's rotate-only switch
  (`agents watchdog rotate off`) on activation — nudging is untouched; on an
  older CLI without the subcommand the migration retries next activation.
  Source: `src/vscode/watchdog.vscode.ts`, `src/vscode/extension.ts`,
  `src/vscode/settings.vscode.ts`, `src/monitor/`, `package.json`.

- **`Agents: Watchdog (Enable)` / `Agents: Watchdog (Disable)` replace `Agents: Toggle Watchdog Auto-Rotate`.**
  Two honest static palette titles shelling out (execFile argv, no shell
  string) to the CLI's `agents watchdog enable|disable`, with a status-bar
  confirmation or an error toast quoting the CLI's stderr. The settings
  panel's watchdog toggle reads/writes the same CLI state
  (`agents watchdog status --json`).
  Source: `src/vscode/watchdog.vscode.ts`, `src/vscode/settings.vscode.ts`,
  `package.json`.

- **Manual resume commands keep working without the rotate machinery.**
  `Agents: Resume in Best Profile` now shares the Pick-Harness launch flow
  (`launchResumeTerminal`) and builds its `agents run auto --interactive
  --session-id <uuid>` command via `buildAutoRunLaunchCommand` in
  `src/core/resumeInBest.ts`; a `no healthy` failure surfaces in the fresh
  terminal itself (the CLI fails loud there).
  Source: `src/vscode/extension.ts`, `src/core/resumeInBest.ts`.

## [0.9.309] - 2026-08-03

- **Watchdog auto-rotate delegates to `agents run auto` — no more rotate loops into exhausted accounts.**
  The rotate path no longer re-implements account selection (`pickBestVersion`
  was blind to weekly-limit windows and had a "better somewhere than nowhere"
  fallback, so on 2026-08-03 it looped a resume-tab into the same exhausted
  account every 120s, plus a Keychain prompt per tick from the `agents view
  --json` probe). The watchdog now decides from the terminal's own tail
  (agent-reported rate-limit text — no probing, no Keychain prompts) and the
  rotate launches `agents run auto --interactive`, letting the CLI resolve
  host (affinity) → harness (cross-harness headroom) → account (balanced).
  When the CLI fails loud with `no healthy … resets <time>` — read off the
  launch's shell-integration output stream — rotation on that host is
  suppressed until the parsed reset, one `rotate` skip event is logged per
  suppression window, and the tick keeps evaluating without spawning. The
  version/account/harness labels are read back from the CLI session feed
  (`agents sessions <id> --json`, now including the harness the CLI picked).
  The dead picker (`pickBestVersion`, `buildLaunchCommand`,
  `buildHostLaunchCommand`, `isVersionStillUsable`, `rotatableVersionOf`) and
  the per-tick `agents view` probe are deleted. Requires agents-cli with
  `agents run auto` (RUSH-2132).
  Source: `src/vscode/extension.ts`, `src/vscode/watchdog.vscode.ts`,
  `src/core/autoRotate.ts`, `src/core/resumeInBest.ts`,
  `src/core/remoteSessions.ts`.

- **`Agents: Toggle Watchdog Auto-Rotate` — the off switch that didn't exist during the incident.**
  New palette command flipping `agents.watchdog.autoRotate` (global) with a
  status-bar confirmation; the running loop picks the change up via its
  configuration listener.
  Source: `src/vscode/watchdog.vscode.ts`, `package.json`.

- **The `(Pick Host)` host list shows every device instantly, even on a busy machine.**
  The picker's snapshot is now warmed at extension startup (the cheap `devices
  list` registry read, no fleet SSH sweep), so the first `New <Agent> (Pick Host)`
  in a window renders every host immediately instead of showing only *This Mac* +
  *Balanced* while a cold snapshot loads. When the snapshot is stale, the refresh
  runs in two phases: the device rows swap in as soon as the registry read lands,
  and the recent-usage annotations fill in afterward from the fleet sweep — so the
  host list never waits on the fleet fan-out, which is where the seconds went on a
  loaded laptop (an interactive box under heavy agent load turned a 0.4s registry
  read into a multi-second wait).
  Source: `src/vscode/extension.ts`, `src/core/hostPickerCache.ts`,
  `src/vscode/remoteSessions.vscode.ts`.

- **The host picker never goes empty again: a failed refresh keeps the rows you last saw.**
  (Landed after the 0.9.308 build was cut, so it ships in 0.9.309 despite the
  entry living under that heading before.) The 0.9.307 stale-while-revalidate
  picker persisted whatever the background refresh returned — and on a loaded
  box, `agents devices list --json` exceeded the extension's 8s spawn timeout,
  the catch returned `[]`, and that empty result was written straight into
  `agents.hostPicker.v1`. The menu then opened instantly (the cache did its
  job) showing only "This Mac" and "Balanced". An empty device list is a
  failed registry read, never a real empty fleet, so the refresh now folds
  through `mergeHostPickerSnapshot`: an empty fetch keeps the previous rows
  and scores, and with no confident data at all nothing is persisted (the
  picker stays in cold-start mode and retries next open), and the snapshot
  keeps its true age so the rows' `updated Xm ago` label never claims a failed
  refresh was fresh. The registry read's timeout also goes 8s → 20s — the host
  picker's render path never waits on it (cold-start callers like the
  browse-device switcher still do, bounded). Source:
  `apps/factory/src/core/hostPickerCache.ts` (`mergeHostPickerSnapshot`),
  `apps/factory/src/vscode/extension.ts` (`refreshHostPickerCache`),
  `apps/factory/src/vscode/deviceHealth.vscode.ts`.

## [0.9.308] - 2026-08-03

- **`Agents: Fork (Recap)` starts a new sibling with context from a session you pick.**
  It reuses `Agents: Fork (Pick Session)`'s device-aware browser and launches on
  the selected session's exact host, directory, and harness, but queues only
  `/recap <full-id>`. The public `.agents-system` command produces the recap in an
  isolated read-only subagent. Factory never resumes, attaches to, injects, or
  inherits the historical session, so the user can ask a different question in a
  small new session after the recap appears.
  Source: `src/vscode/sessionBrowser.vscode.ts`, `src/vscode/extension.ts`.

## [0.9.307] - 2026-08-03

- **`Agents: Fork (Pick Host)` forks the session you are in onto a device you choose.**
  Same fork as `Agents: Fork` — same harness, same `--strategy balanced` account
  rotation — with the device picked first, from the same picker the
  `New <Agent> (Pick Host)` commands use. A fork that moves machines gets a
  `--device <source machine>` suffix on its `/continue` prompt, because a single-id
  lookup does not fan out across the fleet and the transcript stays where it was
  written. The sibling tab opens *beside* its parent instead of on top of it.
  Source: `src/core/forkSession.ts`, `src/vscode/extension.ts`.
- **Recap shows a fork next to the session it came from.** A fork shares no id with
  its parent, so the ledger used to show two unrelated rows. The fork edge is now
  recorded at launch and the two render as one side-by-side row — parent left, fork
  right, each with its own machine, duration, cost and PR. Day rollups are counted
  before pairing, so the numbers still describe both sessions, and a parent that
  finished on an earlier day keeps its own row.
  Source: `src/core/forkLineage.ts`, `ui/settings/components/mission-control/recapModel.ts`,
  `ui/settings/components/mission-control/RecapPane.tsx`.

- **Three new resume commands, and a shorter name for an old one.**
  `Agents: Resume (Pick Session)` lists only abandoned sessions — detached,
  background, parked, or idle; anything already open in a terminal somewhere is
  left to plain `Agents: Resume` — and resumes each pick on the device the
  session was created on. `Agents: Resume (Pick Host)` reopens the ACTIVE tab's
  session on a device you pick, keeping the harness and its pinned version.
  `Agents: Resume (Pick Harness)` continues the active tab's session in a
  different harness on the same device: the new harness launches via
  `agents run <harness> --interactive` (balanced account rotation) and loads the
  old transcript through the universal `/continue` replay, so any harness can
  pick up any other harness's session. `Agents: Resume Current Session in Best
  Profile` is now titled `Agents: Resume (Best Profile)` — command id and the
  ⌘⇧J keybinding unchanged. Source: `apps/factory/src/core/resumePicker.ts`
  (`abandonedCandidates`), `apps/factory/src/core/resumeTarget.ts`
  (`buildHarnessOptions`), `apps/factory/src/core/resumeInBest.ts`
  (`buildAgentRunLaunchCommand`), `apps/factory/src/vscode/extension.ts`
  (`resumeCurrentPickHost`, `resumeCurrentPickHarness`, `launchResumeInHarness`).

- **Four palette commands that could never run are gone.** `Agents: Enable View`,
  `Agents: Disable View`, `Agents: Run Setup`, and `Agents: Enable Warming` were
  declared in `package.json` but registered nowhere in `src/`, so picking any of them
  from the palette failed with "command not found". `Enable Warming` was the worst of
  them: its `when` clause is `!agents.warmingEnabled` and that context was hardcoded to
  `false`, so the broken entry was **always** visible. Its partner
  `Agents: Disable Warming` was registered but only to say warming no longer exists, and
  its `when` clause meant it was never visible — both are removed along with the dead
  `agents.warmingEnabled` / `agents.viewEnabled` context keys nothing else read.

- **⌘⇧J no longer resolves to two different commands.** It was bound to both
  `Agents: Spawn with Prompt` and `Agents: Resume Current Session in Best Profile`, so
  which one fired was down to registration order. Spawn-with-Prompt keeps ⌘⇧J (it pairs
  with Spawn-with-Context on ⌘⇧K); Resume-in-Best-Profile moves to ⌘⇧⌥J.

- **Removed dead Floor code.** `handleNewAgent` in `UnifiedAgentsPane.tsx` was never
  called from any JSX, and had rotted: it mapped `agents.newGemini` (deprecated, never
  registered) and `agents.newOpencode` (the real id is `agents.newOpenCode`), so it would
  have failed had anything wired it up.

- **Floor no longer collapses distinct sessions that arrive without an id.** A remote
  session row was keyed `remote-<host>-<sessionId>`; when the CLI could not attribute a
  tmux pane (empty id), every such row collided on `remote-<host>-`, a React key clash
  that let distinct panes overwrite each other in the grid. Rows now fall back to the
  tmux pane / pid / cloud-task handle when the id is empty, so each session stays its own
  card. Pairs with the CLI fix that now attributes those panes in the first place.
  Source: `ui/settings/components/mission-control/floorAdapter.ts`.

- **The host picker opens instantly — stale-while-revalidate instead of blocking on
  the fleet sweep.** Every `(Pick Host)` menu used to await two serial
  `agents devices list --json` spawns plus a fleet-wide per-host SSH fan-out
  (`agents sessions --json --host <device>`, 10s timeout each, dead boxes included)
  before rendering a single row — 30–40s whenever the old 60s in-memory cache had
  lapsed. The picker now renders immediately from a snapshot persisted in
  `globalState` (`agents.hostPicker.v1`), marks the rows with their age
  (`updated 8m ago`), fires ONE background refresh, and swaps the items in place
  when it lands, preserving the row you had highlighted; a pick made before the
  refresh lands is honored as-is. The refresh itself is cheaper too: the registry
  read happens once and is threaded into the usage sweep (no second
  `devices list` spawn), and hosts the launch-health sweep already found
  unreachable are skipped instead of dialed into a timeout. Once you have opened
  a picker, the existing 60s background timer pre-warms the snapshot so later
  opens are usually fresh as well as instant. `Agents: Resume` gets the same
  treatment (renders the last candidate list instantly, swaps in the live fleet
  read with your checks carried across, `agents.resumePicker.v1`), and the fork
  browser's device switcher renders from the same snapshot. Source:
  `apps/factory/src/core/hostPickerCache.ts`,
  `apps/factory/src/vscode/extension.ts` (`pickLaunchHost`, `resumeSessionsBatch`,
  `pickBrowseDevice`), `apps/factory/src/vscode/remoteSessions.vscode.ts`
  (`discoverHosts`/`fetchRecapSessions` accept a pre-fetched device list).

## [0.9.306] - 2026-08-03

- **`Agents: Fork Current Session` is now `Agents: Fork`, and a second command forks
  a session you pick from a browser.** The rename is title-only — same command id,
  same behavior (fork the tab you are in). The new `Agents: Fork (Pick Session)`
  opens a session browser instead: recent transcripts from one browsed device,
  newest first, with the session you invoked from pinned to the top, filterable by
  topic / project / harness / id. A title-bar button switches
  the listing to any registered device (`agents sessions --all --json --host <device>`),
  so sessions on a fleet box are browsable from here. Picking one forks it **where it
  lives**: a row on this machine launches locally, a row on a device launches over
  `agents run --host <device> --remote-cwd <session cwd>`, so the sibling agent starts on the
  box that actually holds the transcript, in the same repo. This exact remote path
  is deliberately distinct from ordinary target-host launches, which keep passing
  the local workspace through portable `--cwd` for agents-cli to re-root. Source:
  `apps/factory/src/core/sessionBrowser.ts`, `apps/factory/src/vscode/extension.ts`
  (`pickSessionToFork`, `forkPickedSession`, `openSingleAgentWithQueue`'s new
  `remoteCwd`, emitted as the CLI's exact `--remote-cwd`), `apps/factory/package.json`.

## [0.9.305] - 2026-08-03

- **Session resume was broken everywhere, and `Agents: Resume` now batch-reopens
  crashed sessions.** Every session picker in the extension shelled out to
  `agents sessions list --all --json`; `sessions` has no `list` subcommand, so
  commander read the word "list" as a search query, matched nothing, and each
  picker reported "No sessions found". The call now passes the query positionally.
  On top of that fix, the new **`Agents: Resume`** command multi-selects sessions
  and opens each in its own editor tab with that agent's icon. It joins the
  durable listing with `agents sessions --active --json` and leads with sessions
  that are still running with **no terminal attached** — the tmux-hosted agent
  whose window closed or crashed — grouped under a `Detached` header and
  pre-ticked, since those are the ones the command exists to rescue. Then
  background (headless via `agents sessions detach`), parked, recent, and last
  the ones already open somewhere. A live session is listed even when it falls
  outside the recent-transcript cap, each session resumes in its own `cwd`, and a
  session stranded on another fleet box resumes over SSH against the machine that
  holds its transcript. Resume now covers every harness Factory presents — grok,
  kimi, droid and antigravity go through `agents run --resume` instead of being
  refused as "cannot resume". Source: `apps/factory/src/core/resumePicker.ts`,
  `apps/factory/src/core/prewarm.ts` (`buildVersionedResumeCommand`),
  `apps/factory/src/vscode/extension.ts` (`resumeSessionsBatch`,
  `openResumedSessionTerminal`, `listSessionsViaCli`).

- **Fix: the status bar showed a wrong version + account and no session id for a session it didn't spawn (e.g. under Remote-SSH).** Two separate defects. (1) Version/account were resolved from `agents view --json` — the box-wide *default installed* version and its signed-in account — which has nothing to do with which version/account a `--strategy balanced` launch actually selected for the running session; on a Remote-SSH box whose default differs from the session's, the bar read e.g. `Claude 2.1.220 <someone@gmail.com>` while the session was really `2.1.207 <the-real-account>`. The bar now sources version + account from `agents sessions <id> --json` (`SessionMeta.version`/`.account`), host-aware for offloaded `--host` tabs, and no longer substitutes a misleading machine default when no session id is known. The resolved identity is keyed to the session id that produced it and re-fetched when the terminal's live id changes, so a rerun or `/clear` in the same terminal (which can land on a different balanced version/account) can't leave the previous session's identity stuck on the bar. (2) The live-session-id lookup read `~/.agents/.cache/terminals/sessions/` — the `@agents/session-tracker` package's directory, which is not deployed on the fleet and stays empty — so it never resolved an id and the bar showed none. It now reads the actually-deployed SessionStart hook path `~/.agents/.cache/state/sessions/<pid>.json` — and, since that directory is owned by agents-cli and kept as an intentional unpruned graveyard, the extension no longer prunes it (it does targeted per-pid reads only, like the CLI). Regression tests parse `parseSessionIdentity` against both payload shapes and a captured live remote payload. Source: `apps/factory/src/core/liveSession.ts`, `apps/factory/src/core/remoteSessions.ts` (`parseSessionIdentity`), `apps/factory/src/vscode/remoteSessions.vscode.ts` (`fetchSessionIdentity`), `apps/factory/src/vscode/extension.ts` (`tryHydrateSessionIdentity`, `updateStatusBarForTerminal`, `tryHydrateLiveSessionId`).

- **`…/spawn` URI tabs now honour `agents.terminalMode`.** A session reopened as
  an editor tab — the path `agents sessions resume --vscodium` drives — was
  hardwired to a plain VS Code terminal regardless of the setting, so it ran
  outside tmux, died with the window, and left no tmux coords for the reconnect
  pass to re-attach. It was the only launch path opted out of the crash
  resilience every other spawn has. It now takes the same tmux-backed tab as
  `launchAgent`; a split lands inside the parent's tmux session rather than
  splitting the VS Code tab, which would strand the pane outside that session.
  Users on `agents.terminalMode: native` are unaffected.
  Source: `apps/factory/src/core/spawn.ts` (`resolveSpawnSurface`),
  `apps/factory/src/vscode/extension.ts` (`spawnCommandTerminal`).

## [0.9.304] - 2026-08-02

- **Respect per-device auto-launch preferences from the CLI (RUSH-2092).**
  Devices disabled with `agents devices disable <name>` are excluded from
  `New <Agent>` auto launches; devices preferred with `agents devices prefer
  <name>` get a ranking boost worth two running agents in the host score, so a
  preference wins ties but never sends work to a genuinely swamped machine.
  Disabled devices remain available through `New <Agent> (Pick Host)`.
  Preferences are read from `~/.agents/.history/devices/auto-launch.json`.
  Source: `apps/factory/src/core/deviceAutoLaunch.ts`,
  `apps/factory/src/core/launchHost.ts`,
  `apps/factory/src/core/launchHistory.ts`,
  `apps/factory/src/vscode/extension.ts`.

## [0.9.303] - 2026-08-02

- **Remove deprecated Gemini launch commands from the Factory palette (RUSH-2089).** Gemini is no longer supported; Antigravity is its replacement. The command palette no longer shows `Agents: New Gemini`, `Agents: New Gemini (Pick Host)`, `Agents: New Gemini (Auto)`, or `Agents: Setup Gemini`. Existing Gemini session parsing and transcript watching remain in place so old sessions are still readable. Source: `apps/factory/src/vscode/extension.ts`, `apps/factory/package.json`.

## [0.9.302] - 2026-08-02

- **Every built-in harness now has a fast `New <Harness> (Auto)` launch command.** Auto launch ranks a persisted warm cache by successful recent device history plus cached load, memory, and running-agent count; it excludes offline, SSH-unreachable, signed-out, and throttled devices without performing SSH on the command path. Every launch updates per-device history, a cold/no-match cache warns and launches locally, and Droid explains that account health is unavailable before opening the host picker. Auto-supported harnesses launch with balanced account rotation. Source: `apps/factory/src/core/launchHistory.ts`, `apps/factory/src/vscode/extension.ts`, `apps/factory/package.json`.
- **Remote Factory launches explicitly forward the active workspace or isolated worktree cwd.** `openSingleAgent` now passes the resolved local cwd to `agents run --cwd` whenever it emits `--host`, allowing agents-cli's existing `toRemotePortable()` rewrite to re-root home-relative paths on the selected device. Local launches still emit no cwd flag. Source: `apps/factory/src/core/agents.ts`, `apps/factory/src/vscode/extension.ts`.
- **`Agents: Fork Current Session` starts a sibling agent with the active session's context (RUSH-2058).** The command keeps the source terminal running, reuses its harness and persisted launch device, asks agents-cli to balance the target account when that harness supports rotation, and queues `/continue <session-id>` into the new terminal. Non-rotating harnesses keep their normal account strategy. Source: `apps/factory/src/core/forkSession.ts`, `apps/factory/src/vscode/extension.ts`, `apps/factory/package.json`.
- **Fix: an offloaded tab's title still never resolved — the remote session payload is a different shape than the local one.** `agents sessions <id> --json` renders the detail view and emits `{ session, events }`; the same lookup with `--host` is routed to the peer and comes back as the FLAT array of `SessionMeta` records instead. `parseSessionLabelSource` only understood the envelope, so it returned `null` for exactly the offloaded tabs it exists to label, and the tab kept the bare agent prefix. Both shapes are now handled, with the session id disambiguating a multi-record payload so a tab can never be labelled from someone else's session. Caught by running the real command instead of trusting the fixtures — the original tests were written from the local shape, so they passed against a parser that could not read the wire. The regression test is driven by a captured live payload (`src/core/testdata/sessions-by-id-remote.json`). Source: `apps/factory/src/core/remoteSessions.ts`, `apps/factory/src/vscode/remoteSessions.vscode.ts`.

## [0.9.301] - 2026-08-02

- **`scripts/release.sh` now finds the machine that can publish instead of failing on the one you happen to be on.** The marketplace PATs live in the `vs-marketplace` secrets bundle on a single box, and tokens are never copied between hosts, so a release invoked from anywhere else died at `Error: vsce not installed` (or later, at the token check) with no path forward. The script now probes for that bundle — this box first, then `zion`, then `mac-mini` — and when it is elsewhere, re-invokes itself there over `agents ssh` against a **clean clone of the same commit**, so no host's working tree is touched and the vsix can't pick up local edits. `vsce`/`ovsx` are treated as tools rather than blockers and installed on demand. New flags: `--host <name>` pins the publish box, `--here` refuses to route (fails loudly instead). Source: `apps/factory/scripts/release.sh`.
- **The Harness Roster's run-strategy control now reads and writes the config the CLI actually uses.** `agentInventory.ts` pointed at `~/.agents-system/agents.yaml` — a directory that was folded into `~/.agents/.system/` and no longer holds `agents.yaml` (the CLI reads `run.<agent>.strategy` from `~/.agents/agents.yaml`, `apps/cli/src/lib/state.ts`). Every read returned `{}`, so the roster showed the same fallback for every agent and every toggle wrote to a file nothing reads. The fallback was also wrong: it reported `pinned`, while a bare `agents run <agent>` with no configured strategy is `balanced` (`getConfiguredRunStrategy`, `apps/cli/src/lib/rotate.ts`). On a machine with a `run.codex.strategy: available` override set, the roster reported `pinned` for all five managed harnesses; it now reports whatever `getConfiguredRunStrategy` resolves per agent, matching the CLI exactly. Source: `apps/factory/src/core/agentInventory.ts`.
- **An agent that hits its limit rotates to another account again — and does it on its own machine.** Auto-rotate had gone dead: the gate required a *pinned* version, and launches stopped pinning once balanced rotation took over account selection, so every terminal was skipped and an agent that hit `You've hit your session limit` simply sat there until someone noticed. The gate now reads the version actually running (`rotatableVersionOf` — the pin when there is one, else the version resolved from agents-cli metadata after spawn). It is also per machine end to end: account headroom is a property of the device, so an offloaded terminal is checked against `agents view --host <device>` rather than this box's quota, the view cache is keyed by `agent@host`, and the replacement launches with `agents run <agent>@<version> --interactive --host <device>` instead of a bare local binary — a rotate used to silently move the work onto the laptop. The continuation is inlined rather than sent as `/continue` for a remote rotate, since whether that slash command is synced is a fact about the device's filesystem, not this one's. Source: `apps/factory/src/vscode/watchdog.vscode.ts`, `apps/factory/src/core/resumeInBest.ts` (`rotatableVersionOf`, `buildHostLaunchCommand`), `apps/factory/src/vscode/extension.ts` (`rotateTerminalToBestVersion`, `fetchAgentsViewJson`).
- **The host picker leads with the machines you actually use.** It sorted only by online/offline, so with a dozen registered devices the two boxes you work on daily landed in an arbitrary spot in the list. Rows are now ranked by recency-weighted session history per machine (`rankHostsByUsage`, sharing the exact scorer behind the agent ranking so the two cannot drift), with online still outranking usage — an offline box can't take the launch however familiar it is — and each row shows its recent session count so the order is legible. The fleet sweep is cached for a minute and a failure falls back to sorting by name, so the picker never hangs behind it. Also fixes a literal NUL byte in the `BALANCE_ID` sentinel, which worked at runtime (the sentinel is only compared with itself) but made `grep` classify `extension.ts` as a binary file and skip it. Source: `apps/factory/src/core/agentUsage.ts`, `apps/factory/src/vscode/extension.ts` (`pickLaunchHost`, `fetchHostUsageScores`).
- **An agent launched on another device is no longer a second-class tab: it gets a session id, an auto-generated title, and a resume that goes back to its own machine.** A "Pick Host" launch deliberately skipped minting a Claude session id and let the remote coin its own, so the extension never learned it. Everything downstream keys off that id, and all of it silently did nothing for offloaded tabs: the status bar stayed on the placeholder "Agents" with no id to copy, the auto-label poller returned early on the missing id so the tab title never advanced past the bare agent name, and Session Resume / Trace / Fork / Continue-in-New had nothing to act on. The id is now minted for local and remote alike and passed as `--session-id`, which `agents run --host` adopts for the remote session (`resolveHostSessionId`), so the id the tab shows is the id the session actually has. Offloaded tabs also record their device (`EditorTerminal.host`, persisted across reloads and reopens): the label poller resolves its title over `agents sessions <id> --host <device> --json` — the transcript lives on that machine, so the local session-file scan and jsonl preview it used before had nothing to read — and a restore or "Reopen Last Session" resumes through `agents run --host … --resume` instead of running `claude -r <id>` locally against an id this box has never seen. Source: `apps/factory/src/vscode/extension.ts` (`openSingleAgent`, `fetchRemoteAutoLabel`), `src/vscode/terminals.vscode.ts`, `src/vscode/remoteSessions.vscode.ts` (`fetchRemoteSessionLabelSource`), `src/core/remoteSessions.ts` (`parseSessionLabelSource`), `src/core/prewarm.ts` (`buildVersionedResumeCommand`), `src/core/sessions.persist.ts`.
- **A remote agent opens in the project you launched it from.** Requires agents-cli ≥ 1.20.82: a `--host` run with no explicit `--cwd` now mirrors the launching workspace's home-relative path onto the device, so a Pick Host tab starts in the repo instead of the remote home. No extension change beyond inheriting the CLI behavior — the spawned `agents run` already runs in the workspace directory.

## [0.9.300] - 2026-08-02

- **Launch is now one engine, and balanced is the default — the per-harness command sprawl is gone.** Every "New agent" command used to re-implement the same resolve-host → resolve-harness → resolve-version pipeline inline, which spawned ~40 palette commands (per harness: `(Pinned)`, `(Latest)`, `(Balanced)`, `(Pick Version & Host)`, `(Auto Host)`, `(Auto)`, plus two global version pickers) and a QuickPick that asked you to pick the *agent first, then* the host. Now a single `launchAgent(context, {agentKey?, host?, pickHost?, local?})` engine owns it: it resolves the **host** (explicit, device-first, or least-busy healthy), the **harness** (explicit, or auto from what's installed + has headroom *on the chosen host* via `hostHasUsableVersion`, ranked by recent usage), and the **version/account** — which is **always balanced** (token-usage-aware rotation that skips signed-out / rate-limited accounts). Manual version picking is gone entirely: no `(Pinned)`, no `(Latest)`, no version pickers. The surface per harness collapses to two — `New <Harness>` (balanced, local) and `New <Harness> (Pick Host)` — plus the global `New Agent` (auto everything) and `New Agent (Pick Host)`, which is now **device-first**: you pick the host, and the harness is auto-selected from what's available there. Short codes (`(CC)`, `(CX)`, …) are dropped from the command titles. 41 commands removed; keybindings unaffected. Source: `apps/factory/src/vscode/extension.ts` (`launchAgent`, `resolveAutoAgentKey`), `apps/factory/package.json`.
- **Host selection is now agent-aware, and a new "New Claude (Auto)" command picks host + strategy in one step (RUSH-2025).** "New Claude (Pick Host)" / "(Auto Host)" could land on a device with no signed-in, usable Claude — the host picker only ranked by running-agent count. Now, when picking or auto-selecting a host for a specific agent, the balancer probes each candidate's version health (via `agents view <agent> --host <device> --json`) and hardware load/memory (via `fetchDeviceStats`), **drops devices with no signed-in, non-throttled version**, and ranks the rest by a composite score (running agents dominate; load and memory pressure break ties so a crashing/thrashing box is deprioritized). If no fleet device has a usable version, it falls back to a local launch with a clear warning instead of launching into a broken agent. Pick Host and Auto Host now also launch with `--strategy balanced`, so the CLI's account rotation routes around a signed-out / throttled version on the chosen device. (This agent-aware host ranking is retained; the separate per-agent "Auto" / "Auto Host" commands it introduced have since been folded into the single launch engine above — balanced host + version selection is now the default for every launch, so those commands were removed.) Pure ranking logic (`deviceHasUsableVersion`, `hostScore`, `pickBestHost`) lives in `src/core/launchHost.ts` and is unit-tested without live SSH. Source: `apps/factory/src/core/launchHost.ts`, `apps/factory/src/vscode/extension.ts`, `apps/factory/package.json`.
- **`Agents: New Agent` (⌘⇧A) is now a smart three-tier launch instead of always
  Claude (RUSH-2029).** The generic New Agent command previously hard-coded the
  configured default agent. It now (1) picks the agent TYPE by recent/frequent
  usage — aggregating fleet-wide session history (`fetchRecapSessions`) into a
  per-agent preference that weights the last 24 hours heavily while still counting
  longer-term frequency, and falling back to the configured default when there is
  no usable history; (2) launches with `--strategy balanced` so the version/account
  is load-balanced across healthy signed-in accounts; and (3) auto-picks the
  least-busy healthy device via `resolveBalancedHost`. Uninstalled or signed-out
  agents are excluded from selection, and a status-bar note reports the choice
  (e.g. `New Agent: Codex (balanced on yosemite-s0)`). The explicit per-agent
  commands (`New Claude …`, `New Codex …`) are unchanged. New pure selector
  `src/core/agentUsage.ts` (`rankAgentsByUsage` / `pickAgentByUsage`) is unit-tested
  against fixture history. Source: `apps/factory/src/core/agentUsage.ts`,
  `apps/factory/src/vscode/extension.ts`.
- **Native-mode agent terminal tabs now close automatically when the agent exits (RUSH-2026).** In native (non-tmux) terminal mode, the launch command is now prefixed with `exec` so the shell process replaces itself with the agent runner. When the agent exits the terminal process exits too and VS Code closes the tab automatically — no manual close needed. This mirrors the existing tmux pane-died behaviour. Shell tabs (the SH agent type) and tmux-mode terminals are unaffected. Remote `--host` launches get the same treatment: the local SSH wrapper exits with the remote session. Source: `apps/factory/src/core/agents.ts` (`wrapNativeAgentCommand`), `apps/factory/src/vscode/extension.ts` (`openSingleAgent`).

- **Interactive agent launches now default to `--mode auto` instead of stalling in read-only plan mode (RUSH-2038).** Launching Codex, Claude, Gemini, Cursor, OpenCode, or Antigravity from Factory without explicitly choosing a mode now runs in `auto` (writable-but-gated), so the agent can edit files immediately. Previously the CLI default of `plan` was inherited, causing Codex to start with `--sandbox read-only` and wait indefinitely for approval. `buildAgentLaunchCommand` is now in `src/core/agents.ts` so it is unit-testable without a VS Code harness. Source: `apps/factory/src/core/agents.ts`, `apps/factory/src/vscode/extension.ts`.
- **A reloaded terminal tab no longer gets bound to the wrong session (wrong id,
  account, and version).** On a window reload — especially a Remote-SSH
  reconnect, where VS Code drops `terminal.creationOptions.env` — `scanExisting`
  lost the tab's `AGENT_SESSION_ID` and its name chunk, then fell back to
  matching the persisted store by agent prefix + "most recently created". That
  heuristic has no tie to the pane, so a Claude tab actually running one session
  could be shown as a sibling session that merely looked newest (observed: status
  bar read `ffa1f432… 2.1.220 <gmail>` while `/status` in the same pane reported
  `e2030c92… 2.1.186 <getrush>`). Reload now first asks the process actually
  running in the pane: it walks the tab's live process tree (`findAgentInTree`),
  gated to the tab's own agent, and reads the running agent's own
  `--session-id`/`--resume` arg, which wins over every env/name/persisted
  heuristic. `extractSessionIdFromArgs` also learned to recognize
  `--resume <uuid>` (claude's native resume form) — previously only
  `--session-id` was parsed, so a resumed pane's live id was invisible and the
  shell-adoption path fell to a mtime-nearest session-file guess. Source:
  `apps/factory/src/vscode/terminals.vscode.ts` (`scanExisting`),
  `apps/factory/src/monitor/readinessDetector.ts` (`findAgentInTree`,
  `selectAgentFromCandidates`),
  `apps/factory/src/core/terminalReadiness.ts` (`extractSessionIdFromArgs`).

- **Stuck Claude tab labels self-heal, and an existing session name is reused
  before summarizing.** Two follow-ups to the derived-label fix: (1) On reload,
  a tab already reading `CC - muqsitnawaz-91` had that derived placeholder
  re-adopted as a sticky manual label, which blocked the auto-label poller
  forever. The label paths (poller-arm and focus) now detect a label that is
  EXACTLY the session's own derived name and clear it so a real name/topic
  resolves — matched against the session file, so a genuine label (e.g.
  "Daemon Creds") or an old-CLI name is never touched. It only clears a label +
  its store entry; the tmux session and agent are never affected. (2) The
  auto-label path now reuses Claude's persisted `/status` title as soon as one
  exists — even before a first user message is captured — and only summarizes
  with the LLM when there is no existing name. New `readClaudeSessionNameInfo`
  exposes the session's name + source for the heal check.

## [0.9.299] - 2026-08-01

- **The extension no longer runs its own stall-detection/nudge injector — the
  agents-cli daemon watchdog is the sole injector.** The extension's autonomous
  watchdog tick used to `fs.stat` each agent session file, call a Claude Haiku
  headless instance to decide whether an agent was stalled, and inject a nudge
  by typing into the terminal. In real setups (agent terminals in VS Codium) it
  fired the wrong message at the wrong time and double-nudged against the CLI
  daemon watchdog, so its active poking is retired: the nudge injection, the
  headless/smart-agent stall decision, the per-terminal opt-out command
  (`agents.watchdog.toggleTerminal`), and the monitor's centralized stall
  broadcast are all removed, along with the `stallNudge`, `stallSeconds`,
  `cooldownSeconds`, and `useSmartAgent` settings. The extension keeps the one
  capability the CLI lacks — **version auto-rotate**: when a version-pinned
  Claude terminal exhausts its quad it still spawns a fresh terminal on the best
  signed-in version and replays `/continue` (`agents.watchdog.autoRotate`,
  `rotateCooldownSeconds`, `tickSeconds`; the `enabled` master switch now gates
  auto-rotate). The Factory Floor **watchdog status card stays**, now rendering
  the `~/.agents/.cache/logs/watchdog.log` feed the CLI daemon writes. The
  on-demand MCP peer-nudge path (`send_nudge`/`send_to_agent`) is unchanged.

- **Claude terminal tabs get a real topic label again, not the repo name.**
  Claude 2.1.207+ auto-derives a placeholder session name `<dirname>-<n>`
  (e.g. `agents-cli-55`, tagged `nameSource: "derived"`). The extension used it
  verbatim as the tab label and, worse, it short-circuited the LLM topic path —
  so every Claude tab read `CC - agents-cli-55` instead of what the agent was
  working on, while non-Claude tabs (which skip that path) showed real topics
  like `KM - Create Tickets`. A derived name is now treated as no name, so the
  tab falls through to the LLM-generated topic. Genuine titles are still used.
  The auto-label poller also refreshes the tab title itself (not just the status
  bar) when a label resolves on the active tab, so it no longer takes a focus
  change to appear.
- **A dropped SSH connection no longer destroys running agents (reconnect
  resilience).** Agents run in detached tmux sessions on the shared socket, so
  they survive a network drop — but on a Remote-SSH teardown VS Code fires
  `onDidCloseTerminal` for every editor terminal, and the old cleanup
  unconditionally ran `agents tmux kill`, killing healthy agents just because
  the client blinked. `cleanupTmuxTerminal` now queries the shared server first
  and kills ONLY on a true agent exit (session gone or every pane dead); a live
  pane is treated as a client/network detach and left alive for re-attach. The
  liveness probe fails SAFE: when no tmux binary is reachable (an install outside
  the probed paths — asdf, mise, Nix, Linuxbrew, a container prefix) the probe
  reports "couldn't confirm" rather than "gone", and the kill decision declines
  to kill, so a non-standard tmux location can no longer silently destroy live
  agents on every detach. The
  terminal↔tmux mapping (session/socket/pane/pid) is persisted so it survives an
  extension reload, and on reconnect (window regains focus, or the extension
  reactivates) every mapped session that is still live but has no attached
  client is re-attached via `agents tmux attach` — never a new session, so the
  agent is never restarted — with bounded-backoff retry on transient SSH
  failures. On a real extension-host reload, tmux-backed sessions are now the
  exclusive responsibility of the reconnect pass: `restoreAgentTerminals` skips
  any persisted session carrying a tmux mapping (it no longer recreates a plain
  terminal and resumes it from the CLI session file, which would restart the
  agent) and preserves that mapping on disk instead of wiping it, so the pass can
  `agents tmux attach` the still-live session and a subsequent reload still has
  the mapping to recover from. On a network drop that does NOT reload the
  extension host (the common Remote-SSH case), a single `onDidCloseTerminal`
  handler now decides the whole close from one detach-vs-exit classification: on a
  live detach it marks the entry detached and preserves its durable mapping (so
  the reconnect pass can re-attach even a session spawned in the current window),
  instead of unconditionally unregistering it and overwriting the on-disk mapping
  to exclude it — the previous behavior orphaned freshly-spawned agents. A
  permanent reattach failure (an unknown agent prefix) is now non-retryable, so it
  no longer burns the backoff budget on every window-focus event. The Factory
  Floor grid re-arms its polling on reconnect so it no longer looks frozen.
  Source: `apps/factory/src/vscode/tmux.ts`,
  `apps/factory/src/vscode/reconnect.ts`, `apps/factory/src/vscode/extension.ts`,
  `apps/factory/src/vscode/terminals.vscode.ts`,
  `apps/factory/src/core/sessions.persist.ts`,
  `apps/factory/src/vscode/settings.vscode.ts`.

- **Detach / Attach — send a running agent to the background from the editor.**
  Two commands: **Agents: Detach (Send to Background)** (`agents.detach`,
  `cmd+k cmd+b` on a focused agent terminal, also in the terminal right-click menu)
  sends the active agent's session to the background via `agents sessions detach <id>` —
  the interactive process stops, the tab closes, and the agent keeps working
  headless. **Agents: Attach (Bring to Foreground)** (`agents.attach`,
  `cmd+k cmd+a`) picks a backgrounded/parked agent and resumes it interactively in
  a new terminal via `agents sessions attach <id>`. The Floor session model now carries the
  CLI's `presence` (`attached` / `background` / `parked`). Source:
  `apps/factory/src/vscode/extension.ts`, `apps/factory/src/core/remoteSessions.ts`,
  `apps/factory/package.json`.
- **agents-dbg now has a 0.1.0 Mac release pipeline (RUSH-1015).** The standalone
  Electron app packages as `agents-dbg.app` with the `com.phnxlabs.agents-dbg`
  bundle id, hardened-runtime entitlements, Developer ID signing, and
  electron-builder notarization when Apple credentials are present. The new
  root `scripts/release.sh` dry-runs by default, builds and verifies the
  notarized app on `--confirm`, uploads GitHub release assets, and updates
  `muqsitnawaz/tap` formula/cask entries through `scripts/bottle.sh`, while
  `scripts/install-agents-dbg.sh` provides the public curl installer. Source:
  `apps/factory/app/package.json`, `apps/factory/app/scripts/build.sh`,
  `.github/workflows/agents-dbg-release.yml`, `scripts/release.sh`,
  `scripts/bottle.sh`, `scripts/install-agents-dbg.sh`.

## [0.9.295] - 2026-07-21

- **Fleet-aware Launch Matrix — spawn a Quick Launch agent on a specific device or balanced across the fleet.** Each Quick Launch slot (⌘⇧0–9) gains a **Run on** target: this Mac (default, unchanged), a registered device (offloaded over SSH via `agents run --host`), or ⚖ Balanced — auto-pick the least-busy online device, with an optional pool restriction. The collapsed row shows the target (`↗ <device>` / `⚖ balanced`); a new optional chord **⌘⌥⇧0–9** fires a slot but prompts for the host once. Every non-shell agent (Claude, Codex, Gemini, OpenCode, Cursor, Antigravity, Grok, Kimi, Droid) also gains palette commands mirroring the version triad on a host axis — **(Pick Host)**, **(Pick Version & Host)**, **(Auto Host)** — plus generic `New Agent (Pick Host)` / `(Pick Version & Host)`; a host target routes ANY agent through `agents run --host` so grok/kimi/droid (raw-binary local launches) get parity. Balanced picks by fewest running agents, excluding the local interactive machine. Source: `apps/factory/src/core/settings.ts`, `apps/factory/src/core/launchHost.ts`, `apps/factory/src/vscode/extension.ts`, `apps/factory/ui/settings/components/panel/LaunchMatrix.tsx`, `apps/factory/package.json`.
- **"Open Terminal" now works for a session running on a remote device.** A Floor card's terminal button already carried the agent's `host`, but the `focusSession` handler dropped it and always ran `agents sessions focus <id>` detached on the local machine — so for a session living on another device (`host !== this-mac`) the `ssh -tt` resume had no TTY to land in and nothing appeared. It now branches on host like the sibling `focusRemoteSession` (tmux) path: local stays a detached native-tab spawn; a remote host opens a VS Code terminal running `ssh -t <host> agents sessions focus <id> --local`, which attaches the live tmux pane or resumes it in the ssh TTY on the peer that owns it. Reuses the CLI's existing `--host`/cross-host focus engine rather than reimplementing SSH. Source: `apps/factory/src/core/remoteSessions.ts` (`buildRemoteFocusCommand`), `apps/factory/src/vscode/settings.vscode.ts` (`case 'focusSession'`), `apps/factory/src/core/remoteSessions.test.ts`.
- **Agent panel checklist now consumes the CLI's computed `session.todos` instead of re-parsing the transcript (RUSH-1503).** The per-terminal panel derived its checklist by re-implementing the CLI's session engine — a `TodoWrite`/`update_plan` transcript parser (`extractTodoProgress` + helpers in `core/session.activity.ts`). That parser is deleted; the panel now reads `session.todos` off the same `agents sessions <id> --json` call it already makes for tool stats (`getSessionToolStatsViaAgentsCli`), mapped into the panel shape by `todoProgressFromCli`. One source of truth for checklist state, no extra subprocess, and Codex plan progress is now covered by the CLI (so the panel no longer regresses for Codex). Source: `apps/factory/src/core/session.activity.ts`, `apps/factory/src/core/handoff.ts` (`SessionToolStats.todos`), `apps/factory/src/vscode/agentPanel.vscode.ts`, `apps/factory/src/core/session.activity.test.ts`.
- **Cloud agent activity feed no longer freezes on the first streamed event (RUSH-1558).**
  `parseCloudSummaryIncremental` was returning its internal mutable cache array by
  reference; React's `useMemo` in `CloudActivityFeed` keyed off that reference and
  never saw it change as new events were pushed in place, so the detail pane's
  live feed rendered only the first commit and stopped advancing. It now always
  returns a fresh array. Source: `ui/settings/components/mission-control/cloudActivity.ts`.
- **Grok, Kimi, Antigravity, and Droid are now first-class launchable agents with real brand logos.** They were already in the CLI registry snapshot but only Claude/Codex/Gemini/OpenCode/Cursor were surfaced in the extension. New terminal-spawn commands `agents.newKimi` / `agents.newDroid` (Grok/Antigravity already existed) join the presentation registry with chips **AG / GK / KM / DR** and prefixes `ag / gk / km / dr`; each carries a real brand mark that renders in the terminal tab bar and the dashboard roster/dispatch/launch surfaces. Grok's and Droid's monochrome marks ship dark+light variants (`grok-light.png`, `droid-light.png`) registered in `theme.vscode.ts` so they stay legible on the light/cream tab bar. Gemini is unchanged (kept alongside Antigravity, not deprecated). Source: `apps/factory/src/core/agents.ts`, `apps/factory/src/core/utils.ts`, `apps/factory/src/core/settings.ts`, `apps/factory/src/vscode/settings.vscode.ts`, `apps/factory/src/vscode/theme.vscode.ts`, `apps/factory/package.json`, `apps/factory/assets/{grok,grok-light,kimi,antigravity,droid,droid-light}.png`, `apps/factory/ui/settings/constants/index.ts`, `apps/factory/ui/settings/types/index.ts`, `apps/factory/ui/settings/components/mission-control/{AgentAvatar,floorAdapter,floorModel}.ts*`, `apps/factory/ui/settings/components/panel/HarnessRoster.tsx`.

- **Security: hardened the webview→host trust boundary — untrusted webview messages can no longer open arbitrary-scheme URLs, run arbitrary VS Code commands, inject shell, or write outside the asset dir.** Webview messages are untrusted input, but several host handlers forwarded webview-supplied values straight into privileged APIs with only a `typeof` guard. Fixed at the source via a shared `webviewSecurity` module: (1) `openExternal` now goes through `openExternalUrl`, which allowlists `https`/`http`/`mailto` and refuses `file:`/`command:`/`vscode:`/`javascript:`/`data:` (6 call sites across `agentPanel`, `issuesPanel`, `settings`); (2) the generic `executeCommand` message is gated by `isAllowedWebviewCommand` to the theme-toggle + `agents.new*` set the UI actually dispatches, not any command id; (3) `factoryAnswer` now single-quote-quotes both `teamId` and `text` via `shq` instead of an incomplete double-quote escape that left `teamId` open to shell injection; (4) the custom markdown editor's `saveAsset` runs the webview filename through `path.basename` so a `../../` name can't escape the `.assets` dir. The pure allowlist predicates live in `src/core/webviewSecurity.ts` with unit tests. Source: `apps/factory/src/core/webviewSecurity.ts`, `apps/factory/src/core/webviewSecurity.test.ts`, `apps/factory/src/vscode/webviewSecurity.ts`, `apps/factory/src/vscode/{agentPanel,issuesPanel,settings,customEditor}.vscode.ts`.
- **Custom markdown editor can now play embedded videos (RUSH-1437).** The editor's TipTap VideoBlock inserts videos as `data:` URLs, but the webview CSP had `default-src 'none'` and no `media-src`, so the `<video>` element was blocked from loading. Added a scoped `media-src data:` directive (only `data:`, not a wildcard). Source: `apps/factory/src/vscode/customEditor.ts`.

## [0.9.294] - 2026-07-15

- **Fix: extension failed to activate — every `agents.*` command reported "command not found" (e.g. `agents.dispatchTask`, `agents.configure`).** The published `0.9.293` VSIX shipped without its `node_modules`, so `require("yaml")` (in `core/agentInventory`, `sessions.persist`, `swarmifyConfig`) threw during `activate()`, aborting before any command registered. This release is a clean rebuild that bundles the runtime deps. To prevent recurrence, `scripts/build.sh` now unzips the freshly-packaged VSIX and hard-fails the build if `yaml`, `node-pty` (incl. its `darwin-arm64` native prebuild), `sql.js`, or `ws` are absent — a dependency-less package can no longer reach the marketplace. Source: `scripts/build.sh`.

- **Factory Floor shows live plan progress for remote / device-dispatched agents (RUSH-1380).** The CLI now carries each session's latest `TodoWrite` on `ActiveSession.todos`; the remote adapter maps it onto the feed's checklist (previously hardcoded empty for status-only remote sessions), so a headless agent on another machine now renders an N/M pill in its header, the `CardChecklist` in its feed card, and a `TodoChecklist` in its detail pane. When there's no live tool action, the now-line falls back to the in-progress step. Source: `apps/factory/src/core/remoteSessions.ts` (`RemoteSession.todos`, `normalizeTodos`), `ui/settings/components/mission-control/floorAdapter.ts` (`toFloorAgentFromRemote`), `FeedItem.tsx`, `UnifiedAgentsPane.tsx`, `floor.css`.

## [0.9.292] - 2026-07-13

- **Factory recognizes every current agents-cli harness.** The checked-in CLI
  registry snapshot now includes Hermes and ForgeCode, keeping Factory's agent
  metadata aligned with the canonical `AgentId` union. Source:
  `src/core/agents.cli.ts`.
- **Remote plan previews are isolated by source path (RUSH-1631).** Cache key is `host/sha1(path)/basename` so two worktrees sharing a plan basename no longer clobber each other. Source: `src/vscode/settings.vscode.ts`.
- **Windows remote dispatch uses distinct PowerShell stdout/stderr log paths (RUSH-1622).** `Start-Process -RedirectStandardOutput` and `-RedirectStandardError` cannot share a file; use `.out.log` / `.err.log`. Source: `src/vscode/settings.vscode.ts`.

- **Factory Floor group controls now support Subgroup (RUSH-1544).**
  The live feed and Backlog controls can render a second grouping axis, excluding
  the primary axis to avoid duplicate grouping. Nested section headers make
  combinations like Project -> Host and Project -> Source visible without
  switching views. Source: `ui/settings/components/mission-control/FloorControls.tsx`,
  `UnifiedAgentsPane.tsx`, `BacklogCenter.tsx`.
- **Factory Floor backlog refreshes while the view stays open (RUSH-1578).**
  The Floor and Bench tabs now re-fetch unified Linear/GitHub tasks on a
  30-second active-view cadence, so external ticket status changes no longer
  require closing and reopening Factory. Source: `ui/settings/App.tsx`.
- **Factory Floor surfaces agent-created tickets as clickable Linear artifacts (RUSH-1547).**
  Session cards and detail panes now render linked Linear badges for carried/created
  ticket refs and include commit chips in the produced-artifacts row, so PRs,
  tickets, teams, plans, and commits are visible without reading the transcript.
  Source: `ui/settings/components/mission-control/FeedItem.tsx`,
  `UnifiedAgentsPane.tsx`.
- **Factory tmux tabs close when their top-level pane exits (RUSH-1543).**
  Tmux-backed agent tabs now install a guarded pane-death hook: exiting a user
  split still closes only that split, but when the last remaining pane dies,
  Factory detaches, kills the tmux session, and lets the VS Code
  terminal close instead of lingering on a "Pane is dead" banner. Source:
  `src/vscode/tmux.ts`.
- **Factory Floor's full sidebar is now resizable (RUSH-1539).** Drag the right
  edge to widen or narrow the project/host sidebar; the chosen width persists
  with the existing Floor preferences. Source:
  `ui/settings/components/mission-control/FloorSidebar.tsx`,
  `UnifiedAgentsPane.tsx`, `floor.css`.
- **Per-session rate-limit badge on feed cards (RUSH-1523).** Sessions whose transcript shows a rate/usage limit render a distinct **rate limited** pill so they no longer look like healthy running agents. Source: `floorModel.ts` (`rateLimited`), `floorAdapter.ts` (`detectSessionRateLimited`), `FeedItem.tsx`.
- **Feed cards get an Open/Resume-in-terminal action (RUSH-1520).** Each card shows a Terminal button that focuses an open tab, attaches a tmux rail, or runs `agents sessions focus <id>` — so the operator jumps into the session instead of only opening the side panel. Source: `ui/settings/components/mission-control/FeedItem.tsx`, `UnifiedAgentsPane.tsx` (`openTerminalForAgent`).
- **Filter + group-by controls live in the feed header bar next to Save view (RUSH-1526).** The feed's own header (`SavedViews` / `feed-header-bar`) now carries Group + status chips (Needs you / Running / Idle / Failed) + agent-abbr chips, so operators filter and group where they are looking — not only from the top FloorControls bar. Source: `ui/settings/components/mission-control/SavedViewsBar.tsx`, `UnifiedAgentsPane.tsx`, `floor.css`.
- **Floor Group defaults to Outcome (ticket/PR/worktree) instead of Project (RUSH-1479).** Fleet-scale floors collapse agents under the deliverable they serve so the operator sees initiatives, not ~1,100 processes. Source: `ui/settings/components/mission-control/floorModel.ts` (`outcomeLabel`, `FloorGroupBy`), `FloorControls.tsx`, `UnifiedAgentsPane.tsx`.
- **The extension's parallel session stack is gone — live-session state now comes from the CLI (#741).**
  Activity, waiting-for-input, awaiting reason, and tokens/sec ride the
  `agents sessions --active --json` payload (`ActiveSession.activity` /
  `awaitingReason` / `tokPerSec`) instead of being re-derived from per-agent
  transcript-tail parsers; the Recent Sessions picker is backed by
  `agents sessions --json` (fixing the stale `~/.gemini/sessions` scan — the CLI
  scans the real `~/.gemini/tmp`); the machine-wide session watcher configures
  its roots from `agents sessions --roots --json`; and the agent registry
  (`BUILT_IN_AGENTS` launch commands, `.agents` config agent ids) derives from a
  CLI-registry snapshot validated against `apps/cli` source in tests — which
  also fixes antigravity launching a nonexistent `antigravity` binary instead of
  `agy`, and `.agents` files silently dropping newer agents (grok, droid, …).
  Source: `apps/factory/src/core/{session.activity,remoteSessions,agents,agents.cli,swarmifyConfig}.ts`,
  `apps/factory/src/vscode/{remoteSessions,terminals,watchdog,settings,sessions}.vscode.ts`,
  `apps/factory/src/monitor/{sessionParse,sessionWatcher}.ts`.
- **Internal: `foreman.vscode.ts` reuses the shared `humanElapsed` helper (#753).** Deleted the identical private `humanElapsedFromMs` copy and imported the exported `humanElapsed` from `core/foreman.digest.ts`. No behavior change. Source: `apps/factory/src/vscode/foreman.vscode.ts`.
- **Windows device dispatch no longer hardcodes `bash -lc`.** `dispatchToDevice` selects the remote shell from the device registry platform (PowerShell `-EncodedCommand` on windows; bash on POSIX), so Dispatch v2 works on win-mini. Source: `apps/factory/src/core/deviceDispatchShell.ts`, `apps/factory/src/vscode/settings.vscode.ts`. (RUSH-1481)

### Fixed

- **Factory watchdog logs now use the canonical cache path documented by AGENTS.** The
  watchdog bridge, watchdog tick writer, and Factory Floor log reader share one
  `WATCHDOG_LOG_PATH` at `~/.agents/.cache/logs/watchdog.log`, matching the
  post-restructure docs and CLI migration target. (RUSH-1516)
- **Factory Floor cards now use human session names instead of UUID slices (RUSH-1532).**
  Remote sessions preserve explicit labels separately from task topics, and the Floor
  card header prefers label, topic, branch, ticket, and worktree metadata before falling
  back to a generic agent title. Cloud single-agent rows now use their configured name
  or prompt line instead of `agent-019e30a2`-style identifiers.
- **NEEDS YOU precision — finished/stopped agents no longer masquerade as needing
  input (RUSH-1522).** Two gates tightened. (1) `derivePhase` now checks terminal
  statuses first: a `completed`/`stopped`/`failed` agent can no longer be lifted
  into the `waiting` phase by a stale `waitingForInput` flag — it lands in
  DONE/idle/FAILED where it belongs. (2) The prose trailing-"?" waiting heuristic
  now decays: past 30 minutes with no session writes (`PROSE_QUESTION_FRESH_MS`),
  a session that signed off with "anything else?" stops classifying as waiting —
  previously such sessions sat in NEEDS YOU indefinitely (the reported card was 13
  days stale). Structural signals are exempt: a genuinely pending
  `AskUserQuestion`/`ExitPlanMode` still lands in NEEDS YOU at any age. Source:
  `ui/settings/components/mission-control/floorModel.ts` (`derivePhase`),
  `src/core/session.activity.ts` (`detectWaitingForInput`),
  `src/core/remoteSessions.ts` (`enrichWithSessionContent`),
  `src/vscode/terminals.vscode.ts`.

### Added

- **Factory Floor cards now show session screenshots and attachments as previewable artifacts (RUSH-1524).**
  Session parsers carry structured attachment metadata from prompt image/document
  blocks through the CLI JSON, remote session bridge, VS Code webview resource
  roots, and Floor cards. Image attachments render as thumbnails; any attachment
  opens through the host preview bridge.
- **Factory Floor cards now surface plan artifacts for preview (RUSH-1525).**
  Session output, recent worktree files, and attachment refs are scanned for
  `.html` and `ref-*.md` plan files; matching cards show plan chips that open HTML
  plans externally and Markdown plans in the editor preview.
- **Project rollups — one glance answers "what's happening in this project".** The
  rail's Projects flyout rows now carry dim sub-counts (open backlog tickets and
  distinct open PRs) next to the live agent count, and each card in the Projects
  pane gains an activity line — "3 running · 1 waiting · 4 backlog · 2 PRs ·
  active 40m ago" (or "quiet") — all derived in one pass from the live feed and
  backlog the Floor already holds.
- **PR board — every open PR the floor's agents produced, in one actionable list.**
  A new PRs center tab aggregates the live feed's PR URLs and shows, per PR: CI
  state, review decision (approved / changes requested / review required), merge
  conflicts, a chip for the agent that owns it (jumps to its card), and a **Merge**
  button that appears only when the PR is open, not draft, approved, CI-green, and
  conflict-free. Rows are ranked for action: ready-to-merge first, then red CI /
  conflicts, then changes-requested. Merge runs plain `gh pr merge --rebase` (never
  `--admin` — branch protection stays in force); refusals surface inline on the row.
- **Recap — a work ledger for "what happened while I was away".** A new Recap center
  (clock button on the rail, Recap tab in the strip) lists finished sessions across the
  whole fleet, grouped by day, each with its task line, project · host · branch, ticket,
  a PR link, and the session's real duration and cost. Day headers roll up sessions,
  spend, and PRs (e.g. "Today — 12 sessions · $18.40 · 3 PRs"). No new bookkeeping: the
  CLI's `agents sessions` metrics (`durationMs`, `costUsd`, `tokenCount`) were already
  computed per session and are now carried through instead of dropped. Live sessions are
  excluded — the feed owns what's running, the ledger owns what finished.
- **The backlog now shows who is already working each ticket.** A ticket an agent
  carries gets an in-flight chip on its row (phase dot + agent abbr, `+N` when several
  are on it; hover for the full roster), and the ticket detail pane gains an **In
  flight** section — one row per worker with phase, host, and PR, each jumping to that
  agent's card. Dispatching onto a ticket that's already in flight is guarded: the
  button turns amber, reads "Dispatch anyway", and names the agent already on it, so a
  second agent is a deliberate choice instead of an accident.

### Changed

- **Plan-watch now reads from the CLI's canonical `session.plan` field instead of re-parsing
  raw JSONL.** `watchForPlan` previously read the session `.jsonl` file and re-implemented the
  `ExitPlanMode` scanner (`parsePlanFromClaudeJsonl`) — a duplicate of the CLI's session state
  engine. The CLI now carries `plan` on `SessionMeta` (surfaced via `agents sessions <id>
  --json`), so the extension polls the CLI directly and `parsePlanFromClaudeJsonl` is deleted.
  No behavior change for the Floor's plan-ready surface. (RUSH-1505)

- **The collapsed Floor rail's Projects and Hosts buttons are now flyout menus instead of
  three buttons that all expanded the sidebar.** Click Projects for the curated project
  list (live agent count + amber waiting count per project, plus any uncurated project
  that has agents running) and jump straight to that scope; click Hosts for the fleet
  roster with health dots and per-host counts. The Hosts button carries a red dot whenever
  any host is offline, a lime **Dispatch** button now sits at the top of the rail, and the
  `»` chevron is the single expand affordance. Active states are fixed across the board
  (Backlog lights when the backlog center is showing; a project/host scope lights its
  button), and the rail-vs-sidebar choice is remembered across reloads.

### Fixed

- **"Needs you" in the rail and sidebar now actually filters the feed.** It used to clear
  all filters — identical to "All agents" — despite the amber badge. It now toggles the
  same `needs` status chip the controls bar drives, and "All agents" clears it.

## [0.9.291] - 2026-07-09

### Fixed

- **NEEDS-YOU cards no longer show a doubled, contextless "Thinking…".** A paused/idle
  card rendered the live-activity fallback string `"Thinking..."` twice — once as the card
  body and again as the green now-line — because `resp` fell back to the live-activity
  string when the agent had no last message. `resp` is now strictly the agent's last real
  message (empty when there is none), and the now-line renders only while an agent is
  actively working (`running`/`stalled`), so a paused card that's waiting on you shows just
  its task, progress timeline, and reply box.

### Added

- **The NEEDS-YOU detail panel now shows why an agent is blocked, the task, and the real
  question with one-click answers.** A blocked card used to surface only a status word and
  a "Thinking…" line — you had to open the terminal to find out what it wanted. The
  decision block at the top of the right pane now renders a **why-blocked chip** (Question
  / Plan review / Permission — permission in red), the **original task** for context, and
  the **real question with its option chips**, sourced from the CLI's structured decision
  (`sessions --json` `question`) rather than a regex over prose. Extracted into
  `<AgentDecision>` so the preview harness renders the exact markup (`?view=decision`).
  (RUSH-1521, RUSH-1546)
- **Inline approve/deny for interactive prompts.** When an option maps to a select-list
  keystroke — a permission prompt (Approve=`1` / Deny=`esc`), a plan review, or an
  `AskUserQuestion` — clicking it now sends that **keystroke** through the existing
  terminal/tmux reply rail (the proven Ink text-then-CR and `tmux send-keys` paths)
  instead of a label the TUI would ignore, so you can unblock without opening the
  terminal. Cloud/team replies stay label-based (semantic-message APIs). (RUSH-453)

### Fixed

- **Cloud status + latest-activity now render identically across hosts.** The Electron app
  and the VS Code extension carried two divergent `mapCloudStatus` tables — the extension
  missed `error` / `in_progress` / `queued` and matched case-sensitively, the app missed
  `allocating` / `needs_review` — so the same cloud run could show a different status per
  host. Both now import one shared `mapCloudStatus` (`src/core/cloudStatus.ts`) whose
  case-insensitive switch is the union of the two tables. The standalone app's
  "latest activity" also sorted ISO timestamps lexically (wrong on mixed offsets); it now
  compares on `Date.getTime()`, matching the extension. (RUSH-1512)
- **The standalone Factory app now pauses its floor poll when the floor is hidden.** The
  Electron host handled `subscribeFloor` but dropped `unsubscribeFloor`, so its 5s poll —
  which shells out to read agent state and hit the cloud-runs API — kept running even when
  no floor was visible. It now stops on `unsubscribeFloor` and resumes on `subscribeFloor`,
  mirroring the VS Code host's `cleanupFloorWatchers` lifecycle. (RUSH-1509)

## [0.9.290] - 2026-07-08

### Added

- **Structured questions render on the card** — when an agent calls `AskUserQuestion`,
  the question text and its option labels now surface on the NEEDS-YOU card as clickable
  reply buttons. The data lived in the tool-call input all along; the card only read the
  agent's prose, so the question was invisible. Clicking an option delivers the answer
  back to the agent over its existing reply channel (terminal / tmux / cloud / team).
  (RUSH-453, RUSH-1521)

### Changed

- **Terminal detail pane now matches the headless/cloud panes** — the flat "Recent tools"
  list is replaced by the vertical progress timeline (oldest → now) plus a streaming
  "Latest" message rendered as markdown, so every agent's detail pane reads identically.
  Recent files span the full width. (RUSH-1519, RUSH-1546)

## [0.9.289] - 2026-07-08

### Fixed

- **0.9.288 failed to activate** — it was packaged without `node_modules`, so the
  extension host threw on `require()` of runtime deps (`ws`, `yaml`, MCP SDK, …) and
  no commands registered (`command 'agents.configure' not found`). Repackaged with
  dependencies included. The 0.9.288 card redesign is unchanged; this only restores
  the shipped dependencies.

## [0.9.288] - 2026-07-08

### Added

- **Readable agent cards on the Factory Floor.** Cards now lead with the agent's
  original **task** (not its last message), render **markdown** in message bodies,
  add a live **progress timeline** of recent tool calls plus a **streaming activity
  feed** of the agent's messages, keep the **todo checklist** from silently
  vanishing, and show a clean **worktree chip** instead of a raw `WT=/…/path`. The
  detail pane is reordered for legibility: Task → Progress timeline → Todos →
  Activity → PR/CI.

### Fixed

- **Shell (`SH`) tabs now load your full interactive shell environment.** Every
  tracked terminal — agent CLIs *and* bare shell tabs — carries `AGENT_TERMINAL_ID`,
  which rc files commonly use to take a minimal fast-path (skip oh-my-zsh, themes,
  plugins) for agent terminals no human types in. That mis-fired on the `SH` tab,
  which *is* an interactive shell you drive: it came up with a bare prompt, no theme,
  and missing aliases/tools. Factory now also exports **`AGENT_TERMINAL_KIND`**
  (`shell` for a bare shell tab, `agent` for an agent CLI terminal) so your rc file
  can tell them apart. Gate your fast-path on it, e.g. `zsh`:
  `if [[ -n "$AGENT_TERMINAL_ID" && "$AGENT_TERMINAL_KIND" != "shell" ]]; then …`.

## [0.9.286] - 2026-07-08

### Added

- **Factory Floor redesign — matches the approved prototype.** A cohesive pass over
  the whole dashboard:
  - **Icon rail** — compact left nav of icon buttons with count/needs badges
    (Agents · Needs · Backlog · Projects · Hosts); expands to the full text sidebar.
  - **Proper sub-tab strip** — the Floor's views (Agents / Backlog / Projects / Hosts)
    are now first-class tabs with count/needs badges, active-lime; Dispatch lives on the
    strip.
  - **One contextual controls bar** — the Group/Sort/filter controls swap to the active
    tab's set (agents Group/Sort vs backlog Group/Sort/LN/GH), so there's no more
    duplicated control bar. The old cluttered Status/Agent chip strip is gone — filtering
    lives in saved views + search.
  - **Double-click a task → its own closeable tab** — opens the full detail (rendered
    markdown, comments, images) with Dispatch right there; multiple task tabs at once.
  - **Human session labels** (`terminal-race-fix`, not `claude-596c4c07`) + a compact
    `<agent>·<id>` provenance chip; **project-link group headers** (`N agents` + Linear
    project pill).
  - **Detail-pane artifacts row** — the selected agent's PR / CI / spawned-team / created
    tickets as color-coded chips.
  - **Foreman corner FAB** — the voice orb is smaller and tucked into the corner.
  - **Grouped by project by default**, **checklist expanded by default** with the current
    step highlighted, **one-click PR link**, **created-ticket / spawned-team chips** on
    cards (backed by session scanning).

### Fixed

- **Markdown now renders in the ticket/task detail** instead of showing raw `##` /
  code-fences / `**bold**` (reuses the shared `renderTodoDescription` renderer).

## [0.9.284] - 2026-07-07

### Added

- **Factory Floor redesign — the card now shows the agent's outputs at a glance.**
  A cohesive pass over the live feed:
  - **Checklist expanded by default** on each card (still collapsible), with the
    current step highlighted so progress reads without a click.
  - **Feed grouped by project by default** (NEEDS YOU stays pinned above the groups).
  - **One-click PR link** — the `PR #N` pill is now a real link to the pull request.
  - **One unified search** — the TopBar center is the single live-feed filter; the
    duplicate search box in the Floor controls bar is gone (⌘K still opens the palette).
  - **Artifact chips** — cards surface the tracker refs the agent *created* (Linear
    `create_issue` / `gh issue create`) and any team it *spawned* (`agents teams
    create/add`), distinct from the injected/worked-on ticket. Backed by new session
    scanning (`createdTickets` / `spawnedTeam` on both the indexed scan and live
    session state).

### Fixed

- **Editor "Send to Agent" (slash-command + keyboard shortcut) silently did nothing.** The markdown editor webview may call VS Code's one-shot `acquireVsCodeApi()` only once per load, but `App.tsx` consumed it at startup while the Tiptap `KeyboardShortcuts` (`Mod-Shift-a` / `Mod-Shift-i`) and `SlashCommands` ("Send to Agent" / "Ask Agent") extensions each re-called `acquireVsCodeApi()` on use — a second acquisition that throws / yields `undefined`, so their `if (vscode)` guard fell through and the `postMessage` never fired. All four call sites plus `App.tsx` now share a single cached handle via a new `ui/editor/vscodeApi.ts` (`getVsCodeApi()`), acquired at most once. Regression test (`vscodeApi.test.ts`) simulates the single-acquire contract. Source: `apps/factory/ui/editor/vscodeApi.ts`, `App.tsx`, `extensions/KeyboardShortcuts.ts`, `extensions/SlashCommands.ts`.

## [0.9.283] - 2026-07-07

### Fixed

- **GitHub links pointed at a retired repo.** `package.json` `repository`, the
  settings "Open GitHub" action, and the Guide tab's "Learn More" link now all point
  to `github.com/phnx-labs/agents-cli` (`apps/factory`). Publish identity — publisher
  `swarmify`, name `swarm-ext`, appId — is unchanged.
- **Factory Floor feed showed identical, contextless cards for co-located sessions.**
  Ported the swarmify/extension feed fixes: fan-out remote-session enrichment now
  attributes each row to the correct device (`machine`), surfaces the worktree slug,
  live preview, structured ticket id, and real branch, and caches `startedAtMs` by
  PID so a terminal's start time no longer drifts to `Date.now()` on every republish.
  Consolidated the duplicated feed model into a single `@shared` implementation with
  a `MISSING_EXPORT` build-time drift guard.

### Added

- **tmux terminals by default** (`agents.terminalMode: auto | tmux | native`) with each
  agent terminal publishing its tmux pane (`%N`) and editor-tab index, surfaced as the
  pane handle and "viewing in <tab>" on Factory Floor cards. Gives same-cwd agents
  distinct, addressable identities.
- **tmux pane border now shows the live session label.** The border was seeded once with
  the bare agent code (e.g. `0: CC`) and never updated. It now tracks the same auto-label
  as the editor tab — the moment the session topic resolves (auto-label poller / focus
  fetch / manual rename), the border re-renders to `0: CC - <topic>` on the shared socket,
  even when the terminal isn't focused. This matters most when a session is reattached
  from a plain terminal outside the editor, where the border is the only label surface.
