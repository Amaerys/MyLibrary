# MyLibrary (was Sudachi): repair guide

## 1. What it is
The owner's media logger: books, comics and manga, games, anime, films, series, albums. It answers "what tonight?" around the owner's shifts, keeps a shelf with one-tap progress, a backlog, the owner's own S to F tiers and a year in review. Live at https://mylibrary.citrusgrove.dev/ (repo Amaerys/MyLibrary). Split from Citrus Maxima on 16/11/2026, the last of the split. The old id `sudachi` stays in storage keys, the Drive tag, `app` fields and `?from=` links, because the owner's data is found by it. In these notes and in the code Mandarin = Opus, Clementine = Sudachi (people), Calamansi = Broom, Bergamot = the old journal. Beware: the app called Sudachi today is the people app, not this one.

## 2. Map of the code
Plain ES modules in `docs/`, no build step, no dependencies.
- `docs/index.html`: the shell, look applied before first paint, viewport (`interactive-widget` keeps sheets above the keyboard). `docs/css/app.css`: everything visual; newest rules at the end.
- `docs/js/app.js`: start, tabs, sheets, search, sync loop, backups, Settings, deep links (`?do=`), `VERSION`.
- `media.js`: records and every rule about them (add, `logProgress`, finish, tidy, German, book club, imports). Pure. `tiers.js`: the S to F scale. `picks.js`: what fits today or tonight. `day.js`, `roster.js`: shifts from Opus. `german.js`: the Deutsch tab, its card on Today and the weekly strip; `german-picks.js` (pure): level, what suits, why; `german-list.js`: the checked titles (`CHECKED` = when; every entry says level, voice or text, why, and where with cost and region: `any`, `sa` checked in Saudi Arabia, `dach` only there). Loaded only when needed.
- `icons.js`: every sign in the app, drawn, and nowhere an emoji (the owner's rule). In any text ⟦name⟧ becomes the drawing (`h()` in `util.js`); labels, `<select>` and pictures get the words only. The pictures are `seventies.js` ("Seventies print", made by the art script for all his apps: replace the file, don't edit it); `ART` holds only the plain controls it leaves out. `tools/check-imports.mjs` fails on an emoji or an unknown name.
- `lists.js` (pure): own lists, saved views, filtering, groups. `quick.js`: the quick menu (⋯, hold, right click, swipe left; swipe right = next step), many titles at once. `search-ui.js`: one box that finds in the library and adds from every catalogue. `nav.js`: arrows, `m`, controller. `home-ui.js`: the blocks of Today, their order, folded or off, and the extra ones. `take.js` (pure): what was typed in Citrus, and what friends recommended in chats (Sudachi's `outbox.json`, `src: 'clementine'`); a friend's name never goes into `status.json`.
- `today-ui.js` (Today, the + menu), `item-ui.js` (title sheet, `stepOn`, `whereSheet`, finish, add, edit), `library-ui.js`, `backlog-ui.js`, `review-ui.js` with `review.js`, `import-ui.js`, `board.js` (the column on screens of 1600 px and up), `ui.js`, `bits.js`.
- `store.js` (state, clean-up, merge), `devstore.js` (IndexedDB, two slots), `cloudparts.js` (the split on Drive), `google.js` (sign-in and Drive), `hub.js` (what Citrus reads), `migrate.js` (once, from Citrus).
- `catalog.js`, `covers.js` (look-ups), `relay.js` (Steam and MyAnimeList through the owner's Apps Script; script text in `RELAY_SCRIPT`), `share.js` (links shared to the app).
- `docs/sw.js`: offline copy. `test/`: made-up data in `fixture.mjs`, a pretend Google in `fake-google.mjs`.

## 3. Run, test, release
- Look at it: `cd docs && python3 -m http.server 8080`, open http://localhost:8080/.
- Test: `bash test/all.sh`. It must pass before every release. Browser tests need Playwright (path at the top of `test/helpers.mjs`), pin the clock (`page.clock.install`) and run in Asia/Riyadh. `test/taps.mjs` guards the short paths, `test/cloud.mjs` breaks sync on purpose: keep it green.
- No browser at hand? Push a work branch and open `https://mylibrary.citrusgrove.dev/lab?ref=<commit>&w=390&h=830&seed=month&at=2026-12-23T21:30&run=basics` in any browser (`/lab`, not `/lab.html`). It runs that commit in a sandboxed frame with made-up titles and storage of its own, and prints the checks in `test/lab/basics.js`. Also `run=quick` (menus, lists, views, order, search), `run=home` (Today, moods, Citrus), `run=show&view=<name in show.js>` (a screen to look at), several at once with commas (`size=390x830,1280x800`), `view=quiet` (failures only), `net=on`, other sizes (1280x800 Deck, 800x1280 tablet, 1920x900). `test/sudachi.mjs`, `v19.mjs` and `german.mjs` need Node only.
- Release: raise `VERSION` in `docs/js/app.js` and `version` in `package.json`, run `sh scripts-bump.sh` after the very last edit (writes every file with its SHA-256 into `docs/sw.js` and the release's name into `docs/index.html`; a device takes a release only when every file matches, so a forgotten bump means nobody gets it), commit, push to main. Cloudflare Workers Builds deploys every push to main (Worker `mylibrary`, `wrangler.jsonc`).
- Check: on GitHub open the latest commit and look for the "Workers Builds" check; then Settings in the app shows the version.
- Go back: Cloudflare > the Worker > Deployments > Rollback, or `git revert` and push.
- Seminal upgrades also go in the App Building Master Log (skill: app-master-log). Product decisions live in the Citrus Maxima project: `claude/sudachi-plan.md`, `claude/sudachi-handoff.md`.

## 4. Data
- Device: localStorage `sudachi.state.v1` (small libraries; `sudachi.state.inIdb` set means it lives only in IndexedDB), `sudachi.state.v1.bak`, `sudachi.state.corrupt.<time>`, `sudachi.preRestore`. IndexedDB `sudachi`, two slots written in turn. Others: `sudachi.dirty` (not on Drive yet), `sudachi.shifts`, `sudachi.hub`, `sudachi.ui`, `sudachi.libview`, `sudachi.addkind`, `sudachi.google*` and `sudachi.drive.*`.
- Drive: the folder tagged `appProperties.citrusApp = sudachi`: `state.json` (settings, goals, deletions, edit times) and `media-00.json` to `media-15.json` (titles). Every file carries a revision (`rev`) and a fingerprint (`h`); only changed parts travel. A single old `state.json` is still read. `backups/` keeps the newest 14 days, and a copy before risky steps.
- A title: `{id, kind, title, orig, en, status: planned|doing|done|paused|dropped, score 0 to 10 in halves, auto, srcRating, srcScale, flags, progress, total, log: [{d, n, m}], plays, quotes, review, reviewOn, lang, deOn (German counts only from that day: seen before in another language), clubOn, triage, startedAt, finishedAt, src, extId, at}`. `at` is the edit time that decides merges.
- One owner per kind of data: all media here. Read, never written: Opus `shifts.json`, Citrus `plan.json` (`goals.aims`; a media goal can link to one) and once Citrus `state.json`.
- Own lists `lists` {id, title, art, ranked, items: [media ids]}, saved views `views` {id, title, art, f: filters} and `taken` (`cx-<id>`: each thing from Citrus, once: done, ask or no) are record maps of their own, so an older copy keeps and merges them without knowing them. `settings.cards` = size, line under the title, shape; `settings.home` = {order, fold, off}. On the device only: `sudachi.libview`, `sudachi.search`, `sudachi.today` (what is folded open), `sudachi.pick` (tonight's time, mood, "not tonight"; gone at 4 in the morning).
- Chosen titles: one file (`format: citrus-picks`, `chosen.js`; + > Import lists > Titles you chose). Its ids are fixed, so the same file twice changes nothing. A title can carry `from` (who recommended it), `hint` (a remark) and `check` (one tap clears it): shown in the title, never in what Citrus reads.
- From Citrus: `outbox.json` in its folder (contract 1), items with `to: 'sudachi'` and type progress, finish or add. `status.json` › `extra.outbox` answers with what was taken. An unclear title is never guessed: it waits under Needs you. The same item by link (`?do=take&from=citrus#item=`) goes in without a tap only when Citrus's own file has shown that id; a link can come from anyone.
- German level: `settings.deLevel` ('' = follow Yuzu, else A1). Yuzu's level is read from its `status.json` › `extra.levels` (Yuzu 2.7 and later): of the German decks played in order, the one with most lines started; `current` is the level. Titles hidden from the list are `meta.dismissed` `de:<id>`. On the device only: `sudachi.german` (chips), `sudachi.german.covers`.
- Settings that an older copy does not know survive a merge as whole keys of `settings`; keys inside `settings.custom` do not. So a new choice gets its own key. `OLD=<folder of an older version> node test/german.mjs` runs that version's own merge against this one.
- Citrus reads `status.json` (contract 2: summary, next, metrics, dates, actions, `drive.byTag`, `extra`) and `journal.json` (notes and kept quotes). `german-minutes` is today's minutes, `extra.german` = {today, week, days: last 14}; Citrus counts it as study. `?do=open&id=` opens a title.

## 5. Never change
- The id `sudachi` anywhere, the storage keys, the folder tag, `PARTS` = 16 and its hash, the contract field names, the Google client id in `store.js`, and the return address (`https://mylibrary.citrusgrove.dev/`, listed at Google as an origin and as a redirect address).
- Folders are found by tag, never by path. Never rename or move a folder (Citrus does), never write into another app's folder.
- `status.json` holds titles and counts only, never notes, reviews or quotes. Tests check it.
- A score the owner sets is never overwritten. Imported ratings stay raw (`srcRating`, `srcScale`) and are converted by percentile (`auto: true`).
- Every delete, bulk change and one-tap log has Undo (`undoToast(text, before)`: Undo in the message, Ctrl+Z, and at the top of the + menu; the last 30 steps; `store.rollback` takes back only what that step changed, on every device).
- The repo is public: no real titles from the owner's lists, names or notes. `test/data/` is git-ignored. The Steam key lives only in the Apps Script's properties.
- UI: plain English, dd/mm/yyyy, the week starts on Sunday. No daily limits, nothing that nags. The owner works 12-hour shifts, days and nights.

## 6. Known traps
- `makeRecord` in `media.js` rebuilds a title from known fields: a new field not added there is silently lost.
- Never ask Google silently (`prompt=none`) from a tap: that was the sign-in that ended in nothing. Never pop up a Google window: phones lose its answer.
- An edit made just before closing must outlive the page: that is `sudachi.dirty`, cleared only after a save lands.
- Updates (`sw.js`, `updates.js`, the guard script in `index.html`; the same in all his apps): the app starts from the device; a new release is fetched whole in the background, then let in when nothing was touched, when the app goes away, or on Refresh. Clean-up touches only caches named `sudachi-…`, never the fonts, `localStorage` or IndexedDB (`test/sw.mjs`, `test/updates.mjs`). `startUpdates()` waits for Google's answer (`coming.finally`).
- Cloudflare redirects /index.html to /. The service worker, manifest and shortcuts use `./` only: a cached redirect breaks opening offline (`test/cloudflare.mjs`).
- On a weak signal each file used to wait 2.5 s in turn, one import level after another, about 10 s to start. `weakUntil` in `docs/sw.js` makes the first wait the only one.
- Three or more untouched shelf titles are one "Tidy up", never one question per title (`SWEEP`). One step back must take the minutes out of the week too (`stepBack`).
- After 17:00 `picks.js evening` fits the pick to what is left before bed when tomorrow has a shift. Book club pages per day use `dayWeight` (shift day half, day off one and a half). A German page or chapter counts double time; albums never count as German; `lang: 'other'` is the owner's "no" and beats the title.
- A sheet opened by a tap does not focus a field on touch screens. Sheets that exist to type call `focus()` themselves, inside the tap, or the phone keeps its keyboard down.
- A closing sheet swallows taps for 280 ms (double-tap guard): tests must wait.
- A mass delete coming from another device (25 titles or a fifth) leaves a copy on Drive and asks at once: bring them back, or keep them removed.
- Shared with the family, the same in every app (change it everywhere or nowhere): `docs/js/quiet.js` and the one-line script at the top of `index.html` that hands Google's answer to it. Without that line MyLibrary would start a second time inside the hidden frame. `test/quiet.mjs`.
- The one backup in Citrus: `checkBackup` takes MyLibrary's part out of a file of `kind: 'family-backup'`, and `?do=restore&file=<Drive id>` opens the usual preview with it. Citrus's `test/family.mjs` runs that against this repo. A collection added to `RECORD_MAPS` in `store.js` must also be in `MAPS` in `backup-check.js`, or a restore loses it.
- `status.json` › `extra.months` (`buildMonths` in `hub.js`): plain counts per month for the year page in Citrus. No names, no notes.

## 7. If X breaks, look at Y
- Won't sync: Settings > Your data says why; then `refreshAllInner` in `app.js`, `loadRemoteState` in `google.js`. It retries after 30 s, 2, 5, 15 min; one tab syncs at a time (lock `sudachi-drive`).
- Asks for Google again: `docs/js/quiet.js`, the same file in every Citrus app (its first lines explain it). One sign-in on yuzu.citrusgrove.dev/api/google/suite counts for all the apps and renews itself; when that service is away, each app signs in alone, for an hour at a time. A tap on Sign in (the pill at the top, where the round arrow was) goes to Google and back in the same window; every failure is one plain sentence. Settings > Diagnostics shows the last sign-in event.
- Shows an old version: was `scripts-bump.sh` run, did the Workers build pass? Then close and reopen the app.
- White screen: a broken screen shows a card with the error; a fully white page is a module that failed to load (`node tools/check-imports.mjs`).
- Lost titles: Settings > Daily backups (Drive), Undo restore, `sudachi.state.v1.bak`, `sudachi.state.corrupt.*`, files renamed `*.damaged-*` in the Drive folder.
- Nothing in Citrus: `publish()` in `app.js`, `hub.js`; is the folder tagged? Settings > Check Drive.
- No shifts: Opus must have written `shifts.json`; `roster.js`, `sudachi.shifts`.

## Changes
- 1.16.1 (23/12/2026): the sign-out button says that it signs out of every app.
- 1.16.0 (23/12/2026): updates taken whole or not at all; recommendations from Sudachi; the Seventies print drawings.
- 1.15.0 (23/12/2026): takes one file of chosen titles, with who recommended each; a remark and "to check" on a title.
- 1.14.1 (23/12/2026): the shared Google sign-in; signed out, the button at the top says Sign in.
- 1.14.0 (23/12/2026): the home screen is arranged by hand (order, fold, take off, extra blocks, own lists); own lists and saved views; look of the cards; quick menu on every title, holds and swipes, many titles at once; one box to find and add; how long and what mood for the pick, "not tonight"; takes progress, finished and new titles typed in Citrus; arrows and controller; drawn signs, no emojis.
- 1.13.0 (23/12/2026): Deutsch tab (German titles by level, close to what is rated highly); Undo everywhere; Today follows the order chosen in Customise for every block; "Needs you" no longer disappears after a title is finished without a tier; tabs keep their scroll place (tap the tab again for its top); the Library search also finds genre and year; Backlog starts with titles, Steam games are sorted one at a time in a sheet.
- 1.11.0 (23/12/2026): tap "p. 120 / 340" to type where you are; Add a title opens ready to type and remembers the kind; the shelf's buttons fit above the tabs on a phone; Enter saves; sheets stay above the keyboard; faster start on a weak signal.
- 1.10.0 (23/12/2026): notes and quotes go to `journal.json` for the journal in Citrus.
- 1.9.0 (23/12/2026): real first screen, one tidy-up, evening picks, German as study time, book club dates.
- 1.12.0 (23/12/2026): covers come by themselves again: AniList, then Kitsu and MyAnimeList (Tenrai; Jikan closed on 01/10/2026) when it does not answer, many titles per question, what is on the screen first. `covers.js`: `findCover` gives `{ url, sure }`; only a sure "nobody has one" writes `coverTried` (30 days; marks before 24/12/2026 are ignored; `KEEP_STICKER` = the user chose the sticker). `M.saveCovers` moves `at` by 1, never to now, so a cover never beats a real edit in a merge nor moves "Recent". A saved picture that is gone is looked up again. The Library's, Backlog's and Review's filters stay after a refresh (`keptView` in bits.js). Test: test/covers.mjs.
- 1.12.2: `h('textarea', { value })` sets the text (a saved note used to open as an empty box).
