// Japanese cards. TCGdex names them in Japanese only, so names are matched through
// the Pokédex number, and each set is mapped to its PriceCharting name by hand.

// TCGdex set id: [English name, PriceCharting address part], oldest first.
// Promo sets are left out: their PriceCharting links do not follow this pattern.
export const JA_SETS = {
  SV1S: ["Scarlet ex", "scarlet-ex"],
  SV1V: ["Violet ex", "violet-ex"],
  SV1a: ["Triplet Beat", "triplet-beat"],
  SV2P: ["Snow Hazard", "snow-hazard"],
  SV2D: ["Clay Burst", "clay-burst"],
  SV2a: ["Scarlet & Violet 151", "scarlet-&-violet-151"],
  SV3: ["Ruler of the Black Flame", "ruler-of-the-black-flame"],
  SV3a: ["Raging Surf", "raging-surf"],
  SV4K: ["Ancient Roar", "ancient-roar"],
  SV4M: ["Future Flash", "future-flash"],
  SV4a: ["Shiny Treasure ex", "shiny-treasure-ex"],
  SV5K: ["Wild Force", "wild-force"],
  SV5M: ["Cyber Judge", "cyber-judge"],
  SV5a: ["Crimson Haze", "crimson-haze"],
  SV6: ["Mask of Change", "mask-of-change"],
  SV6a: ["Night Wanderer", "night-wanderer"],
  SV7: ["Stellar Miracle", "stellar-miracle"],
  SV7a: ["Paradise Dragona", "paradise-dragona"],
  SV8: ["Super Electric Breaker", "super-electric-breaker"],
  SV8a: ["Terastal Festival", "terastal-festival"],
  SV9: ["Battle Partners", "battle-partners"],
  SV9a: ["Heat Wave Arena", "heat-wave-arena"],
  SV10: ["Glory of Team Rocket", "glory-of-team-rocket"],
  SV11B: ["Black Bolt", "black-bolt"],
  SV11W: ["White Flare", "white-flare"],
  M1L: ["Mega Brave", "mega-brave"],
  M1S: ["Mega Symphonia", "mega-symphonia"],
  MBG: ["Mega Starter Deck Gengar ex", "mega-starter-deck-gengar-ex"],
  M2: ["Inferno X", "inferno-x"],
  M2a: ["Mega Dream ex", "mega-dream-ex"],
  MC: ["Start Deck 100 Battle Collection", "start-deck-100-battle-collection"],
  M3: ["Nihil Zero", "nihil-zero"],
  M4: ["Ninja Spinner", "ninja-spinner"],
  M5: ["Abyss Eye", "abyss-eye"],
  M6: ["Storm Emeralda", "storm-emeralda"],
  MF: ["30th Celebration Premium Deck", "30th-celebration-premium-deck"],
  M6a: ["30th Celebration", "30th-celebration"],
};

// PokeAPI writes names as "mr-mime"; these need more than capital letters
const SPECIAL = {
  "nidoran-f": "Nidoran F", "nidoran-m": "Nidoran M", "mr-mime": "Mr. Mime", "mime-jr": "Mime Jr.", "mr-rime": "Mr. Rime",
  "type-null": "Type: Null", farfetchd: "Farfetch'd", sirfetchd: "Sirfetch'd", "ho-oh": "Ho-Oh", "porygon-z": "Porygon-Z",
  "jangmo-o": "Jangmo-o", "hakamo-o": "Hakamo-o", "kommo-o": "Kommo-o", flabebe: "Flabébé",
  "wo-chien": "Wo-Chien", "chien-pao": "Chien-Pao", "ting-lu": "Ting-Lu", "chi-yu": "Chi-Yu",
};
const title = (s) => SPECIAL[s] || s.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

let species = null; // English Pokémon names; position + 1 is the Pokédex number
export function loadSpecies() {
  return species || (species = fetch("https://pokeapi.co/api/v2/pokemon-species?limit=2000")
    .then((r) => {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    })
    .then((d) => d.results.map((x) => title(x.name)))
    .catch((e) => {
      species = null;
      throw e;
    }));
}

