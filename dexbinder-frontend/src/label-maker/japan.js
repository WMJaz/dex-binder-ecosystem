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

// Sets added after this build: names from ja-sets.json next to index.html (cards.js fills this in), so a new
// set gets its English name and exact PriceCharting page without a new build. Same shape as JA_SETS.
export const JA_MORE = {};

// Every Japanese set id TCGdex listed when this was built (Dec 2026). A set not in here, not in JA_SETS and
// recently released is a new one: shown in Find card with its Japanese name until it gets an English one.
export const KNOWN_JA = new Set(
  "PMCG1 PMCG2 PMCG3 PMCG4 PMCG5 PMCG6 neo1 neo2 neo3 neo4 VS1 web1 E1 E2 E3 E4 E5 ADV1 ADV2 ADV3 ADV4 ADV5 PCG1 PCG2 PCG3 PCG4 PCG5 PCG6 PCG7 PCG8 PCG9 PCG10 L1a L1b L2 LL L3 BW1b BW1a BW2 BW3a BW3b BW4 DS BW5b BW5a BW6a BW6b BW7 BW8a BW8b SC BW9 EBB XY1b XY1a XY2 XY3 XY4 XY5b XY5a CP1 XY6 XY7 CP2 XY8b XY8a XY9 CP3 XY10 CP4 XY11a XY11b CP5 CP6 SM0 SM1S SM1M SM1+ SM2K SM2L sm2+ SM3H SM3N SM3p SM4A SM4S SM4+ SM5M SM5S SM5+ SM6 SM6a SM6b SM7 SM7b SM7a SM8 SM8a SM8b SM9 SM9a SM9b SM10 SM10a SMP2 SM10b SM11 SM11a SM11b SM12 SM12a S1H S1W S1a S2 S3 S3a CS3b CS1.5 CS2b CS4a CS2a CS3.5 CS3D CSA CS3a CS4 CS4b CS1b CS4Da CS2.5 CS1a SM5p SM2p SM1p SM4p M1L M3 MF M4 MBG MC M-P M2a M5 M6 M2 M6a M1S SV1V SV2P SV7 SV4K SV8 SV11W SV2D SV3a SVLS SV6 SV11B SV-P SV7a SV4M SV9a SV3 SV8a SV10 SVK WCS23 SV2a SV1a SV1S SV4a SV5a SV9 SV5K SV5M SV6a SVLN S4 S10a S10P S6K S12 S6a S7R S8a S8b S8 S5a S5R S11 S4a S5I S10b S2a S10D S9a S7D S11a S6H S9 S12a".split(" ")
);


// PokeAPI writes names as "mr-mime"; these need more than capital letters
const SPECIAL = {
  "nidoran-f": "Nidoran F", "nidoran-m": "Nidoran M", "mr-mime": "Mr. Mime", "mime-jr": "Mime Jr.", "mr-rime": "Mr. Rime",
  "type-null": "Type: Null", farfetchd: "Farfetch'd", sirfetchd: "Sirfetch'd", "ho-oh": "Ho-Oh", "porygon-z": "Porygon-Z",
  "jangmo-o": "Jangmo-o", "hakamo-o": "Hakamo-o", "kommo-o": "Kommo-o", flabebe: "Flabébé",
  "wo-chien": "Wo-Chien", "chien-pao": "Chien-Pao", "ting-lu": "Ting-Lu", "chi-yu": "Chi-Yu",
};
const title = (s) => SPECIAL[s] || s.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

let species = null; // English Pokémon names; position + 1 is the Pokédex number
// A copy is kept in this browser, so English names of Japanese cards also work offline (Advance Finder)
const SPECIES = "dexSpecies";
export function loadSpecies() {
  return species || (species = fetch("https://pokeapi.co/api/v2/pokemon-species?limit=2000")
    .then((r) => {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    })
    .then((d) => {
      const names = d.results.map((x) => title(x.name));
      try {
        localStorage.setItem(SPECIES, JSON.stringify(names));
      } catch {
        /* full: only online then */
      }
      return names;
    })
    .catch((e) => {
      species = null;
      try {
        const kept = JSON.parse(localStorage.getItem(SPECIES) || "null");
        if (Array.isArray(kept) && kept.length > 800) return kept;
      } catch {
        /* none kept */
      }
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

// A new set with no PriceCharting name yet gets a PriceCharting search for the card instead of its page
export function japaneseURL(setId, name, number) {
  const set = JA_SETS[setId] || JA_MORE[setId];
  if (!set?.[1]) return name ? `https://www.pricecharting.com/search-products?type=prices&q=${encodeURIComponent(`${name} ${number} japanese`)}` : "";
  const slug = name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9&'’]+/g, "-").replace(/^-+|-+$/g, "");
  return `https://www.pricecharting.com/game/pokemon-japanese-${set[1]}/${slug}-${number}`;
}
