// The types a deck can have (V 1.14.10): its size, how many of a card fit, and what the warnings look at.
// Banned lists aren't checked yet (planned with a weekly update): the rules say so.
// size 0: any number of cards; limit 0: any number of copies. legal: which legality counts ("std" | "exp" | "")
// rules: short, in our own words. link: the official page
const PLAY = "https://play.pokemon.com/en-ca/resources/rules";
export const FORMATS = [
  {
    id: "standard", name: "Standard", tag: "Standard", hint: "60 cards, newer cards only", size: 60, limit: 4, legal: "std",
    about: "The main tournament format. Older cards leave it about once a year.",
    rules: [
      "Exactly 60 cards",
      "Up to 4 cards with the same name. Basic Energy has no limit",
      "At least 1 Basic Pokémon",
      "1 ACE SPEC card at most",
      "Only cards with a regulation mark in use now (the small letter at the bottom left). H, I and J as of 2026",
      "An older print is fine when the same card was printed again with a mark in use",
    ],
    link: ["Rules & formats, Play! Pokémon", PLAY],
  },
  {
    id: "expanded", name: "Expanded", tag: "Expanded", hint: "60 cards, Black & White and newer", size: 60, limit: 4, legal: "exp",
    about: "Like Standard, with many more cards to choose from.",
    rules: [
      "Exactly 60 cards",
      "Up to 4 cards with the same name. Basic Energy has no limit",
      "At least 1 Basic Pokémon",
      "1 ACE SPEC card and 1 Radiant Pokémon at most",
      "Cards from the Black & White sets and newer",
      "A few cards are banned. The app doesn't check the banned list yet",
    ],
    link: ["Rules & formats, Play! Pokémon", PLAY],
  },
  {
    id: "glc", name: "Gym Leader Challenge", tag: "GLC", hint: "60 cards, 1 type, 1 of each card", size: 60, limit: 1, legal: "exp",
    about: "Build a team of one type, like a Gym Leader.",
    rules: [
      "Exactly 60 cards",
      "All your Pokémon share 1 type",
      "1 of each card name. Basic Energy has no limit",
      "At least 1 Basic Pokémon",
      "No Pokémon with a Rule Box: ex, V, VMAX, VSTAR, GX, EX, Radiant and the like",
      "No ACE SPEC cards",
      "Cards from the Black & White sets and newer",
      "It has its own banned list. The app doesn't check it yet, so ask the group you play with",
    ],
    link: ["Gym Leader Challenge, Pokemon.com", "https://www.pokemon.com/us/strategy/side-event-breakdown-gym-leader-challenge"],
  },
  {
    id: "battle", name: "Build & Battle", tag: "Build & Battle", hint: "40 cards, no copy limit", size: 40, limit: 0, legal: "",
    about: "The deck you make from a Build & Battle Box, as at a Prerelease.",
    rules: [
      "Exactly 40 cards",
      "Any number of the same card, if you have them",
      "At least 1 Basic Pokémon",
      "Made from the cards of your Build & Battle Box. Extra Basic Energy is fine",
      "You play with 4 Prize cards, not 6",
    ],
    link: ["Prerelease guidelines, Play! Pokémon", "https://support.play.pokemon.com/hc/en-us/articles/33930424823060-Prerelease-Event-Guidelines"],
  },
  {
    id: "free", name: "Free", tag: "Free", hint: "No rules", size: 0, limit: 0, legal: "",
    about: "For playing at home, or a deck that isn't for a format.",
    rules: ["Any number of cards", "Any number of the same card", "No warnings"],
    link: null,
  },
];
export const isFormat = (id) => FORMATS.some((f) => f.id === id);
export const formatOf = (deck) => FORMATS.find((f) => f.id === deck?.format) || FORMATS[0];

// A Pokémon with a Rule Box, by its name (and stage): ex, EX, GX, V, VMAX, VSTAR, V-UNION, BREAK, Prism Star, Radiant
const BOX = /(?:^|[\s-])(?:ex|EX|GX|V|VMAX|VSTAR|V-UNION|BREAK)$/;
const BOX_JA = /(?:ex|EX|GX|V|VMAX|VSTAR|V-UNION|BREAK)$/;
export const hasRuleBox = (c) =>
  (c.category === "Pokemon" && ((c.lang === "ja" ? BOX_JA : BOX).test(c.name) || /^(?:radiant |かがやく)/i.test(c.name))) || /◇|prism star/i.test(c.name);
