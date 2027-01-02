// Card versions: the same card as Normal, Holo, Reverse holo, stamped, jumbo… Every version of a card has the same
// card number and picture; only TCGdex's "variants_detailed" list (and the shops) tell them apart.
//
// A version is saved as a short key (a card's "version"):
//   ""                         not set (cards saved before versions, or when nobody picked one)
//   type[~subtype][:foil][+stamp…][@jumbo]    one of TCGdex's versions: "holo", "reverse:pokeball",
//                              "holo+set-logo", "normal~shadowless+1st-edition", "holo@jumbo"
//   "x:<extra>"                one of the app's extra versions, for copies TCGdex doesn't list ("x:prize-pack")
//   "t:<text>"                 typed by you ("t:Error print")

const words = (slug) => String(slug).replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase());
const slug = (s) => String(s || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const TYPES = { normal: "Normal", holo: "Holo", reverse: "Reverse holo", metal: "Metal", lenticular: "Lenticular" };
const FOILS = {
  pokeball: "Poké Ball", greatball: "Great Ball", ultraball: "Ultra Ball", masterball: "Master Ball", loveball: "Love Ball",
  friendball: "Friend Ball", quickball: "Quick Ball", duskball: "Dusk Ball", energy: "Energy symbol", "cracked-ice": "Cracked ice",
  "team-rocket": "Team Rocket", "player-reward": "Player reward", "professor-program": "Professor program",
};
const STAMPS = {
  "set-logo": "Set logo stamp", "1st-edition": "1st Edition", "player-rewards-program": "Prize Pack (Play! Pokémon)",
  "pokemon-center": "Pokémon Center stamp", "pre-release": "Pre-release stamp", staff: "Staff stamp", snowflake: "Holiday calendar (snowflake)",
  "trick-or-trade": "Trick or Trade", "w-promo": "W Promo", "25th-celebration": "25th Celebration", "30th-anniversary": "30th Anniversary",
  "ace-trainer": "Ace Trainer", "game-on": "Game On!", gamestop: "GameStop stamp", "eb-games": "EB Games stamp", "professor-program": "Professor Program",
};
// Extra versions for copies TCGdex doesn't list. stamp: the TCGdex stamp it stands for, to find its price when TCGdex has one.
export const EXTRAS = [
  ["prize-pack", "Prize Pack", "player-rewards-program"],
  ["league", "League / Play!", ""],
  ["pokemon-center", "Pokémon Center", "pokemon-center"],
  ["store", "Store stamp", "set-logo"],
  ["promo", "Promo", ""],
  ["pre-release", "Pre-release (Build & Battle)", "pre-release"],
];
const MAX = 60;

// TCGdex's version → its key
export function variantKey(v) {
  if (!v || typeof v !== "object") return "";
  let key = TYPES[v.type] ? v.type : "normal";
  if (v.subtype) key += `~${slug(v.subtype)}`;
  if (v.foil) key += `:${slug(v.foil)}`;
  for (const s of [...new Set((Array.isArray(v.stamp) ? v.stamp : []).map(slug).filter(Boolean))].sort()) key += `+${s}`;
  if (/jumbo|ジャンボ/i.test(String(v.size || ""))) key += "@jumbo";
  return key;
}
const parts = (key) => {
  const m = /^([a-z]+)(?:~([a-z0-9-]+))?(?::([a-z0-9-]+))?((?:\+[a-z0-9-]+)*)(@jumbo)?$/.exec(key);
  return m && TYPES[m[1]] ? { type: m[1], subtype: m[2] || "", foil: m[3] || "", stamps: m[4] ? m[4].slice(1).split("+") : [], jumbo: Boolean(m[5]) } : null;
};

// A saved version, checked: anything else is "" (not set)
export function cleanVersion(v) {
  const key = typeof v === "string" ? v.trim() : "";
  if (!key || key.length > MAX) return "";
  if (key.startsWith("t:")) {
    const typed = key.slice(2).replace(/\s+/g, " ").trim();
    return typed ? `t:${typed.slice(0, MAX - 2)}` : "";
  }
  if (key.startsWith("x:")) return EXTRAS.some(([id]) => id === key.slice(2)) ? key : "";
  return parts(key) ? key : "";
}
export const typedVersion = (text) => cleanVersion(`t:${text}`);

// "Reverse holo · Poké Ball", "Holo · Set logo stamp", "Prize Pack", "Error print"; "" when not set
export function versionName(key) {
  if (!key) return "";
  if (key.startsWith("t:")) return key.slice(2);
  if (key.startsWith("x:")) return EXTRAS.find(([id]) => id === key.slice(2))?.[1] || "";
  const p = parts(key);
  if (!p) return "";
  return [
    TYPES[p.type],
    p.subtype && words(p.subtype),
    p.foil && (FOILS[p.foil] || words(p.foil)),
    ...p.stamps.map((s) => STAMPS[s] || `${words(s)} stamp`),
    p.jumbo && "Jumbo",
  ].filter(Boolean).join(" · ");
}

// The badge on a card's picture: { text, tone } — tone: "holo" | "reverse" | "stamp" | "prize" | "plain" | "unset"
export function versionBadge(key) {
  if (!key) return { text: "Version not set", tone: "unset" };
  if (key.startsWith("t:")) return { text: key.slice(2), tone: "stamp" };
  if (key.startsWith("x:")) {
    const id = key.slice(2);
    return { text: EXTRAS.find(([x]) => x === id)?.[1].replace(/ \(.*\)$/, "") || "Other", tone: id === "prize-pack" ? "prize" : "stamp" };
  }
  const p = parts(key);
  if (!p) return { text: "Version not set", tone: "unset" };
  if (p.stamps.includes("player-rewards-program")) return { text: "Prize Pack", tone: "prize" };
  if (p.stamps.includes("1st-edition")) return { text: "1st Edition", tone: "stamp" };
  if (p.stamps.length) return { text: "Stamped", tone: "stamp" };
  if (p.jumbo) return { text: "Jumbo", tone: "stamp" };
  if (p.subtype) return { text: words(p.subtype), tone: p.type === "holo" ? "holo" : p.type === "reverse" ? "reverse" : "plain" };
  return { text: p.type === "reverse" ? "Reverse" : TYPES[p.type], tone: p.type === "holo" ? "holo" : p.type === "reverse" ? "reverse" : "plain" };
}

// The plain ones first, Normal, Holo, Reverse holo (V 1.14.17: TCGdex lists some cards' Reverse first), then the special ones
const PLAIN = ["normal", "holo", "reverse"];
const rank = (key) => {
  const p = parts(key);
  const at = PLAIN.indexOf(p?.type);
  return !p || p.stamps.length || p.jumbo ? 9 : p.subtype || p.foil ? 5 : at < 0 ? 4 : at;
};
// A card's versions from TCGdex's answer, in that order: [{ key, name, variant }]. TCGdex's own list first
// (variants_detailed); for cards without one, the plain list (variants: normal, reverse, holo, 1st edition).
export function versionsOf(card) {
  const list = [];
  const add = (variant) => {
    const key = variantKey(variant);
    if (key && !list.some((v) => v.key === key)) list.push({ key, name: versionName(key), variant });
  };
  if (Array.isArray(card?.variants_detailed) && card.variants_detailed.length) card.variants_detailed.forEach(add);
  else if (card?.variants && typeof card.variants === "object") {
    const v = card.variants;
    if (v.normal !== false) add({ type: "normal" });
    if (v.firstEdition) add({ type: v.holo ? "holo" : "normal", stamp: ["1st-edition"] });
    if (v.reverse) add({ type: "reverse" });
    if (v.holo) add({ type: "holo" });
  }
  return list.map((v, i) => [rank(v.key), i, v]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
}

// The version most copies are: the first plain one (no stamp, normal size); else the first. "" when none are known.
export function commonVersion(list) {
  const plain = list.find((v) => {
    const p = parts(v.key);
    return p && !p.stamps.length && !p.jumbo && !p.subtype;
  });
  return (plain || list[0])?.key || "";
}

// TCGdex's version for a key, for its prices. An extra version uses a TCGdex version with its stamp, when there is one.
export function variantOf(card, key) {
  const list = versionsOf(card);
  if (!key) return null;
  const exact = list.find((v) => v.key === key);
  if (exact) return exact.variant;
  if (key.startsWith("x:")) {
    const stamp = EXTRAS.find(([id]) => id === key.slice(2))?.[2];
    return (stamp && list.find((v) => parts(v.key)?.stamps.includes(stamp))?.variant) || null;
  }
  return null;
}
export const versionType = (key) => parts(key)?.type || "";

// For a master set count: the plain version a key counts as ("cardId|reverse"), or "" for stamps, extras, typed and
// not set (TCGdex's set counts are of normal, holo, reverse holo and 1st edition prints only)
export function masterKey(card) {
  const p = parts(card.version || "");
  if (!p || p.jumbo || p.stamps.some((s) => s !== "1st-edition")) return "";
  return `${card.cardId || card.name}|${p.type}${p.stamps.length ? "+1st" : ""}`;
}
