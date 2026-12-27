// PriceCharting addresses for English cards.
//
// A card's page is /game/pokemon-<set>/<card name>-<number>. Most sets are named the same on TCGdex and on
// PriceCharting; the ones that are not, and the cards PriceCharting numbers by what is printed on them (Classic
// Collection reprints), are listed here. Checked against PriceCharting, December 2026.
//
// pc-sets.json on the site can add to these lists without a new version of the app (newer sets, fixes):
//   { "sets": { "<TCGdex set id>": "<PriceCharting set>" },
//     "cards": { "<TCGdex set id>": { "<TCGdex number>": "<number>" | ["<number>", "<card name part>"] } } }
// It is kept in this browser, so it works offline too.
//
// A link fixed by hand ("Wrong card? Fix it") is kept per card and wins over all of this.

const slug = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9&'’]+/g, "-").replace(/^-+|-+$/g, "");
const num = (id) => String(id).replace(/^0+(?=\d)/, "");
// How PriceCharting writes names: "LV.X" is "lvx", a gold star "☆" is "gold-star", the delta sign is left out
const nameSlug = (n) => slug(String(n).replace(/LV\.X/gi, "LVX").replace(/\s*☆\s*/g, " gold star ").replace(/δ/g, " "));

// TCGdex set id → PriceCharting set
export const PC_SETS = {
  "sv03.5": "scarlet-&-violet-151",
  hgss1: "heartgold-&-soulsilver",
  ecard1: "expedition",
  "swsh10.5": "go",
  ru1: "rumble",
  xy0: "kalos-starter",
  // subsets PriceCharting keeps inside the main set (their own numbers, like SV49, TG05, GG69)
  sma: "hidden-fates",
  "swsh4.5sv": "shining-fates",
  swsh9tg: "brilliant-stars",
  swsh10tg: "astral-radiance",
  swsh11tg: "lost-origin",
  swsh12tg: "silver-tempest",
  "swsh12.5gg": "crown-zenith",
  exu: "unseen-forces",
  // Classic Collections: in the main set, numbered as printed (PC_CARDS)
  cel25cc: "celebrations",
  "30th-c": "30th-celebration",
};
// McDonald's Collection 2021 (TCGdex 2021swsh) → mcdonalds-2021
const mcdonalds = (id) => /^(\d{4})(bw|xy|sm|swsh|sv)$/.exec(id)?.[1];

// Cards numbered differently: TCGdex number → the number on PriceCharting, or [number, name part]
export const PC_CARDS = {
  cel25cc: {
    CC001: "2", CC002: "4", CC003: "15", CC004: "73", CC005: "8", CC006: "15", CC007: "15", CC008: ["24", "pikachu-birthday"],
    CC009: "20", CC010: "66", CC011: "9", CC012: "86", CC013: "88", CC014: "93", CC015: ["17", "umbreon"], CC016: "15",
    CC017: "109", CC018: "145", CC019: "107", CC020: "113", CC021: "114", CC022: "54", CC023: "97", CC024: "76", CC025: "60",
  },
  "30th-c": {
    "001": "4", "002": "5", "003": "11", "004": "11", "005": "18", "006": "19", "007": "25", "008": "33", "009": "41",
    "010": "43", "011": "47", "012": "50", "013": "57", "014": "58", "015": "69", "016": "85", "017": "89", "018": "94",
    "019": "99", "020": "100", "021": "101", "022": ["106", "palkia-lvx"], "023": "106", "024": "106", "025": "108",
    "026": "114", "027": "123", "028": "138", "029": "149", "030": "203",
  },
};
// Unown cards are named by their letter: Unown [A], Unown [Question Mark]
const UNOWN = { "!": "exclamation", "?": "question-mark", "%3F": "question-mark" };