const PREFIXES = [
  ["ロケット団の", "Team Rocket's"], ["ヒビキの", "Ethan's"], ["リーリエの", "Lillie's"], ["ナンジャモの", "Iono's"],
  ["マリィの", "Marnie's"], ["ホップの", "Hop's"], ["シロナの", "Cynthia's"], ["ダイゴの", "Steven's"], ["カスミの", "Misty's"],
  ["エリカの", "Erika's"], ["ペパーの", "Arven's"], ["アオキの", "Larry's"], ["タケシの", "Brock's"], ["Nの", "N's"],
  ["かがやく", "Radiant"], ["アローラ", "Alolan"], ["ガラル", "Galarian"], ["ヒスイ", "Hisuian"], ["パルデア", "Paldean"], ["メガ", "Mega"],
];
const ENDING = /\s*([XY])?\s*(ex|EX|GX|VMAX|VSTAR|V)?$/;

// "メガリザードンXex" + "Charizard" gives "Mega Charizard X ex"
export function englishName(japanese, pokemon) {
  let rest = japanese;
  const words = [];
  for (const [ja, en] of PREFIXES) {
    if (rest.startsWith(ja)) {
      words.push(en);
      rest = rest.slice(ja.length);
    }
  }
  const [, form, kind] = rest.match(ENDING);
  return [...words, pokemon, words.includes("Mega") && form, kind].filter(Boolean).join(" ");
}

const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const KIND = /^(ex|gx|v|vmax|vstar)$/i;

// Understands "Team Rocket's Mewtwo ex", "Mega Charizard X ex", "Hisuian Zoroark", "Pikachu" and so on.
// Returns the Pokémon that fit, and a test for the Japanese card names.
export function matchSpecies(names, text) {
  let rest = text.trim().replace(/[’`]/g, "'").replace(/\s+/g, " ");
  const prefixes = []; // Japanese prefixes the card must have
  for (let again = true; again; ) {
    again = false;
    for (const [ja, en] of PREFIXES) {
      if (rest.toLowerCase().startsWith(en.toLowerCase() + " ")) {
        prefixes.push(ja);
        rest = rest.slice(en.length + 1);
        again = true;
        break;
      }
    }
  }
  const words = rest.split(" ").filter(Boolean);
  const kind = words.length > 1 && KIND.test(words[words.length - 1]) ? words.pop().toLowerCase() : "";
  const mega = prefixes.includes("メガ");
  const form = mega && words.length > 1 && /^[xy]$/i.test(words[words.length - 1]) ? words.pop().toUpperCase() : "";
  const want = plain(words.join(""));
  const all = names.map((name, i) => ({ name, dex: i + 1, key: plain(name), parts: name.split(/[\s.\-:']+/).map(plain).filter(Boolean) }));
  let found = want ? all.filter((s) => s.key === want) : [];
  // no exact name: match the start of a name or of one of its words ("pika", "mime"), never the middle ("boss")
  if (!found.length && want.length > 2) found = all.filter((s) => s.key.startsWith(want) || s.parts.some((w) => w.startsWith(want))).slice(0, 6);
  const fits = (japanese) => {
    const [, x, k] = japanese.match(ENDING);
    return (
      (!kind || String(k).toLowerCase() === kind) &&
      prefixes.every((ja) => japanese.includes(ja)) &&
      (mega || !kind || !japanese.startsWith("メガ")) && // "charizard ex" means the plain card, not Mega
      (!form || x === form)
    );
  };
  return { found, fits };
}

export function japaneseURL(setId, name, number) {
  const set = JA_SETS[setId];
  if (!set) return "";
  const slug = name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9&'’]+/g, "-").replace(/^-+|-+$/g, "");
  return `https://www.pricecharting.com/game/pokemon-japanese-${set[1]}/${slug}-${number}`;
}
