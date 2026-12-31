// Release notes: what each version brought, newest first. The first entry must be the version in version.json:
// it is what the What's new window shows once after an update. Edit the words freely: short, plain bullets.
export const RELEASES = [
  {
    version: "1.13.0",
    date: "2026-12-31",
    title: "Settings and price pages",
    notes: ["The side menu has a new Settings item. Dark mode, Currency and Install moved there, so the menu is shorter",
      "Settings has two switches, both on: Show PriceCharting's page and Show Collectr's page. On shows the site's own page inside the app. Off shows your own prices and a link to the site",
      "PriceCharting doesn't allow its page inside other apps right now, so you may see a refused to connect message. Turn its switch off to get your typed prices back: they are all still there",
      "Collectr has typed prices too: Ungraded and PSA 10 down to 1, kept apart from your PriceCharting ones, in backups and shared binders",
      "In a shared binder, a small button switches between the site's page and the prices its owner typed",
      "The switches work everywhere the price tabs are: card windows, shared binders, Find card and Price Compare",
      "In Price Compare, swiping between cards in the card window now follows your finger, shows the next card's name, and slides back if you let go early",
      "That window's top now stays in place and folds to one small row by itself while a price page shows, on phones. The round button folds it or opens it again"],
  },
  {
    version: "1.12.9",
    date: "2026-12-30",
    title: "More exact Collectr pages",
    notes: ["The Collectr tab now opens the card's own page for many more cards: older promos and special cards, and Japanese cards from Hot Air Arena on",
      "Cards from older Japanese sets still open Collectr's search, since Collectr lists them differently",
      "The list of pages is refreshed every Monday, together with the card database",
      "This works everywhere Collectr shows: card windows, Find card, Price Compare and the label QR code",
      "Dark mode: the lowest, highest, page loaded and You have this badges now use dark colors, like the other badges"],
  },
  {
    version: "1.12.8",
    date: "2026-12-30",
    title: "Auto scan switch",
    notes: ["The scanner's camera has an Auto switch, next to Tips. On, it follows the card and scans by itself, as before",
      "Off, it only shows the frame: line the card up and tap Capture Now. Handy if auto scanning feels slow or jumpy on your phone",
      "Your choice is kept for every scanner: Find card, the Scan button, Price Compare and Advance Finder",
      "Debug mode's Updates list has a Collectr pages row, and says Manual update for the lists updated by hand"],
  },
  {
    version: "1.12.7",
    date: "2026-12-29",
    title: "Collectr tab",
    notes: ["A new Collectr tab, right after PriceCharting, shows the card's own Collectr page inside the app: its ungraded price, price history and graded prices",
      "It opens the exact card and version. Cards Collectr can't be matched to (Japanese cards, some promos) open Collectr's search for the card's name",
      "Wrong card? Fix it works like PriceCharting's: paste the right Collectr link and it's kept for that card and version, in backups too. Open in browser opens the page outside the app",
      "Price Compare has a Collectr tab with a chip for each card, and a Preview of the Collectr page in each card's window. Each page loads only once",
      "On phones, a small handle under the top of a card window folds it away to give the price pages more room. The price tabs fold it by themselves, and Details or Where to find opens it again. Once you tap the handle, that window stays the way you left it",
      "Folded, the card's picture moves into the title bar with your copies on it, and the buttons at the bottom shrink into one row: Add stays large, and the Wishlist and label become icons",
      "Find card has the same handle. It folds only when you tap it, and Back to results becomes a small arrow by the title",
      "On phones, swipe left or right on a tab's page to go to the next or previous tab, in card windows and Find card. The page follows your finger, and slides back if you let go early",
      "The same swipe works on the Slab Label Maker's Edit and Preview, Find card's English, Japanese and Scan, and Price Compare's shops",
      "A label made from a card (Find card or My collection) can choose what its QR code opens: the card's PriceCharting page or its Collectr page, from the arrow in its QR code link field, or a link you type or paste yourself. Find card's label preview can show the Collectr page's QR code too",
      "Find card shows Advance Finder's start card before you search, for English and Japanese, and a needs internet card with Try again if the search doesn't answer",
      "The Under Construction tab is gone"],
  },
  {
    version: "1.12.6",
    date: "2026-12-29",
    title: "Manage prices",
    notes: ["The PriceCharting tab now shows your prices first, then the link and Go to PriceCharting",
      "Your prices show big in your currency, with the dollars small under them, and a note that they're for easy reference only",
      "Manage prices edits every grade at once: tap a grade's tab (its price shows on the tab), type the price, then Save. The check draws itself",
      "Clear a grade's price with the eraser beside the box, or Clear all prices. Tap to be asked first, or hold to clear at once. Clear all has Undo",
      "When you share a binder, your PriceCharting prices go with it. The person opening it sees them read-only, in their own currency",
      "The PriceCharting link now sits in the same box as in Wrong card? Fix it, titled Link to PriceCharting, with Default or \u270e Modified",
      "Use default page asks first when you tap it. Hold it to switch back at once"],
  },
  {
    version: "1.12.5",
    date: "2026-12-29",
    title: "PriceCharting, the new way",
    notes: ["PriceCharting no longer lets its pages open inside other apps, so the PriceCharting tab now shows the card\u2019s PriceCharting link with a Go to PriceCharting button that opens it in your browser",
      "New: Your PriceCharting prices. Read a price there, tap Add price, pick the grade (Ungraded, PSA 10 down to PSA 1) and type it in dollars. It shows in your currency too, with the day you noted it, and stays with that card and version",
      "Tap a noted price to change or remove it. One price per grade, and your backups include them",
      "Price Compare: the PriceCharting tab and each card\u2019s window show the same link and prices. On a computer, View in the table opens them",
      "Wrong card? Fix it works the same and changes where Go to PriceCharting, Open in browser and the label\u2019s QR code lead",
      "A new Under Construction tab sits after PriceCharting, for what\u2019s coming next",
      "Slab Label Maker: a small button beside the PriceCharting link box opens the link, so you can check it\u2019s the right card"],
  },
  {
    version: "1.12.4",
    date: "2026-12-29",
    title: "Tidier filter chips",
    notes: ["The chips you tap to pick in Sort and filter, Advance Finder\u2019s filters and the Version row are now one shared part, built on the same design kit as the rest of the app. They look and work the same as before"],
  },
  {
    version: "1.12.3",
    date: "2026-12-29",
    title: "A scanner that fits the screen",
    notes: ["Capture Now and Choose a photo now stay at the bottom of the scanner, always on screen, even on small phones. The camera shrinks to make room instead of pushing the buttons away",
      "Choose a photo is the square button beside Capture Now",
      "\u201cScanner ready\u201d is now a small Ready tag on the camera. The tip about wrong answers shows by itself the first time, then sits behind the Tips tag on the camera",
      "Advance Finder\u2019s scan now opens in a panel that slides up from the bottom on a phone. Tap X or drag the bar at the top down to close it. The matches still show in Advance Finder",
      "When the scanner isn\u2019t sure and asks you to fit the corners, Scan, Camera, Results and Add box now stay at the bottom, always on screen. The tip sits on the photo and hides when you touch it",
      "On a screen too short for everything, \u201cMore below\u201d shows at the bottom edge until you scroll to the end",
      "\u201cAdded to your collection\u201d (from My Dex) and \u201cJoined with your other copies\u201d (after changing a version) are now short messages at the bottom, instead of a box inside the card\u2019s window",
      "After installing the app, the Install window closes by itself and a message says where to find it"],
  },
  {
    version: "1.12.2",
    date: "2026-12-28",
    title: "Choice bars that all look and work the same",
    notes: ["Every \u201cpick one\u201d bar now uses one shared design: the grey box with the chosen option in red. That covers My Dex\u2019s All / Have / Missing, Advance Finder\u2019s English / Japanese, Share\u2019s picture style and cards per picture, and the Slab Label Maker\u2019s Line 2 shows",
      "Line 2 shows (Set name / Set code) is now a box like the others, instead of a rounded pill",
      "Screen readers hear each option as a choice, and on a computer the arrow keys move between them",
      "On a phone, a card\u2019s tab row (Details, Where to find, the shops) now fades at the edge with a small arrow when more tabs are hidden. Tap the arrow, or swipe, to see them",
      "On a computer or tablet, Sort and filter and Advance Finder\u2019s filters now slide in from the right, so the page stays in view beside them. Phones keep the panel from the bottom"],
  },
  {
    version: "1.12.1",
    date: "2026-12-28",
    title: "Tabs that all look and work the same",
    notes: ["Every row of tabs now uses one shared design: the red pill on a white track. That covers a card's window, Find card, Price Compare and the Slab Label Maker",
      "Price Compare's TCGplayer / Cardmarket / PriceCharting bar and Find card's English / Japanese / Scan bar now match the other tabs",
      "On a computer, the arrow keys move between tabs",
      "Fixed: in Find card the tabs touched the search box; there's a gap again",
      "Price Compare's sliding row of cards and Share's picture styles no longer show a scrollbar (they still slide)",
      "Find card's messages no longer mention pasting a link (that box was removed in 1.11.10)"],
  },
  {
    version: "1.12.0",
    date: "2026-12-28",
    title: "Clearer questions, messages and choices",
    notes: ["Big decisions now ask in one clear window first: deleting a binder, removing a card from your collection or from a binder, removing a filled-in label, clearing Price Compare, replacing your data with a backup, and removing the offline card database",
      "After you say yes, a message at the bottom lets you undo it. A bar shows how long you have; touching the message pauses it",
      "New messages tell you when something worked: a new binder, a new label, a copied link, your Trainer name, and a card added in Find card (shown at the top there, clear of the buttons)",
      "In a card's window, Binders has its own section, with its binders as tags. Tap Edit to pick binders in a panel that slides up from the bottom (All collection is always ticked)",
      "Take out of a binder is now called Remove from (binder name). A card in a locked binder shows Remove from collection greyed out with a lock, and a short line under it saying which binder locks it",
      "Sort and filter, Advance Finder filters, the card version, currency, binder type and Share now slide up from the bottom too. Swipe down or tap outside to close. On a computer they open in the middle",
      "Removing an empty label doesn't ask, but can still be undone",
      "Hold to remove: hold a remove or delete button for 1.5 seconds to skip the question. It fills up as you hold; let go early and nothing happens. Undo still works. Backup Replace always asks",
      "Messages can be tapped (Undo) and swiped away while a window or panel is open"],
  },
  {
    version: "1.11.10",
    date: "2026-12-27",
    title: "One way to fix a PriceCharting page",
    notes: ["Find card's \u201cWrong page? Paste the card's link\u201d box is replaced by \u201cWrong card? Fix it\u201d under the PriceCharting page, the same as in the card window. It saves right away, and the card you add or the label you make gets the fixed page",
      "Price Compare now has \u201cWrong card? Fix it\u201d too, under the PriceCharting page and in a card's window. It opens the same panel as the card window and saves right away",
      "A fixed page is remembered for that card and version, so Find card opens it next time",
      "The Fix it panel shows the page in use, tagged Default or \u270e Modified. Save works like the price Save, with a check that draws itself",
      "\u21ba Use default page undoes a fix: the arrow winds back, and your copies of that card in My Collection and Price Compare go back to the default page too. Labels you already made stay as they are",
      "When our card data has no TCGplayer or Cardmarket price for a card yet (new cards and promos), the tab says so clearly, with a See it on TCGplayer or See it on Cardmarket button"],
  },
  {
    version: "1.11.9",
    date: "2026-12-27",
    title: "Print on shared pictures",
    notes: ["Share as pictures now shows each card's print: Normal, Holo, Reverse, stamps and Prize Pack, in the same colors as in the app",
      "On the Cards pictures the print sits at the bottom of the card; on the Price list it sits beside the name",
      "Cards whose version isn't set show no print tag",
      "Fixed: the Dark mode switch now slides smoothly. It moves first, then the new colors grow as a circle from the switch over the whole page",
      "On a shiny flip the sparkle plays first, then the circle",
      "Pick from My collection has proper empty states: an empty binder with a Find a card button when you have no cards, Clear search when nothing matches, and a note when every card is already there",
      "Searches that find nothing now say so clearly, with a way out (Clear search, Clear filters, Search all my cards): My Binder, My Dex, Advance Finder, Find card and shared binders. The label Preview tab has an Add label button when it's empty"],
  },
  {
    version: "1.11.8",
    date: "2026-12-27",
    title: "Friendlier price saving",
    notes: ["In a For Sale binder, the price Save button shows a greyed check while nothing has changed, and turns into Save as soon as you type a new price",
      "Tap Save and a check draws itself in the same spot, so you know the price is saved",
      "Empty the box of a saved price and the button says Remove",
      "Set prices works the same way: a greyed check when nothing changed, and a check before the list closes"],
  },
  {
    version: "1.11.7",
    date: "2026-12-27",
    title: "Shiny Dark mode switch",
    notes: ["Each flip of the Dark mode switch has a 1 in 5 chance of landing shiny: a blue sun on a green sky, or a golden moon with blue stars",
      "A shiny flip bursts with light rays, gold stars and blue twinkles, and a little star appears beside Dark mode",
      "A shiny stays shiny until your next flip. Only the switch changes color; the app keeps its own colors",
      "Shared binder pages have the same day and night switch, shiny chance included"],
  },
  {
    version: "1.11.6",
    date: "2026-12-27",
    title: "A day and night switch for Dark mode",
    notes: ["Dark mode in the side menu is now a switch: a violet sun on a lilac sky slides across and becomes a red moon on a night sky with yellow stars",
      "Tap anywhere on the row to switch. The whole app fades smoothly between light and dark",
      "Phones set to reduce motion switch at once, with no movement",
      "Fixed: adding cards quickly one after another in Find card could drop a wanted card's replacement from its binder"],
  },
  {
    version: "1.11.5",
    date: "2026-12-27",
    title: "Wanted cards in binders, and one Pick from My collection",
    notes: ["Your Wishlist cards can now go in a binder as wanted cards: greyed at the bottom, not counted, like the Wishlist in All collection",
      "When you get a wanted card, it becomes your card in that binder. Taken off your Wishlist, it leaves the binder too. A wanted card's window has Remove from this binder",
      "Shared binder links show the wanted cards in their own Wanted section",
      "Pick from My collection is now the same window in a binder, Price Compare and the Slab Label Maker: Favorites first, then your cards newest first, then your Wishlist. Cards already there show dimmed with a tag"],
  },
  {
    version: "1.11.4",
    date: "2026-12-26",
    title: "Add from My collection in the bottom bar",
    notes: ["In a binder of yours, the Add cards button is now a My collection icon in the bottom bar, beside Find card and Scan, like in Price Compare",
      "It isn't shown in All collection, Favorites, the Wishlist or a locked binder"],
  },
  {
    version: "1.11.3",
    date: "2026-12-26",
    title: "Shared binders: search, sort and filter",
    notes: ["A shared binder now has a search bar and Sort and filter, like My Binder: sort by binder order, name, set, rarity or price, and filter by card type, Pokémon type, rarity, version and copies",
      "The binder's name, details and contact line stay at the top with the search while you scroll, and the Shared date and Made with Dex-Binder stay at the bottom",
      "A button on the shared binder switches between light and dark mode"],
  },
  {
    version: "1.11.2",
    date: "2026-12-26",
    title: "Blurry previews while pictures load",
    notes: ["While a card picture loads, a soft blurry version of the card shows in its place, then the real picture fades in. In My Binder, My Dex, Advance Finder, Find card, Price Compare and the lists",
      "Previews for every card with a picture (English and Japanese, every era) download once in the background (about 0.7 MB) and stay on your device. New cards are added each week",
      "Set logos get a blurry preview too while they load: in My Dex, a set's page, a card's details and Where to find",
      "Offline, cards whose picture isn't saved yet show their preview instead of a blank box",
      "Where to find: theme decks named by a logo picture no longer show as one “120px” deck"],
  },
  {
    version: "1.11.1",
    date: "2026-12-26",
    title: "Updates in Debug mode",
    notes: ["Debug mode now shows the status of every data list the app uses: how it updates, its schedule, and when it was last updated. View only",
      "The update page is gone: the lists that aren't automatic are updated by hand"],
  },
  {
    version: "1.11.0",
    date: "2026-12-26",
    title: "Debug mode window and the update page",
    notes: ["Debug mode (tap the version number in the side menu five times) now adds a Debug mode item under Install",
      "It shows what debug mode does, how fresh the app's data lists are, and a way to the update page",
      "The update page keeps the app's data up to date: Where to find, the card database and the scanner list in one tap, and English names for new Japanese sets and PriceCharting fixes by typing. Saving needs the app owner's key",
      "The version line now says Debug when debug mode is on"],
  },
  {
    version: "1.10.1",
    date: "2026-12-26",
    title: "Product pictures in Where to find",
    notes: ["Each product in Where to find now has a picture: products named after a Pokémon show that card (the Miraidon ex card for the Miraidon ex League Battle Deck), the rest a drawing of what it is: a pack, deck box, collection box, tin, blister, promo or Prize Pack",
      "The booster packs row shows a pack with the set's logo on it",
      "Where to find now loads like the price tabs, and its Bulbapedia link sits in a bar at the bottom, like Open in browser on the price tabs"],
  },
  {
    version: "1.10.0",
    date: "2026-12-26",
    title: "Where to find",
    notes: ["A new “Where to find” tab in the card window, right after Details: the card's booster packs, then every deck, box or collection, promo and Prize Pack it came in, newest first",
      "It shows products for the same card in any version (a reprint in a league deck, a holo in a Prize Pack), with the version each one has",
      "Tap a product to open its Bulbapedia page. The lists come from Bulbapedia and are kept with the app, so they load in a second and work offline after the first time. They are refreshed as new products come out",
      "Also in Find card's card details and for missing cards in My Dex. On a computer, Details and Where to find are two tabs on the left",
      "Japanese cards show their booster packs for now; their decks, boxes and promos are coming later"],
  },
  {
    version: "1.9.5",
    date: "2026-12-25",
    title: "Back buttons stay in reach",
    notes: ["My Dex: on a long set, “All sets” stays just below the search bar as you scroll, so you can go back any time",
      "My Binder: in any binder, the top row (back, name, total, share, lock and edit) stays just below the search bar as you scroll",
      "Advance Finder on phones: the English / Japanese tabs, the search box and the sort row stay at the top as you scroll the results",
      "Slab Label Maker on phones: the Edit / Preview tabs and Sheet settings stay at the top as you scroll your labels",
      "Price Compare: “5 of 5 cards” and Clear list stay at the top of your list; on the compare screen, Edit list and the shop tabs stay at the top, and the screen now opens at the top",
      "Price Compare: Compare, Find card, Scan and My collection now sit in a bar fixed at the bottom of the screen, like Find card in My Binder and My Dex. When your list is full (5 of 5), only Compare stays",
      "Price Compare: an empty list now has a “click here to add” link that opens Find card, like the Slab Label Maker's",
      "Slab Label Maker: a new button beside Find card in each label puts a card from My collection on the label. It works offline too"],
  },
  {
    version: "1.9.4",
    date: "2026-12-25",
    title: "Dark mode fix",
    notes: ["In dark mode, the Favorite button shows gold when on, and the On your Wishlist button is easy to read"],
  },
  {
    version: "1.9.3",
    date: "2026-12-25",
    title: "Check-up fixes",
    notes: [
      "What’s new lists every update since your last visit, not only the newest",
      "Changing a card to the version on your Wishlist takes it off the Wishlist right away",
      "Searching All collection counts the Wishlist cards it finds",
      "A binder you named Favorites or Wishlist before 1.9.0 can still be edited",
    ],
  },
  {
    version: "1.9.2",
    date: "2026-12-24",
    title: "New menu icons",
    notes: [
      "New coloured icons in the menu, built on the Dex-Binder logo: a trainer behind it for My Binder, its light on a card for My Dex, a magnifying glass for Advance Finder, a scale of two cards for Price Compare, and a slab for the Slab Label Maker",
      "Coloured icons for Backup, Dark mode, Currency, What works offline, Release notes and Install too",
      "An empty binder shows the binder from the loading animation on its cover, open on its first page",
      "The empty screens of My Dex, Price Compare and the Slab Label Maker, and Advance Finder’s start screen, show their new icons",
    ],
  },
  {
    version: "1.9.1",
    date: "2026-12-24",
    title: "Markers in Advance Finder",
    notes: ["Advance Finder results show the same ★ Favorite and ♡ Wishlist markers as your binders and My Dex"],
  },
  {
    version: "1.9.0",
    date: "2026-12-24",
    title: "Favorites and Wishlist",
    notes: [
      "Two new fixed binders in My Binder: Favorites and Wishlist",
      "Tap Favorite in a card’s window: it gets a ★ and comes first in every binder it’s in",
      "Add to Wishlist on cards you don’t have, in Find card, Advance Finder and My Dex, with the version you want",
      "Wishlist cards show greyed with a ♡ in All collection and My Dex, and don’t count in your totals",
      "Add a wished card to your collection and it leaves the Wishlist by itself",
      "Share your Wishlist as a link, and shared binders show your ★ favorites",
    ],
  },
  {
    version: "1.8.9",
    date: "2026-12-24",
    title: "Clearer Fit the card text",
    notes: [
      "Fit the card explains that the scanner may miss the card’s edges, and that moving the 4 corners helps it identify your card",
      "The same for several cards: moving each box’s corner dots onto its card helps the scanner",
    ],
  },
  {
    version: "1.8.8",
    date: "2026-12-24",
    title: "Scanner tips",
    notes: [
      "The scan screen notes that the scanner can give wrong answers, and how to get the best result",
      "When a scan isn’t sure, it says what usually causes it: shiny cards, sleeves, hands or busy backgrounds",
    ],
  },
  {
    version: "1.8.7",
    date: "2026-12-24",
    title: "Dates on the set list",
    notes: [
      "My Dex: the list of sets shows each set's release date under its name",
      "Offline and not fetched yet, it says the date shows when online",
    ],
  },
  {
    version: "1.8.6",
    date: "2026-12-24",
    title: "Set release dates",
    notes: [
      "My Dex: each set's page shows its full release date, under the set name",
      "Once fetched, the date stays on your phone and shows offline too",
      "Offline and not fetched yet, it says the date shows when you're online",
    ],
  },
  {
    version: "1.8.5",
    date: "2026-12-24",
    title: "Reorder Price Compare cards",
    notes: [
      "Drag cards in the compare list to change their order, like labels in the Slab Label Maker",
      "The order sets the PriceCharting chips and, on a computer, the table's columns",
      "Changing the order keeps the PriceCharting pages already loaded",
      "The ? tips now work on the compare screen, with tips of its own",
    ],
  },
  {
    version: "1.8.4",
    date: "2026-12-24",
    title: "Check-up fixes",
    notes: [
      "Fixes a change in 1.8.0 that could stop the app opening on older iPhones (before iOS 16.4)",
      "Older card names read better: “Greninja-GX”, “Milotic C”, “Infernape 4” count as the Pokémon's name",
      "The scanner picks its closest cards faster",
      "Closing a card's window in Price Compare puts you back on the card you tapped",
    ],
  },
  {
    version: "1.8.3",
    date: "2026-12-24",
    title: "Fix",
    notes: ["PriceCharting tab: the chosen card's chip stays in view after switching tabs or Edit list"],
  },
  {
    version: "1.8.2",
    date: "2026-12-24",
    title: "PriceCharting tab in Price Compare",
    notes: [
      "Lowest is replaced by a PriceCharting tab",
      "Tap a card's chip to see its PriceCharting page right away, no Preview needed",
      "A page loaded in the tab or a card's window is the same page: it never loads twice",
    ],
  },
  {
    version: "1.8.1",
    date: "2026-12-24",
    title: "Price Compare: PriceCharting preview",
    notes: [
      "Preview shows a card's PriceCharting page inside its window",
      "A page loads once and stays: close, Next, Back or Edit list don't reload it",
      "Each page keeps its own Convert strip",
      "View details opens the card's full details",
      "Tap a card picture to see it big",
    ],
  },
  {
    version: "1.8.0",
    date: "2026-12-24",
    title: "Older cards in the scanner",
    notes: [
      "The scanner knows every English set, from Base Set on (11,603 more cards)",
      "Reads the slanted numbers on older cards, like 28/124",
      "Not sure, but the name was read: every card with that name is shown",
      "“See every … card” searches all sets for that name",
      "What's new shows after each update, and Release notes are in the menu",
    ],
  },
  {
    version: "1.7.0",
    date: "2026-12-24",
    title: "Price Compare",
    notes: [
      "New Price Compare page in the menu",
      "Add up to 5 cards with Find card, Scan or My collection",
      "The same card can go in twice, as two versions",
      "Ranked by TCGplayer, Cardmarket or the lowest price, with a total",
      "Tap a card for every shop's price, then swipe to the next",
      "On a computer, the cards sit side by side",
    ],
  },
  {
    version: "1.6.1",
    date: "2026-12-24",
    title: "Fixes",
    notes: [
      "Choose another with a photo of several cards no longer brings the old photo back",
      "What works offline? mentions scanning several cards",
    ],
  },
  {
    version: "1.6.0",
    date: "2026-12-24",
    title: "Scan selected cards",
    notes: ["Tick the boxes on Check the cards", "Scan N selected reads only the ticked boxes again", "Remove takes away the ticked boxes"],
  },
  {
    version: "1.5.1",
    date: "2026-12-24",
    title: "Magnifier fix",
    notes: ["The magnifier shows where you can see it, even after scrolling"],
  },
  {
    version: "1.5.0",
    date: "2026-12-24",
    title: "Scan report for several cards",
    notes: ["The scanner debug report covers several-card scans, one part per card"],
  },
  {
    version: "1.4.3",
    date: "2026-12-23",
    title: "Add box on Fit the card",
    notes: ["Add box turns a one-card scan into several", "New boxes are placed beside the others"],
  },
  {
    version: "1.4.2",
    date: "2026-12-23",
    title: "Not-sure cards in the results",
    notes: [
      "View results is always the big button, with Scan all under it",
      "A not-sure card opens its closest matches",
      "Fit the card has a middle dot that moves the whole box",
    ],
  },
  {
    version: "1.4.1",
    date: "2026-12-23",
    title: "Add scanned cards one by one",
    notes: ["Several scanned cards open as results, to add one by one", "Added cards get an Added mark"],
  },
  {
    version: "1.4.0",
    date: "2026-12-23",
    title: "Scan several cards at once",
    notes: ["A box for every card, in a photo or in the camera", "Move, add or remove boxes", "Check several photos one after another"],
  },
  {
    version: "1.3.2",
    date: "2026-12-23",
    title: "Bigger Capture Now",
    notes: ["Scan is now Capture Now, bigger, with Choose a photo under it"],
  },
  {
    version: "1.3.1",
    date: "2026-12-23",
    title: "Fixes",
    notes: ["Uses less memory after scanning a photo", "Says “Updating the scanner's card list” when a new list comes"],
  },
  {
    version: "1.3.0",
    date: "2026-12-23",
    title: "Check again when not sure",
    notes: ["A not-sure camera scan opens Fit the card to check again"],
  },
  {
    version: "1.2.2",
    date: "2026-12-23",
    title: "Number reading fix",
    notes: ["Specks no longer make up a card number"],
  },
  {
    version: "1.2.1",
    date: "2026-12-23",
    title: "Better reading",
    notes: [
      "The scanner's card list updates by itself when new cards come out",
      "Faint numbers next to glare are read on a second try",
      "Names with a missed first letter are still found (Lugia)",
    ],
  },
  {
    version: "1.2.0",
    date: "2026-12-23",
    title: "Fit the card",
    notes: [
      "Photos open Fit the card, with 4 corners and a magnifier",
      "Gold, holo and slabbed cards are outlined better",
      "A slash misread as 7 or 1 is put right",
    ],
  },
  {
    version: "1.1.1",
    date: "2026-12-23",
    title: "Download fix",
    notes: ["The scanner download never shows more than its total"],
  },
  {
    version: "1.1.0",
    date: "2026-12-23",
    title: "Scanner debug mode",
    notes: ["Tap the version in the menu 5 times for a report after each scan", "Share the report as one page"],
  },
  {
    version: "1.0.0",
    date: "2026-12-23",
    title: "First numbered version",
    notes: [
      "My Binder and My Dex for your collection",
      "Find card and Scan to add cards",
      "Card versions, with prices from TCGplayer, Cardmarket and PriceCharting",
      "For Sale binders with prices, locking and sharing",
      "Advance Finder, with an offline card database",
      "Slab Label Maker with Preview and Print",
      "Prices in your currency, Backup, dark mode and guided tours",
      "Works offline and installs like an app",
    ],
  },
];

// "Dec 24, 2026"
export const releaseDay = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// "1.10.0" after "1.9.2": each part compared as a number
const newer = (a, b) => {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};
// What's new after an update: every version newer than the one this device saw last, newest first, so nothing is
// missed when several updates came at once (none known: the newest only). { list: up to 5, more: how many left }
export function newSince(seen, max = 5) {
  const all = seen ? RELEASES.filter((r) => newer(r.version, seen)) : [];
  const list = all.length ? all : RELEASES.slice(0, 1);
  return { list: list.slice(0, max), more: Math.max(0, list.length - max) };
}

// Which version this device saw last: What's new shows once when it differs. A brand-new user is marked as seeing
// the current one (they get the welcome tour instead).
const KEY = "dexSeenVersion";
export function seenVersion() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
export function markSeen(version) {
  try {
    localStorage.setItem(KEY, version);
  } catch {
    /* private mode: it may show again next visit */
  }
}
