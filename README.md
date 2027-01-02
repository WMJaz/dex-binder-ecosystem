# Dexbinder

A personal cert-lookup style app for ungraded Pokémon cards.

- `dexbinder-frontend/` the app's source (React + Vite), built into `docs/index.html`
- `docs/index.html` the Dex-Binder App (https://wmjaz.github.io/dex-binder-ecosystem/), a single page served by
  GitHub Pages: My Binder, My Dex, the Slab Label Maker, card prices (PriceCharting, TCGplayer and Cardmarket,
  via TCGdex), backups and a Trainer name. Everything is saved only in the browser (localStorage), no server.
  - My Binder: binders of type Collection or For Sale (a price per card, only in that binder), a lock that
    freezes a binder, sort and filter (card type, Pokémon type, language, rarity, 2+ copies), and sharing.
    The price boxes' `SaveButton` (`ForSale.jsx`): a greyed check while nothing changed, Save (or Remove for an
    emptied saved price) once it has, and a check that draws itself (`.save-check` in `theme.css`) after saving
  - Share as pictures (`pictures.js`): each card's print as a pill in the app's badge colors (`versionBadge`), at the
    bottom of the card on the Cards pictures and beside the name on the Price list; none when the version isn't set
  - Backups are checked as they are read (V 1.14.20, `backup.js`): a card's link only PriceCharting or Collectr, pictures
    only the card database's. Adding someone else's (another Trainer name, `withoutTheirLinks`) never changes this
    device's links, Collectr pages or noted prices. Replace, or the same Trainer name, is your own backup.
  - Opening fast with thousands of cards (V 1.14.19): the hidden print sheet is drawn while the browser is idle and
    finished before any print (`usePrintSheet` in `App.jsx`), and `copiesOf` in `collection.js` looks cards up in an index.
  - Favorites and Wishlist (`collection.js`: `fav` on a card, the `wish` list): two fixed binders after All
    collection, which can't be renamed or deleted. Favorite (★, the card window's button) puts a card you have first
    in every binder that holds it, whatever the sort. The Wishlist (♡) holds cards you don't have, with the version
    wanted ("" any): Add to Wishlist in Find card, Advance Finder, and on missing cards in My Dex. A wish leaves by
    itself once you add that card (that version, or any when the wish is for any). Wishes show greyed at the end of
    All collection and on My Dex's missing cards, and count in no totals. Advance Finder's results carry both markers too. Both markers are a small icon in the card
    picture's bottom-right corner (price top-left, copies top-right, version bottom-left). Kept in backups; shared
    links carry your Favorite markers (`f`), and the Wishlist can be shared too (`w`)
  - Sharing a binder: a view-only link (the binder travels inside the link after `#view=`, a snapshot; no server;
    the page, `SharedView` in `Share.jsx`, keeps the binder's card, a search and Sort and filter in a panel fixed at
    the top and the Shared/Made with line at the bottom, with a light/dark button; the choices last for the visit),
    a QR code for it, and pictures to post (`pictures.js`, drawn in the browser)
  - My Dex: sets newest first under era headings, with sort and filter, and All / Have / Missing inside a set,
    and an optional master set count (versions); the set list and each set's page show its full release date (kept on the device
    once fetched, so it shows offline too)
  - Card versions (`versions.js`, `VersionPicker.jsx`): each card you have can be a version (Normal, Holo, Reverse holo,
    stamped, jumbo… from TCGdex's list, extra ones like Prize Pack, or typed), each its own entry with its own
    copies; prices, PriceCharting pages and labels follow the version
  - Advance Finder: search every card with detailed filters (TCGdex online), or offline in a downloaded card
    database. The databases (`docs/finder/en.json`, `ja.json`, `manifest.json`) are built from TCGdex by
    `tools/finder-db.mjs`, run weekly by `.github/workflows/finder-db.yml` (only new or recent sets are asked again).
    The same job writes `docs/finder/set-codes.json`, the official set codes ("SCR") of English sets, so new sets'
    codes reach the app without a build (`setcodes.js`; every search reads "SCR 111", labels can show the code).
    Each English card row also keeps whether it is Standard or Expanded legal, from TCGdex, refreshed every week.
    It also writes one small file per set (`docs/finder/sets/<lang>/<setId>.json`, by `tools/set-files.mjs`):
    each card's rarity, illustrator, regulation mark and legality, so cards never opened still show them
  - What's new and Release notes (`releases.js`, `WhatsNew.jsx`): `releases.js` holds every version's short bulleted
    notes, newest first (the first must be the version in `version.json`; edit the words freely). What's new shows them
    once, the first time the app opens on a new version (`dexSeenVersion`); a brand-new user gets the welcome tour
    instead. Side menu › Release notes lists every version from V 1.0.0
  - Versions: W.Y.Z. Z for small updates and fixes, Y for major changes and new modules, W for a big overhaul
  - Where to find (`where.js`, `WhereToFind.jsx`): a tab in the card window and in Find card's details (second, after
    Details; on a computer a tab on the left side). The card's booster packs (TCGdex), then every deck, box or
    collection, promo and Prize Pack that held the same card in any version, newest first in each kind, each opening
    its Bulbapedia page. The app reads the lists from its own site (`docs/where/index.json`), keeps them on the device
    (IndexedDB) and looks for a newer file once a day. Cards match by set name and number; the same card is the same
    name for Trainers and Energy, the same name and attacks for Pokémon (TCGdex). Bulbapedia is credited under the
    list (CC BY-NC-SA); product names, kinds and dates only, no product photos (Bulbapedia's image server refuses
    other sites). Pictures (`ProductArt.jsx`): a product named after a Pokémon shows that card's TCGdex picture (the
    lists note the named card from the product's own card list, `featureOf` in `bulbapedia.js`); every other product
    gets an original drawing of its kind (pack, deck box, collection box, tin, blister, promo, Prize Pack).
  - Making the Where to find lists: Bulbapedia shows a human check to servers (GitHub's) and to background requests
    from some phones, so the lists aren't made by a GitHub job or in the app. On a computer Bulbapedia lets in (not a
    server), run `node tools/where-update.mjs` from the repo root (behind a proxy, with `NODE_USE_ENV_PROXY=1`). It
    reads Bulbapedia with `bulbapedia.js` (about 15 seconds), checks the lists look complete (`wherecheck.js`: enough
    products and cards, not far fewer than last time) and saves `docs/where/index.json`; commit and push it.
  - Update status (`UPDATES.md`, `docs/updates.json`, written only by `node tools/updates.mjs`): every data list, how it
    updates (automatic, by hand, live), its schedule, status and last date, and a log. `check` looks at everything
    (the weekly jobs' runs on GitHub, new or removed products on Bulbapedia, Japanese sets in the card database with no
    English name, cards waiting for TCGdex pictures) and writes both files; `log <item> "<text>"` adds a line after an
    update.
  - Debug mode (`DebugWindow.jsx`, `SideMenu.jsx`): tap the version number in the side menu five times. The version
    line says Debug, and a Debug mode item appears in Settings, under Install, with two switches (`scandebug.js`, kept in the browser,
    counted only while debug mode is on): Scanner report (`dexDebugReport`, on unless turned off: the report above scan
    results) and Always shiny (`dexDebugShiny`: the Dark mode switch is always shiny, sparkle on every flip; the real
    roll is still kept), then the update status from `docs/updates.json`, view only (the weekly jobs' dates from their
    own files).
  - Blurry previews (`previews.js`, `BlurPreview.jsx`): while a card picture loads, a soft picture of it shows in its
    place and the real one fades in over it (offline, a picture not kept yet keeps its preview). Each is a ThumbHash
    of about 21 bytes, made ahead of time for every card with a TCGdex picture (about 24,300, English and Japanese,
    every era) by `tools/previews.mjs`, run after the scanner list by `.github/workflows/scan-index.yml` (only cards
    without one yet; `docs/previews/build.json` says what the last run added and couldn't). The app downloads
    `docs/previews/all.json` (about 0.7 MB) once and keeps it (IndexedDB, `dexPreviews`); once a day it compares
    `manifest.json` and downloads only the changed sets (`sets/<lang>/<setId>.json`). Used by every card grid
    (`CardImage`), Find card (`CardPicture`) and the small pictures in lists (`PreviewBehind`). Set logos and symbols
    have previews too (`docs/previews/logos.json`, about 16 KB, see-through parts kept; English only, as TCGdex has no
    Japanese logos), shown by `LogoImage` in `SetArt.jsx` (My Dex, a set's page, a card's Set line, Where to find);
    the logo itself is shown unchanged once loaded
  - Dark mode switch (`ThemeSwitch.jsx`, styles in `theme.css`): the Dark mode row in Settings is a switch (role
    switch, the whole row). Its picture: a violet sun on a lilac sky that slides across and becomes a red moon on a
    charcoal sky with yellow stars; colors and simple shapes only. The switch moves first (translate and scale
    only); `applyTheme` changes the page after it (0.6 s): the new colors grow as a circle from the switch (View
    Transitions, `REVEAL_MS`); the page's own color fades are off meanwhile (`.theme-switching`), as
    the new page under the circle is live. Bars stuck to the top (`data-vt`: the shared page's binder
    card, the app header), when nothing covers them, get their own layer for the change (Android Chrome drew them under
    the address bar in the page's picture when scrolled); reduce motion: at once. Shiny (`SHINY`, 1 in 5 flips): a blue sun (shiny Espeon's eye) on green or a golden moon with
    blue stars, a sparkle burst and a star mark beside the label; kept in `dexThemeShiny` until the next flip
  - Sound (`sound.js`): a shiny flip plays a short sparkle sound (`sparkle.mp3`, made for the app, built into the page)
    with the sparkle. The Sound switch in the Debug mode window turns it off (`dexSound` = "0"; stays as set
    after debug mode is off); on by default
  - Pick from My collection (`Picker.jsx`, `CollectionPicker`): one window for a binder's My collection button,
    Price Compare and a label's From My collection button. One list, no headings: Favorites first, then your cards
    newest first, then your Wishlist; cards already there dimmed with a tag. Empty states use `EmptyState` (`EmptyState.jsx`) with
    `EmptyBinderIcon` (`icons.jsx`; also for every search that finds nothing: My Binder, My Dex, Advance Finder, Find
    card, the scanner, shared binders; the label Preview tab uses the slab icon): no cards (Find a card, `onFind`), no match (Clear search), and a line when all are already there. A binder takes Wishlist cards as wanted cards
    (`binder.wants`: wish ids, kept apart from `binder.cards`; `settleWants` in `collection.js`, run on every change
    in `App.jsx`: a want answered by a card becomes that card in the binder, a wish taken off leaves the binder).
    Wanted cards show greyed at the end of the binder, uncounted, and in a shared link's Wanted section (`a`)
  - Slab Label Maker labels (`LabelEditor.jsx`): Find card fills a label from the card database; the icon button beside it
    (`CollectionPicker` in `Picker.jsx`, `labelFromCard` in `collection.js`) fills it from a card in your collection, offline too.
  - Fixing a wrong PriceCharting page (V 1.11.10): one way everywhere, where the card lives. The label's own link box;
    "Wrong card? Fix it" in the card window, in Find card's PriceCharting tab and in Price Compare (tab and card
    window), all with `FixLink` (`Collection.jsx`), saved at once and remembered per card and version
    (`setChartingFix`); the card added from Find card gets the fixed page. Find card has no paste box any more.
    The panel shows "Link to PriceCharting" (Default, the page `madeURL`/`defaultLink` make, or ✎ Modified), Save is
    `SaveButton` (`SaveButton.jsx`, shared with the price boxes), and "Use default page" (`clearChartingFix`; App's
    `resetLink` sends your copies in My Collection and Price Compare back too; labels stay).
  - PriceCharting tab (V 1.12.5, `PricePanel` in `PricePage.jsx`): PriceCharting's pages refuse to be shown inside
    other sites (the frame shows "refused to connect"), so there is no frame any more. Find card, the card window and
    Price Compare show the card, its PriceCharting address, Go to PriceCharting (outline button, opens the browser)
    and, first, "Your PriceCharting prices": one US dollar price per grade (Ungraded, PSA 10 … PSA 1) that you read
    there, with the day noted; the price in the picked currency big, the dollars small, and a note ("for easy
    reference only…") once there are some. Manage prices (V 1.12.6) edits every grade at once: a tab per grade with its
    price, a box with an icon-only Clear (HoldButton: tap asks, hold clears; applied on Save), Cancel | Save
    (SaveButton's check) and Clear all prices (tap asks, hold clears at once, Undo). Shared binder links carry them
    (`p` in share.js); the viewer sees "<Trainer>'s PriceCharting prices", read-only, in their own currency.
    The link sits in `LinkBox` (PricePage.jsx), the same box Fix it uses: "Link to PriceCharting" with Default or
    ✎ Modified. Fix it's Use default page is a HoldButton: a tap asks (ConfirmDialog), holding resets at once. Kept per card and version in `dexPcPrices` (`pcprices.js`)
    and in backups (`pcPrices`; Add keeps the newer price of a grade, Replace takes the file's, older backups leave
    them as they are). (The "Under Construction" tab of V 1.12.5–1.12.6 was removed in V 1.12.7.) The Slab Label Maker's link box
    has an icon-only Check link button that opens the link typed.
  - Fold handle (V 1.12.7, `Fold.jsx`, phones only): a handle on the line under the top part of the card window and
    Find card folds it (`FoldRows`, a grid-rows transition) and the bottom buttons shrink into one row (`FoldBar`:
    buttons placed absolutely, gliding; `Shrink` words keep the full names). The card window also folds by itself on
    the price tabs and opens on Details / Where to find, until you tap the handle in that window (then it stays as you
    left it; the next window starts fresh); its picture glides into the title bar (a moving copy measured
    with the transitions' end) with a ×copies badge. Find card folds only by the handle; Back to results becomes a small
    arrow. Computers never fold.
  - QR code link (V 1.12.7, `QrLink.jsx`): a label made from a card (it has `cardId`) gets a combo box instead of the
    PriceCharting field. Its arrow lists the card's PriceCharting page (your fix, else the page it started with, kept in
    `pcLink`, else the made one) and its Collectr page (`useCollectr`: fix, product number, else search); you can also
    type your own link. `qrLink()` in label.js makes the QR code: PriceCharting and Collectr pages made short, any web
    link for such labels; a label typed by hand still takes only PriceCharting links.
    Find card's label preview (label mode) has PriceCharting | Collectr tabs to see either QR code (view only).
  - Auto scan switch (V 1.12.8, `Scanner.jsx`): a pill on the camera (Ready · Auto · Tips) turns the automatic
    outline-following and scanning on or off; off, only the guide frame shows (no scan line) and Capture Now scans.
    Kept in `dexAutoScan` ("0" = off) for every scanner.
  - Swipe between tabs (V 1.12.7, `Swipe.jsx`, phones only): in the card window and Find card, a sideways swipe on
    the content (parts marked `data-swipe-move`) goes to the next or previous tab. It follows the finger (touch
    events; the next tab's name shows in the gap), slides back before a quarter of the width unless flicked, and
    skips the screen's edges, sideways-scrolling rows, fields and frames. A swipe onto a price tab counts as a tap
    for the smart fold. Also (each its own root, filling at least the screen's height): the Slab Label Maker's
    Edit | Preview, Find card's English | Japanese | Scan (its results) and Price Compare's shops (its list). A finger
    held still first (holding to drag a label) is not a swipe; label grips are `data-noswipe`.
  - Collectr tab (V 1.12.7, `CollectrTab.jsx`, `collectr.js`, `FramePage.jsx`): Collectr's own page of the card in a
    frame, as the PriceCharting tab worked until V 1.12.5. Collectr's product number is TCGplayer's, which TCGdex gives
    per version (`tcgplayerNumber`), so the page is app.getcollectr.com/explore/product/<number>; a card without one
    gets its matched page (V 1.12.9, `matchedPage`: `docs/collectr/<lang>/<set>.json`, made each Monday by
    `tools/collectr-ids.mjs` from TCGCSV; Japanese sets only from Hot Air Arena on, as Collectr uses its own numbers
    for older ones), else Collectr's search for its name. It loads the first time the tab is on screen and stays
    loaded; the Convert strip sits on top; offline: "Collectr needs internet". Wrong card? Fix it is the same
    `FixLink` panel (its `site` prop), saved per card and version in `dexCollectrFix` and in backups (`collectr`);
    every place reads that one store. Price Compare has a Collectr shop tab (a chip per card), a Preview in the card
    window and an Open page row in the computer table; each page loads once and moves between them (the page store).
  - Settings (V 1.13.0, `Settings.jsx`, `pricepages.js`): a side menu item (drawer on a phone, window on a computer) with
    Dark mode, Currency, Install, Debug mode (while it is on) and a switch per price site, kept in `dexPricePages` (both
    on by default). On: the site's page in a frame (`ChartingPage` for PriceCharting, `CollectrTab` for Collectr), even
    while the site refuses to be framed; off: the typed prices (`PricePanel`, `site` prop). Collectr's typed prices are in
    the same store as PriceCharting's (`pcprices.js`) under `cl:` keys, so backups cover both; shared links carry them
    as `k` (PriceCharting's are `p`), with `OwnPricesButton` to see them there.
  - Questions, messages and choices (V 1.12.0, shadcn on Radix, in `components/ui`):
    - Alert Dialog (`alert-dialog.jsx`) through `ConfirmDialog` (`Collection.jsx`) for every big decision: delete a
      binder, remove a card, remove a filled-in label, clear Price Compare, Replace with a backup, remove the offline
      card database. Each, except the database (it downloads again), is followed by an Undo toast.
    - Toasts are shadcn's Sonner (`sonner.jsx`; shadcn's Toast is Base UI only), all through `notify`
      (`notify.jsx`): `undo` (8 s, with our own timer bar `.dex-toast-timer` in `theme.css`, paused while touched),
      `success` (4 s) and `info` (2.5 s). One at a time. App's `showToast` picks the kind when none is given.
    - Hold to remove (`HoldButton.jsx`): a tap asks (ConfirmDialog, with a hold tip); holding 1.5 s does it at once.
      Used by remove from collection / binder, delete binder, remove a filled-in label, clear Price Compare, remove
      the offline card database. Backup Replace always asks.
  - Choice bars (V 1.12.2): every "pick one of a few" bar is `ChoiceBar` (`ChoiceBar.jsx`) on shadcn Toggle Group
    (`components/ui/toggle-group.jsx`) in the grey-box look; one option is always chosen. Rule: pill = tab (swaps
    what you see), box = choice (a setting or filter on the same screen).
  - Tabs (V 1.12.1): every tab row is `TabBar` (`TabBar.jsx`) on shadcn Tabs (`components/ui/tabs.jsx`) in the app's
    red-pill look; `scroll` makes the phone's sliding row (`TabRow` in `WhereToFind.jsx`).
    - Choices slide up in shadcn's Drawer (`drawer.jsx`, on vaul) through `Panel` (`Panel.jsx`), a Dialog on screens
      768 px and wider: the card's binders (chips + Edit), version, sort and filter, Advance Finder filters, currency,
      binder type (`TypePicker` in `ForSale.jsx`) and Share. `side="right"` makes a panel slide in from the right on wide screens instead (the two filter panels).
  - Deck Builder (V 1.14.0; `Decks.jsx`, `decks.js`, `DeckShare.jsx`, `deckpics.js`, side menu › Deck Builder): decks
    with a name and cards (each version its own entry), saved in this browser (`dexDecks`) and in backups. A deck never
    changes the collection. Have or not is exactly that card and version (gray when you have none; the badge shows yours | the deck's).
    Copies with no version set count too, after the exact ones and each once (`withHave`, V 1.14.6);
    basic Energy always counts unless turned off for the deck, special Energy never does. Cards are added with Find
    card and Scan (`collect.copies`: a counter beside Add to deck) and My collection. Order: Pokémon lines, Trainers by
    kind, Energy; what that needs (stage, kind, legality: `play`) comes from TCGdex and stays with the deck. An older
    Trainer print counts as Standard when any print of that name is. A deck has a format (`formats.js`, `Formats.jsx`, V 1.14.10; its emblems in `deckIcons.jsx`): Standard, Expanded, Gym
    Leader Challenge, Build & Battle or Free. It sets the size, how many of a card by name go in (`roomFor`; basic Energy
    has no limit) and the warnings, and each has its rules in the app with the official link. Banned lists aren't checked
    yet. Decks from before are Standard, or Free when their under-60 warning was off. A deck
    card's window has the picture on top (`Panel`'s `lead` and `under`, V 1.14.2), legality beside it and the card's text at the end; its phone drawer
    opens at most 60% high and grows with the finger (`grow`, `useGrow.js`, V 1.14.8). Warnings (size, too many of a card, ACE
    SPEC, Radiant, not in Standard) are behind a small button and never stop anything. `deckfacts.jsx` (V 1.14.17) asks the card
    database and shows how the check went, on your decks and on a shared deck's page: No warnings only when every card has
    a real answer (`factsKnown`), else Checking… or Not checked; a failed question is never saved.
    `legal.js` (V 1.14.18) is the one place for legality: an older print is legal when any print of that name is
    ("Standard (reprinted)" in the card windows), and `playName` makes Boss's Orders (Giovanni) count as Boss's Orders. Share: a picture, a list, text
    for Pokémon TCG Live (`liveText`: promos as PR-SV…, basic Energy as `Basic {R} Energy SVE 2`, no Japanese cards), or a
    link (`deckLink` in share.js, `g: 1`). Import (V 1.14.15, New deck › Import: `DeckImport.jsx`, `deckimport.js`): a
    pasted deck list or link, a .txt file, or a QR code (`qr.js`: the phone's reader, else `qr-reader.js` beside the app,
    which is jsQR 1.4.0, Apache-2.0, loaded only then). The list decides card and version; with no version, the one you have, else the most common. Every
    card is checked before the deck is made. A shared deck's page has Copy this deck (save, text, QR code). "All in color" puts nothing about what you own in the link.
  - Price Compare (`Compare.jsx`, `compare.js`, side menu › Price Compare): a list of up to 5 cards, saved in this
    browser (not in backups), filled like the Slab Label Maker: Find card or Scan (Add to Compare) or ticked from My
    collection (an empty list has a "click here to add" link to Find card; a bar fixed at the bottom: Compare on top, then Find card and icon buttons for Scan and My collection, which hide when the list is full). Each entry is one version, so the same card can be in twice. Compare ranks them by price on a phone
    (TCGplayer market / Cardmarket trend switch, bars, total; a PriceCharting tab with a chip per card and that card's PriceCharting panel; a card opens every shop's price, Back and Next
    or a swipe go to the next one) and shows them as columns on a computer (every price as a row, the lowest of a row
    green and the highest red, totals), with tabs above (V 1.13.4: All prices, the table | PriceCharting | Collectr, a
    chip per card and its page at the window's height; the table's Open page goes there). Prices come from TCGdex (`shopPrices` in `MarketPrices.jsx`) in the picked
    currency, or US dollars on Default with Cardmarket's euros converted. The card window (not a Dialog: it stays on
    the page, hidden, once opened) has View details (the card's own window: yours, or Not in your collection) and the card's PriceCharting panel
    below its prices . Card pictures open the Lightbox
  - Currency (`rates.js`, `Currency.jsx`, Settings › Currency): TCGplayer and Cardmarket prices shown in the picked
    currency (PHP, USD, JPY, EUR, GBP, CAD, AUD, SGD, KRW, MXN), with the shop's own price small under it; the
    prices you noted from PriceCharting show in it too. "Default" converts nothing. Prices typed in For Sale binders
    are never converted. Rates come from Frankfurter (api.frankfurter.dev, free, no key; currency-api on jsDelivr if it
    can't be reached), asked at most twice a day, only when a currency is picked or the Currency picker is open (each row
    shows what $1 is worth), and kept in the browser
    (`dexRates`, the choice in `dexCurrency`) so converting works offline
  - Card details (`cardstore.js`): each card opened (its card text, legality, versions and prices) and each set's
    card list and small file are kept in the browser (IndexedDB, `dexCardInfo`), so they show at once and offline.
    When online, old copies are asked again in the background (cards after 6 hours, sets after a day). Not in
    backups: it can always be asked again
  It is built from `dexbinder-frontend/src/label-maker/`, so do not edit it by hand:
  `npm run dev:labels` to work on it, `npm run build:labels` to rebuild it
- `docs/sw.js`, `docs/manifest.webmanifest` and the icons make it work offline and installable. They are copied
  from `dexbinder-frontend/label-maker/public/` by the same build
- Version (`src/label-maker/version.json`, shown as "V 1.0.0" under the app name in the side menu and in the "new
  version" bar): raised with every update: the last number for fixes, the middle one for new features, the first for a
  big overhaul
- Scanner debug mode (`scandebug.js`, `ScanReport.jsx`): tap the version in the side menu five times. After each scan
  (live camera, a tap on Capture Now, or a chosen photo) a report shows above the results: the outline found (or the
  fallback), the crops used, the raw text read and what it matched, every candidate with its score parts, picture
  quality, live frames and step times. "Share report" saves it as one web page (pictures and JSON data inside)
- Fit the card (`FitCard.jsx`): every chosen photo opens with four corners to check or drag onto the card's corners
  (a magnifier shows while dragging) before Scan. The corners start on the outline found (`outline.js`: edges, faint
  edges, smoothed edges for holo, gold and slabbed cards, brightness and colour; a box turned sideways and small in the
  picture is skipped, as it is a box inside a card), else on the whole photo when it is card-shaped, else on a card-
  shaped box in the middle. With the camera, a tap on Capture Now that ends "not sure" opens the same screen with the picture
  just taken (corners on the card's outline, else the guide frame): Scan checks again, Show results lists that try's
  closest cards. A sure result goes straight to the card, and live scanning is unchanged.
- Several cards at once (`MultiCheck.jsx`, where the page takes several: Find card adding to your collection, and the
  Advance Finder): `findCards` (`outline.js`) finds every card-shaped shape, keeps those not sitting on each other
  and of about the same size, in reading order. A chosen photo with two or more cards, or several photos chosen at
  once, opens Check the cards: a box on each card, each read on its own (picture, number, name, details). While any
  box is not sure every box shows its corner dots and a middle dot that moves the whole box; Scan all reads every box
  again; Add box and Remove fix missed or extra boxes; two boxes on one card are flagged. View N results is always the
  big button (boxes not read yet are read first). Boxes can be ticked (tap a box or its row); the ones moved, added or
  not sure are ticked after each reading, and the second button reads Scan N selected (only those) or Scan all when
  none or all are ticked; Remove takes away the ticked ones. Several photos are checked one after another
  and shown together. On the live camera,
  two or more cards seen twice in a row get a box each (white while read, green with the name, amber when not sure);
  all sure opens the results, otherwise Capture Now opens Check the cards keeping what is known. Find card shows one
  tile per card (two copies are two tiles), each opened and added like a single scan, with an Added mark on its tile
  after; a card that is not sure is marked so and opens its closest matches first (back to all results with one
  button); one card checked this way opens like a single scan. Fit the card has the same middle dot to move its box,
  and Add box (where several cards can be scanned) turns it into Check the cards with its box and a new one. A new
  box goes beside the others where there is room (else as far from them as the photo allows) and waits to be placed.
  With scanner debug mode on, several cards make one report: the picture with every box numbered, a summary, then a
  part per card with the same sections as a single scan (not-sure cards open), how its box came about (found, added
  or moved by hand, live camera); it follows the latest reading (Scan all), and Share report saves it all A number read with its slash misread as "7" or "1"
  ("09070868") is put right only when a real card has that number and set size
- `docs/scan/` the card scanner's picture index, downloaded the first time Scan is used (`scan.js`: the photo's picture is
  matched against it, the printed number such as "122/086" and the name at the top are read (Tesseract: English, and
  Japanese for names; the Japanese data, about 2 MB, comes in the background the first time Scan opens), and the
  closest cards' real pictures are compared detail by detail. A number or name read also brings in the cards printed
  with it, since gold and other full-foil cards look nearly alike to the picture match). When no number is found, the
  number strips are read a second time with local contrast at double size (faint print beside glare); that try
  counts only numbers read with their slash. Still none that a real card has: a third time in black and white
  (adaptive threshold, double size), which reads the slanted numbers of older cards ("28/124★"); it keeps only
  numbers a real card has. A number can't start inside a longer one ("2012 / 28" is not 12 of 28). A name read
  without its first letter ("ugia") counts only when no name was read whole. Name cores drop every mark after the
  name, older hyphenated ones and the Platinum era's too ("Greninja-GX", "Garchomp C LV.X", "Infernape 4"), and a
  blank-name promo ("___________'s Pikachu") is the Pokémon. A run of one digit ("1111111") brings no number in.
  The closest cards are kept as a running top 12 (no sort of the whole list). Regexes avoid lookbehind (iOS before
  16.4 can't parse it, and one such pattern stops the whole app). Not sure, with a name read: every card
  of that name is listed (up to 16), and Find card offers "See every Milotic card", a search of every set
  (also cards with no TCGdex picture, which the scanner can't know).
  The scan screen notes that the scanner can give wrong answers (best: the card out of its sleeve, on a clean, plain
  table); after a scan that isn't sure (Find card, several cards, Fit the card, Advance Finder) a note names the usual
  causes: shiny cards, sleeves, hands, busy backgrounds (`ScanTip.jsx`)
- `docs/scanner/` the scanner's tools (V 1.14.21): OpenCV, the picture model's engine, the number and name reader and
  its reading data, exact versions copied from npm by `tools/scanner-tools.mjs`, which also writes their fingerprints
  (`scantools.js`); `scan.js` refuses a file that doesn't match. The picture model comes from Hugging Face, always one
  exact version (`MODEL_VERSION`). To move to a newer tool: change its version there, run it, try real photos, build
- Allowed websites (V 1.14.21): `vite.labels.config.js` writes a Content Security Policy into the built page. The
  browser blocks every site that isn't in `ALLOWED`, and scripts that aren't the page's own. A new price site, picture
  site or font needs a line there
- `tools/scan-index.mjs` and `.github/workflows/scan-index.yml` keep `docs/scan/` up to date: after each weekly Finder
  database update (and when the tool changes) they add cards that are missing and now have a TCGdex picture (every
  English set from Base Set on, about 22,900 cards with the Japanese ones; Japanese sets released since the oldest
  Japanese set in the list). The list is about 10 MB, downloaded once. Cards already in the list keep their numbers. It first remakes the
  numbers of 20 kept cards and goes on only if they match (0.95 or more; low.webp, q8, lanczos3 gave 0.991).
  `docs/scan/build.json` says what the last run that changed something checked, added and could not add (no
  picture yet: tried again next run; a week with nothing new writes nothing, so makes no commit); `docs/scan/version.json` names the list, so phones download a new list once and drop the old one.
  `node tools/scan-index.mjs --plan` lists what it would add. Not in the list until TCGdex has their pictures:
  30th Classic Collection and the Japanese Mega era sets (M1L onward), Japanese Black Bolt and White Flare
- `docs/ja-sets.json` English names for Japanese sets released after the last build. Edit it straight on GitHub
  (no build): Find card picks it up the next time it opens. New Japanese sets show up in Find card on their own,
  with their Japanese name, until they get a line here
- `docs/pc-sets.json` PriceCharting fixes for English sets, added to the list in
  `dexbinder-frontend/src/label-maker/pricecharting.js` without a build. Use it when a set's PriceCharting page is
  wrong: `"sets": { "<TCGdex set id>": "<PriceCharting set>" }` (the part after `/game/pokemon-`), and for cards
  numbered differently `"cards": { "<TCGdex set id>": { "<TCGdex number>": "<PriceCharting number>" } }`
  (or `["<number>", "<card name part>"]` when the name differs too). The app reads it once per visit

## Run it

From `dexbinder-frontend/`:

    npm install
    npm run dev:labels