// The English sets this list was checked against. A set that came out later, or one whose PriceCharting pages
// don't follow a pattern (trainer kits, energy sets, small tins), gets a PriceCharting search for "Open in browser".
const CHECKED = new Set("miscp base1 base2 basep base3 base4 base5 gym1 gym2 neo1 neo2 si1 neo3 neo4 lc ecard1 bog ecard2 ecard3 ex1 ex2 np ex3 ex4 ex5 ex5.5 tk-ex-latio tk-ex-latia ex6 pop1 ex7 ex8 ex9 pop2 exu ex10 ex11 ex12 tk-ex-p tk-ex-m pop3 ex13 pop4 ex14 ex15 ex16 pop5 dpp dp1 dp2 pop6 tk-dp-m tk-dp-l dp3 dp4 pop7 dp5 dp6 pop8 dp7 pl1 pop9 pl2 pl3 pl4 ru1 hgss1 hgssp tk-hs-r tk-hs-g hgss2 hgss3 hgss4 col1 bw1 bwp 2011bw bw2 tk-bw-e tk-bw-z bw3 bw4 bw5 2012bw bw6 dv1 bw7 bw8 bw9 bw10 xyp bw11 xy0 xya xy1 tk-xy-sy tk-xy-n xy2 2014xy xy3 tk-xy-w tk-xy-b xy4 xy5 dc1 tk-xy-latia tk-xy-latio xy6 xy7 xy8 2015xy xy9 g1 tk-xy-p tk-xy-su xy10 xy11 2016xy xy12 sm1 smp tk-sm-l tk-sm-r sm2 2017sm sm3 sm3.5 sm4 sm5 sm6 sm7 sm7.5 2018sm sm8 sm9 det1 sm10 sm11 sm115 sma 2019sm sm12 swshp swsh1 swsh2 swsh3 fut2020 swsh3.5 swsh4 2021swsh swsh4.5sv swsh4.5 swsh5 swsh6 swsh7 cel25 cel25cc swsh8 swsh9 swsh9tg swsh10 swsh10tg swsh10.5 2022swsh swsh11 swsh11tg swsh12tg swsh12 swsh12.5gg swsh12.5 svp sve sv01 sv02 2023sv sv03 sv03.5 mfb sv04 sv04.5 sv05 sv06 sv06.5 sv07 sv08 2024sv sv08.5 sv09 sv10 sv10.5b sv10.5w mee mep me01 me02 me02.5 me03 me04 me05 30th 30th-c me06".split(" "));
const UNSURE = /^(tk-|fut2020$|ex5\.5$|mfb$|sve$|mee$|xya$)/;

