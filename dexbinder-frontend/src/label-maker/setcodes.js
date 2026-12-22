// Official set codes, the short code printed on cards and used by players and shops: "SCR" is Stellar Crown.
// English codes come from TCGdex (abbreviation.official). This list is from the build; the weekly Advance Finder job
// writes docs/finder/set-codes.json with any new ones, read once per visit (refreshSetCodes). Japanese sets' TCGdex
// ids are their printed codes ("SV2a"), so they need no list. A code like "BRS:TG" is a subset (the Trainer
// Gallery): its cards carry the main set's code, "BRS".
const BUILT = {"base1":"BS","base2":"JU","base3":"FO","base4":"B2","base5":"RO","gym1":"G1","gym2":"G2","neo1":"N1","neo2":"N2","si1":"SI","neo3":"N3","neo4":"N4","lc":"LC","ecard1":"EX","ecard2":"AQ","ecard3":"SK","ex1":"RS","ex2":"SS","ex3":"DR","ex4":"MA","ex5":"HL","tk-ex-latio":"TK1O","tk-ex-latia":"TK1A","ex6":"RG","pop1":"P1","ex7":"TR","ex8":"DX","ex9":"EM","pop2":"P2","ex10":"UF","ex11":"DS","ex12":"LM","tk-ex-p":"TK2P","tk-ex-m":"TK2M","pop3":"P3","ex13":"HP","pop4":"P4","ex14":"CG","ex15":"DF","ex16":"PK","pop5":"P5","dp1":"DP","dp2":"MT","pop6":"P6","tk-dp-m":"TK3M","tk-dp-l":"TK3L","dp3":"SW","dp4":"GE","pop7":"P7","dp5":"MD","dp6":"LA","pop8":"P8","dp7":"SF","pl1":"PL","pop9":"P9","pl2":"RR","pl3":"SV","pl4":"AR","ru1":"RM","hgss1":"HS","tk-hs-r":"TK4R","tk-hs-g":"TK4G","hgss2":"UL","hgss3":"UND","hgss4":"TRI","col1":"COL","bw1":"BLW","bwp":"BWP","2011bw":"MCD11","bw2":"EP","tk-bw-e":"TK5E","tk-bw-z":"TK5Z","bw3":"NVI","bw4":"NXD","bw5":"DEX","2012bw":"MCD12","bw6":"DRX","dv1":"DRV","bw7":"BCR","bw8":"PLS","bw9":"PLF","bw10":"PLB","xyp":"XYP","bw11":"LTR","xy0":"KSS","xy1":"XY","tk-xy-sy":"TK6S","tk-xy-n":"TK6N","xy2":"FLF","2014xy":"MCD14","xy3":"FFI","tk-xy-w":"TK7B","tk-xy-b":"TK7A","xy4":"PHF","xy5":"PRC","dc1":"DCR","tk-xy-latia":"TK8A","tk-xy-latio":"TK8O","xy6":"ROS","xy7":"AOR","xy8":"BKT","2015xy":"MCD15","xy9":"BKP","g1":"GEN","tk-xy-p":"TK9P","tk-xy-su":"TK9S","xy10":"FCO","xy11":"STS","2016xy":"MCD16","xy12":"EVO","sm1":"SUM","smp":"SMP","tk-sm-l":"TK10L","tk-sm-r":"TK10A","sm2":"GRI","2017sm":"MCD17","sm3":"BUS","sm3.5":"SLG","sm4":"CIN","sm5":"UPR","sm6":"FLI","sm7":"CES","sm7.5":"DRM","2018sm":"MCD18","sm8":"LOT","sm9":"TEU","det1":"DET","sm10":"UNB","sm11":"UNM","sm115":"HIF","2019sm":"MCD19","sm12":"CEC","swsh1":"SSH","swsh2":"RCL","swsh3":"DAA","fut2020":"FUT20","swsh3.5":"CPA","swsh4":"VIV","2021swsh":"MCD21","swsh4.5sv":"SHF:SV","swsh4.5":"SHF","swsh5":"BST","swsh6":"CRE","swsh7":"EVS","cel25":"CEL","cel25cc":"CEL:CC","swsh8":"FST","swsh9":"BRS","swsh9tg":"BRS:TG","swsh10":"ASR","swsh10tg":"ASR:TG","swsh10.5":"PGO","2022swsh":"MCD22","swsh11":"LOR","swsh11tg":"LOR:TG","swsh12tg":"SIT:TG","swsh12":"SIT","swsh12.5gg":"CRZ:GG","swsh12.5":"CRZ","svp":"SVP","sve":"SVE","sv01":"SVI","sv02":"PAL","2023sv":"MCD23","sv03":"OBF","sv03.5":"MEW","mfb":"MFB","sv04":"PAR","sv04.5":"PAF","sv05":"TEF","sv06":"TWM","sv06.5":"SFA","sv07":"SCR","sv08":"SSP","2024sv":"MCD24","sv08.5":"PRE","sv09":"JTG","sv10":"DRI","sv10.5b":"BLK","sv10.5w":"WHT","mee":"MEE","mep":"MEP","me01":"MEG","me02":"PFL","me02.5":"ASC","me03":"POR","me04":"CRI","me05":"PBL","30th":"30C","30th-c":"30C","me06":"DLR"};
const KEY = "dexSetCodes";
let learned = null;
function stored() {
  if (learned) return learned;
  try {
    const x = JSON.parse(localStorage.getItem(KEY) || "{}");
    learned = x && typeof x === "object" && !Array.isArray(x) ? x : {};
  } catch {
    learned = {};
  }
  return learned;
}
const valid = (v) => typeof v === "string" && /^[A-Za-z0-9:.-]{1,12}$/.test(v);
let index = null; // "SCR" → ["sv07"], "BRS" → ["swsh9", "swsh9tg"]
let merged = null; // the build's list and the learned codes together, made once (a search asks for every card)
function codes() {
  if (!merged) {
    merged = { ...BUILT };
    for (const [id, v] of Object.entries(stored())) if (valid(v)) merged[id] = v;
  }
  return merged;
}
// The code printed on the card, or "" when not known
export function setCode(lang, setId) {
  if (!setId) return "";
  if (lang === "ja") return setId.length <= 8 && /^[A-Za-z]{1,4}\d{0,3}[A-Za-z]{0,2}(?:-[A-Za-z]+)?$/.test(setId) ? setId : "";
  const v = codes()[setId];
  return v ? v.split(":")[0] : "";
}
// "Stellar Crown (SCR)", or the name alone
export const withCode = (name, lang, setId) => {
  const code = setCode(lang, setId);
  // not twice: a new Japanese set without an English name yet is already called "SV12 · …"
  return code && name && !String(name).toUpperCase().split(/[^A-Z0-9]+/).includes(code.toUpperCase()) ? `${name} (${code})` : name;
};
// English sets with this code (a main set and its subsets share one), [] when it isn't a code
export function setsOfCode(word) {
  if (!index) {
    index = {};
    for (const [id, v] of Object.entries(codes())) (index[v.split(":")[0].toUpperCase()] ||= []).push(id);
  }
  return index[String(word || "").toUpperCase()] || [];
}
// New codes from the weekly job (docs/finder/set-codes.json: { "en": { "sv07": "SCR" } }), once per visit
let asked = false;
export async function refreshSetCodes() {
  if (asked) return;
  asked = true;
  try {
    const r = await fetch("finder/set-codes.json", { cache: "no-cache" });
    if (!r.ok) return;
    const en = (await r.json())?.en;
    if (!en || typeof en !== "object") return;
    const keep = Object.fromEntries(Object.entries(en).filter(([id, v]) => valid(v) && BUILT[id] !== v));
    learned = keep;
    index = null;
    merged = null;
    localStorage.setItem(KEY, JSON.stringify(keep));
  } catch {
    /* offline or not there yet: the built list */
  }
}