// ---- Kept in this browser: the site's list (pc-sets.json) and links fixed by hand
const MORE = "dexPcSets";
const FIXES = "dexPcFix";
const read = (key) => {
  try {
    const x = JSON.parse(localStorage.getItem(key) || "{}");
    return x && typeof x === "object" && !Array.isArray(x) ? x : {};
  } catch {
    return {};
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* full: the built-in lists still work */
  }
};
const ID = /^[\w.+-]{1,16}$/;
const PART = /^[a-z0-9&'’.-]{1,80}$/;
// Only well-formed entries are used from the site's file
function cleanMore(x) {
  const sets = {};
  const cards = {};
  for (const [id, s] of Object.entries(x?.sets && typeof x.sets === "object" ? x.sets : {})) if (ID.test(id) && typeof s === "string" && PART.test(s)) sets[id] = s;
  for (const [id, list] of Object.entries(x?.cards && typeof x.cards === "object" ? x.cards : {})) {
    if (!ID.test(id) || !list || typeof list !== "object") continue;
    for (const [n, v] of Object.entries(list)) {
      const [number, name] = Array.isArray(v) ? v : [v];
      if (!/^[\w%?!-]{1,12}$/.test(n) || typeof number !== "string" || !PART.test(number) || (name !== undefined && (typeof name !== "string" || !PART.test(name)))) continue;
      (cards[id] ||= {})[n] = name ? [number, name] : number;
    }
  }
  return { sets, cards };
}
let more = cleanMore(read(MORE));
let fixes = read(FIXES);

// The site's newer list, asked once per visit (small; the app works without it)
let asked = false;
export function refreshPcSets() {
  if (asked || typeof fetch !== "function") return;
  asked = true;
  fetch("pc-sets.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : null))
    .then((file) => {
      if (!file) return;
      more = cleanMore(file);
      write(MORE, more);
    })
    .catch(() => {});
}

const PC = "https://www.pricecharting.com/";
export const isChartingLink = (url) => typeof url === "string" && url.startsWith(PC + "game/");

// c: TCGdex's card shape ({ id, name, localId, set: { id, name } })
export function chartingURL(c) {
  if (fixes[c.id]) return fixes[c.id];
  return madeURL(c);
}
// The page the app makes for a card by itself, leaving out pages fixed by hand (the "Default" in Wrong card? Fix it)
export function madeURL(c) {
  const id = c.set?.id || "";
  const set = more.sets[id] || PC_SETS[id] || (mcdonalds(id) && "mcdonalds-" + mcdonalds(id)) || (/promo/i.test(c.set?.name || "") ? "promo" : slug(c.set?.name || ""));
  if (id === "exu") return `${PC}game/pokemon-${set}/unown-${UNOWN[c.localId] || slug(c.localId)}`;
  const fix = (more.cards[id] || PC_CARDS[id])?.[c.localId];
  const [number, name] = Array.isArray(fix) ? fix : [fix];
  return `${PC}game/pokemon-${set}/${name || nameSlug(c.name)}-${String(number || num(c.localId)).toLowerCase()}`;
}

// Whether the address follows a checked rule. If not, "Open in browser" searches PriceCharting instead.
export function chartingSure(c) {
  const id = c.set?.id || "";
  return Boolean(fixes[c.id] || more.sets[id] || more.cards[id] || (CHECKED.has(id) && !UNSURE.test(id)));
}

// PriceCharting's search for a card: name, number and set
export function chartingSearch(name, number, setName) {
  return `${PC}search-products?type=prices&q=${encodeURIComponent([name, num(number || ""), setName].filter(Boolean).join(" "))}`;
}

// A version's page (versions.js). PriceCharting gives reverse holo copies their own page: "raging-bolt-reverse-holo-111".
// Other versions keep the card's page (their pages vary; "Wrong card? Fix it" keeps the right one per version).
export function versionLink(link, version) {
  if (!isChartingLink(link)) return link;
  const base = link.replace(/-reverse-holo-([^-/]+)$/, "-$1");
  return /^reverse(\+1st-edition)?$/.test(version || "") ? base.replace(/-([^-/]+)$/, "-reverse-holo-$1") : base;
}

// A page fixed by hand: for that version of the card, else for the card (made into the version's page)
const fixKey = (cardId, version) => (version ? `${cardId}|${version}` : cardId);
export const chartingFix = (cardId, version = "") => (cardId && (fixes[fixKey(cardId, version)] || (fixes[cardId] && versionLink(fixes[cardId], version)))) || "";

// "Wrong card? Fix it": the right page for this card (and version), kept in this browser
export function setChartingFix(cardId, url, version = "") {
  if (!cardId || !isChartingLink(url)) return;
  fixes = { ...fixes, [fixKey(cardId, version)]: url };
  write(FIXES, fixes);
}
// "Use default page": forgets the page fixed for this card and version (and an older one kept for the whole card,
// which would still stand in for it)
export function clearChartingFix(cardId, version = "") {
  if (!cardId) return;
  const next = { ...fixes };
  delete next[fixKey(cardId, version)];
  if (version && next[cardId]) delete next[cardId];
  fixes = next;
  write(FIXES, fixes);
}
// The default page of a saved card (a collection or Price Compare entry): "" when the app can't make it by itself
// (Japanese cards: their page needs the English name, which isn't kept)
export function defaultLink(e) {
  if (!e || e.lang === "ja" || !e.setId || !e.cardId) return "";
  return versionLink(madeURL({ id: e.cardId, name: e.name, localId: e.number, set: { id: e.setId, name: e.set } }), e.version || "");
}
// Two addresses of the same page (the end of a pasted link may differ: a slash, upper case)
export const samePage = (a, b) => Boolean(a && b) && a.replace(/\/+$/, "").toLowerCase() === b.replace(/\/+$/, "").toLowerCase();

// The address the app made before this list existed: a saved card that still has it gets today's address
function oldURL(c) {
  const set = /promo/i.test(c.set.name) ? "promo" : c.set.name === "151" ? "scarlet-&-violet-151" : slug(c.set.name);
  return `${PC}game/pokemon-${set}/${slug(c.name)}-${num(c.localId).toLowerCase()}`;
}
// A saved English card's link, brought up to date. A link pasted or fixed by hand stays as it is.
export function upToDateLink(card) {
  if (card.lang === "ja" || !card.setId || !card.link) return card.link;
  const c = { id: card.cardId, name: card.name, localId: card.number, set: { id: card.setId, name: card.set } };
  if (fixes[card.cardId]) return fixes[card.cardId];
  return card.link === oldURL(c) ? chartingURL(c) : card.link;
}