// ---- Searching by set code, the same way in every search box
// A search's card number: its last word when it holds a digit ("111", "#111", "111/142", "TG05") and other words
// come before it. Returns the other words and the number as TCGdex writes it ("007" → "7"), lower case.
export function splitSearch(text) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  let number = "";
  if (words.length > 1 && /\d/.test(words[words.length - 1])) number = words.pop().replace(/^#/, "").split("/")[0].replace(/^0+(?=\d)/, "").toLowerCase();
  return { words, number };
}
// "EX" is also part of card names ("Charizard EX"): a code only next to a card number
const NAME_WORDS = new Set(["EX"]);
// A word meant as a set code: next to a card number ("scr 111"), or typed like one ("SCR", "SV2a")
export const meantAsCode = (word, withNumber) =>
  withNumber || (!NAME_WORDS.has(word) && (/^(?=.*[A-Z])[A-Z0-9]{2,6}$/.test(word) || /^[A-Z]{1,4}\d{1,3}[A-Za-z]?$/.test(word)));
// The set code in a search's words (the last word or the first): { ids: the sets it means, rest: the other words,
// alone: nothing but the code was typed, in capitals }, or null. find(word) gives the sets a word means.
export function codeInSearch(words, withNumber, find) {
  for (const at of new Set([words.length - 1, 0])) {
    const word = words[at];
    if (!word || !meantAsCode(word, withNumber)) continue;
    const ids = find(word);
    if (ids.length) return { ids, rest: words.filter((_, i) => i !== at).join(" "), alone: words.length === 1 && !withNumber && word === word.toUpperCase() };
  }
  return null;
}
// Japanese sets go by their TCGdex id, which is the printed code: the one of these typed, if any
export const jaSetOfCode = (word, ids) => ids.filter((id) => id.toLowerCase() === String(word).toLowerCase()).slice(0, 1);
// "SCR · Stellar Crown", for small tiles that cut the end off
export const codeFirst = (name, lang, setId) => {
  const shown = withCode(name, lang, setId);
  const code = setCode(lang, setId);
  return shown === name || !code ? name : `${code} · ${name}`;
};
