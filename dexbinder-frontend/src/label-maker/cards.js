import { STYLES } from "./label";
import { JA_MORE, JA_SETS, KNOWN_JA, englishName, japaneseURL, loadSpecies, matchSpecies } from "./japan";
import { chartingFix, chartingSure, chartingURL } from "./pricecharting";
import { getCard, getKept, within } from "./cardstore";
import { codeInSearch, jaSetOfCode, setsOfCode } from "./setcodes";

// TCGdex has some Scarlet & Violet pictures it does not list. A wrong guess just shows "No picture".
const jaPicture = (c) => c.image || (/^SV/.test(c.id) && !/^SV-P/.test(c.id) ? `https://assets.tcgdex.net/ja/SV/${setIdOf(c)}/${c.localId}` : "");

const API="https://api.tcgdex.net/v2/";
// fresh: skip the browser's own saved copy (Check for new sets)
const getJSON=async(u,lang="en",fresh)=>{const r=await fetch(API+lang+"/"+u,{...within(),...(fresh&&{cache:"no-cache"})});if(!r.ok)throw new Error(r.status);return r.json()};
export const num=id=>String(id).replace(/^0+(?=\d)/,"");
export const setIdOf=c=>c.id.slice(0,-(String(c.localId).length+1));
const RARITY={"common":"c","uncommon":"u","rare":"r","rare holo":"r","holo rare":"r","double rare":"rr","illustration rare":"ir","ultra rare":"ur",
  "special illustration rare":"sir","hyper rare":"hr","mega hyper rare":"mhr","shiny rare":"shr","shiny ultra rare":"shur",
  "ace spec rare":"ace","futuristic rare":"fur","black white rare":"bwr","mega attack rare":"ma","promo":"promo"};
const PHONE=/^(A\d|B\d|P-)/;   // set ids of the phone game (A1, B1, P-A)
// Set and rarity lists, loaded once per language (again with fresh, from Check for new sets), newest set first.
// English: TCGdex's list as it is. Japanese: the sets in JA_SETS and ja-sets.json, plus new ones (jaSetList).
// fresh in the answer: sets this browser hasn't been shown yet (Find card's gold notice).
const lists={};
export function loadLists(lang="en",fresh=false){
  if(fresh)delete lists[lang];
  return lists[lang]||(lists[lang]=Promise.all([lang==="ja"?jaSetList(fresh):getJSON("sets","en",fresh),getJSON("rarities",lang,fresh)]).then(([sets,rarities])=>{
    const list=lang==="ja"?sets:sets.filter(s=>!PHONE.test(s.id)).reverse();
    if(navigator.onLine)writeNew({checked:{...readNew().checked,[lang]:Date.now()}});
    return {
      setNames:Object.fromEntries(list.map(s=>[s.id,s.name])),
      sets:list,
      fresh:freshSets(lang,list),
      rarities:rarities.filter(r=>!/diamond|star$|crown|(one|two) shiny|^none$/i.test(r)),
    };
  }).catch(e=>{delete lists[lang];throw e}));
}

// ---- New sets. Kept in this browser: { jaMore, jaNew, seen: {en, ja}, checked: {en, ja} }
const NEW="dexNewSets";
const readNew=()=>{try{const x=JSON.parse(localStorage.getItem(NEW)||"{}");return x&&typeof x==="object"&&!Array.isArray(x)?x:{}}catch{return {}}};
const writeNew=(change)=>{try{localStorage.setItem(NEW,JSON.stringify({...readNew(),...change}))}catch{/* full: the lists still work */}};
// ja-sets.json: { "sets": { "M7": ["English name", "pricecharting-address-part"] } }. Anything else is ignored.
const cleanMore=(x)=>Object.fromEntries(Object.entries(x&&typeof x==="object"&&!Array.isArray(x)?x:{})
  .filter(([id,v])=>/^[\w.+-]{1,12}$/.test(id)&&Array.isArray(v)&&typeof v[0]==="string"&&v[0].trim())
  .map(([id,[name,slug]])=>[id,[name.trim().slice(0,80),typeof slug==="string"&&/^[a-z0-9&'’.-]+$/.test(slug)?slug:""]]));
// Japanese sets newer than this build that have no English name yet: [{ id, name (Japanese), date }], newest first
let jaNew=[];
{
  const kept=readNew();
  Object.assign(JA_MORE,cleanMore(kept.jaMore));
  jaNew=Array.isArray(kept.jaNew)?kept.jaNew.filter(s=>s&&typeof s.id==="string"&&typeof s.name==="string"):[];
}
const jaName=(id)=>JA_MORE[id]||JA_SETS[id];
async function jaSetList(fresh){
  const [live,file]=await Promise.all([
    getJSON("sets","ja",fresh).catch(()=>null),
    fetch("ja-sets.json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).catch(()=>null),
  ]);
  if(file){
    const more=cleanMore(file.sets);
    for(const id of Object.keys(JA_MORE))delete JA_MORE[id];
    Object.assign(JA_MORE,more);
    writeNew({jaMore:more});
  }
  if(Array.isArray(live)){
    // not known when this was built, not named yet, has numbered cards (not a promo list), out in the last year
    const found=live.filter(s=>s&&typeof s.id==="string"&&!KNOWN_JA.has(s.id)&&!jaName(s.id)&&s.cardCount?.official>0);
    const dated=await Promise.all(found.map(s=>getSet(s.id,"ja").then(x=>String(x.releaseDate||"").slice(0,10)).catch(()=>"")
      .then(date=>({id:s.id,name:String(s.name||s.id).slice(0,80),date}))));
    jaNew=dated.filter(s=>!s.date||Date.now()-Date.parse(s.date)<365*864e5).sort((a,b)=>b.date.localeCompare(a.date));
    writeNew({jaNew});
  }
  jaNew=jaNew.filter(s=>!jaName(s.id));
  const named=[...Object.keys(JA_SETS),...Object.keys(JA_MORE).filter(id=>!JA_SETS[id])].map(id=>({id,name:jaName(id)[0]})).reverse();
  return [...jaNew.map(s=>({id:s.id,name:`${s.id} · ${s.name}`,unnamed:true})),...named];
}
// The sets to tell about: English ones that weren't in the list the first time this browser saw it, Japanese
// ones that came after this build. Each is told about until Show or the close button (markSeen).
function freshSets(lang,list){
  const kept=readNew();
  const seen=kept.seen?.[lang];
  if(lang==="en"&&!Array.isArray(seen)){
    writeNew({seen:{...kept.seen,en:list.map(s=>s.id)}});
    return [];
  }
  const told=new Set(Array.isArray(seen)?seen:[]);
  return list.filter(s=>(lang==="en"||s.unnamed||!JA_SETS[s.id])&&!told.has(s.id));
}
export function markSeen(lang,ids){
  const kept=readNew();
  const seen=Array.isArray(kept.seen?.[lang])?kept.seen[lang]:[];
  writeNew({seen:{...kept.seen,[lang]:[...new Set([...seen,...ids])]}});
}
export const checkedAt=(lang)=>Number(readNew().checked?.[lang])||0;

// Returns {list, found}. A set or a rarity on its own is enough to search.
// A set code may come before the number or the name (setcodes.js): "Raging Bolt SCR 111", "SCR 111", "SCR",
// "Pikachu SV2a 4" in Japanese. Cards of that set come first; for English the plain search follows, since a code
// can also be part of a name ("Charizard ex 6", "Mew 25").
export async function searchCards(text,set,rarity,lang="en"){
  const words=text.trim().split(/\s+/).filter(Boolean);
  // a last word holding a digit ("238", "TG05", "223/197") is the card number
  const numberOf=w=>num(w.replace(/^#/,"").split("/")[0]).toLowerCase();
  let want="";
  if(words.length>1&&/\d/.test(words[words.length-1]))want=numberOf(words.pop());
  else if(words.length===1&&/^#?\d/.test(words[0])&&set)want=numberOf(words.pop());
  if(!words.length&&!set&&!rarity)return null;
  const codeIn=find=>set?null:codeInSearch(words,Boolean(want),find);
  if(lang==="ja"){
    const coded=codeIn(w=>jaSetOfCode(w,[...Object.keys(JA_SETS),...Object.keys(JA_MORE),...jaNew.map(s=>s.id)]));
    if(coded){
      const got=await searchJapanese(coded.rest,want,coded.ids[0],rarity);
      if(got.found)return got;
    }
    return searchJapanese(words.join(" "),want,set,rarity);
  }
  const ask=(name,setId)=>getJSON("cards?"+[name&&"name="+encodeURIComponent(name),setId&&"set.id=eq:"+encodeURIComponent(setId),rarity&&"rarity=eq:"+encodeURIComponent(rarity)].filter(Boolean).join("&"))
    .then(list=>list.filter(c=>!PHONE.test(c.id)&&(!want||num(c.localId).toLowerCase()===want)));
  const coded=codeIn(setsOfCode);
  if(coded){
    // only "SCR" typed: that set alone, not also every name holding "scr"
    const [byCode,plain]=await Promise.allSettled([Promise.all(coded.ids.map(id=>ask(coded.rest,id))).then(x=>x.flat()),coded.alone?[]:ask(words.join(" "))]);
    if(byCode.status==="rejected"&&plain.status==="rejected")throw byCode.reason;
    const first=byCode.value||[];
    const seen=new Set(first.map(c=>c.id));
    const all=[...first,...(plain.value||[]).reverse().filter(c=>!seen.has(c.id))];
    return {found:all.length,list:all.slice(0,300)};
  }
  const all=await ask(words.join(" "),set);
  return {found:all.length,list:(set&&!words.length?all:all.reverse()).slice(0,300)};   // a whole set stays in card-number order
}
// English words are turned into Pokédex numbers, since Japanese cards have Japanese names.
// Japanese typed directly is searched as it is.
async function searchJapanese(name,want,set,rarity){
  const filters=[set&&"set.id=eq:"+encodeURIComponent(set),rarity&&"rarity=eq:"+encodeURIComponent(rarity)];
  const ask=first=>getJSON("cards?"+[first,...filters].filter(Boolean).join("&"),"ja");
  let all,fits=()=>true;
  if(!name)all=await ask();
  else if(/[^\u0000-\u024f’]/.test(name))all=await ask("name="+encodeURIComponent(name));
  else{
    const match=matchSpecies(await loadSpecies(),name);
    fits=match.fits;
    all=(await Promise.all(match.found.map(async s=>(await ask("dexId=eq:"+s.dex)).map(c=>({...c,en:englishName(c.name,s.name)}))))).flat();
  }
  const order=[...Object.keys(JA_SETS),...Object.keys(JA_MORE),...jaNew.map(s=>s.id).reverse()];
  const offered=new Set(order);
  all=all.filter(c=>offered.has(setIdOf(c))&&fits(c.name)&&(!want||num(c.localId).toLowerCase()===want)).map(c=>({...c,image:jaPicture(c)}));
  if(name)all.sort((a,b)=>order.indexOf(setIdOf(b))-order.indexOf(setIdOf(a)));   // newest first
  return {found:all.length,list:all.slice(0,300)};
}
// The card comes from the copy kept on this device when there is one (cardstore.js), so a card opened before
// opens offline too. Its year: the set's release date, asked once, else the one kept for My Dex.
export async function loadCard(id,lang="en"){
  const kept=await getCard(id,lang);
  if(!kept)throw new Error("not found");
  const card={...kept};
  if(lang==="ja")card.image=jaPicture(card);
  const set=await getSet(card.set.id,lang).catch(()=>({})); // asked once per set (a shared binder opens many cards of one set)
  rememberEra(lang,card.set.id,set.serie?.name); // its era, from the same answer: no extra download
  if(/^\d{4}-\d{2}-\d{2}/.test(set.releaseDate||""))rememberSetDate(lang,card.set.id,set.releaseDate.slice(0,10));
  const year=(set.releaseDate||savedSetDates()[lang+":"+card.set.id]||"").slice(0,4);
  const pokemon=lang==="ja"&&card.dexId?.length?((await loadSpecies().catch(()=>null))?.[card.dexId[0]-1]||""):"";
  return pickOf(card,year,lang,pokemon);
}
// loadCard's answer from a card (TCGdex's shape) that is already known, e.g. from Advance Finder's database.
// pokemon: the English name of a Japanese Pokémon card ("" when not known: the name stays Japanese)
export function pickOf(card,year,lang,pokemon=""){
  if(lang!=="ja")return {card,year,name:card.name,setName:card.set.name,language:"English",url:chartingURL(card),sure:chartingSure(card)};
  // Trainer and Energy cards have no Pokédex number: the name stays Japanese until the user types it in English
  const name=pokemon?englishName(card.name,pokemon):card.name;
  // A new set's PriceCharting link is a search until the set gets its PriceCharting name (japaneseURL)
  const fixed=chartingFix(card.id); // a page fixed by hand for this card
  return {card,year,name,needsName:!pokemon&&!fixed,setName:jaName(card.set.id)?.[0]||card.set.name,language:"Japanese",
    searchLink:!fixed&&!jaName(card.set.id)?.[1],sure:Boolean(fixed||jaName(card.set.id)?.[1]),
    url:fixed||(pokemon?japaneseURL(card.set.id,name,num(card.localId)):"")};
}
// Every card of one set, for My Dex (to show the ones you are missing)
const sets={};
// Set logos and symbols, shown in My Dex: one list for all English sets, asked once: { setId: {logo, symbol} }.
// TCGdex has no Japanese logos, and new sets can lack one for a while. The pictures are kept for offline use
// like card pictures (sw.js).
let logos=null;
export function loadSetLogos(){
  return logos||(logos=getJSON("sets").then(list=>Object.fromEntries(list.filter(s=>s.logo||s.symbol)
    .map(s=>[s.id,{logo:s.logo?`${s.logo}.webp`:"",symbol:s.symbol?`${s.symbol}.webp`:""}]))).catch(e=>{logos=null;throw e}));
}
// One set's full answer from TCGdex, asked once: its card list (loadSet) and its release date (loadSetDates)
const setAnswers={};
// Kept on this device too (cardstore.js): a set opened before opens at once, offline too; a newer answer is
// asked in the background at most once a day.
function getSet(setId,lang){
  const key=lang+":"+setId;
  return setAnswers[key]||(setAnswers[key]=getKept("setlist:"+key,()=>getJSON("sets/"+encodeURIComponent(setId),lang)).catch(e=>{delete setAnswers[key];throw e}));
}
// Release dates of sets, for My Dex's order (newest first): { "en:me06": "2026-11-06" }. A release date never
// changes, so each is asked once and kept in this browser; after that the order is instant, offline too.
const DATES="dexSetDates";
const ERAS="dexSetEras"; // the era TCGdex names for an English set, for sets the app can't tell from their code
const saved=(key)=>{try{const x=JSON.parse(localStorage.getItem(key)||"{}");return x&&typeof x==="object"&&!Array.isArray(x)?x:{}}catch{return {}}};
export const savedSetDates=()=>saved(DATES);
export const savedSetEras=()=>saved(ERAS);
// The era of a set from its id (English and Japanese ids), with no download: covers nearly every set. The few it
// can't tell (Miscellaneous promos, Legendary Collection, …) use the era TCGdex named when the set was last asked.
const SERIES=[
  [/^(me\d|m\d|mf$|m-p$|mbg$|mc$|mep$|mee$|30th)/i,"Mega Evolution"],
  [/^(sv|mfb$|wcs23$|\d{4}sv$)/i,"Scarlet & Violet"],
  [/^(swsh|s\d|cel25|fut20|\d{4}swsh$)/i,"Sword & Shield"],
  [/^(sm|det1$|tk-sm|\d{4}sm$)/i,"Sun & Moon"],
  [/^(xy|g1$|dc1$|cp\d|tk-xy|\d{4}xy$)/i,"XY"],
  [/^(bw|dv1$|ebb$|tk-bw|\d{4}bw$)/i,"Black & White"],
  [/^(hgss|col1$|l\d|ll$|tk-hs)/i,"HeartGold & SoulSilver"],
  [/^(pl\d|ru1$)/i,"Platinum"],
  [/^(dp|tk-dp)/i,"Diamond & Pearl"],
  [/^(ex\d|exu$|pcg|adv|pop\d|np$|tk-ex)/i,"EX"],
  [/^(ecard|e\d$|bog$)/i,"e-Card"],
  [/^(neo|si1$)/i,"Neo"],
  [/^gym/i,"Gym"],
  [/^(base|pmcg)/i,"Original series"],
];
export const seriesOf=(setId)=>(setId?SERIES.find(([re])=>re.test(setId))?.[1]||"":"");
export const eraOf=(setId,lang="en")=>seriesOf(setId)||(setId&&savedSetEras()[(lang||"en")+":"+setId])||"";
function rememberEra(lang,setId,name){
  if(lang==="ja"||!setId||!name||seriesOf(setId)||savedSetEras()[lang+":"+setId])return;
  try{localStorage.setItem(ERAS,JSON.stringify({...savedSetEras(),[lang+":"+setId]:String(name)}))}catch{/* not kept */}
}
// A set's release date, kept when a card of it is opened (so its year shows offline later)
function rememberSetDate(lang,setId,date){
  if(!setId||savedSetDates()[lang+":"+setId]===date)return;
  try{localStorage.setItem(DATES,JSON.stringify({...savedSetDates(),[lang+":"+setId]:date}))}catch{/* not kept */}
}
// missed (optional): gets the keys TCGdex couldn't be reached for, so a page can tell "offline" from "no date"
export async function loadSetDates(groups,missed){
  const want=groups.filter(g=>g.setId&&!savedSetDates()[g.lang+":"+g.setId]);
  if(!want.length)return savedSetDates();
  const found={},eras={};
  for(let i=0;i<want.length;i+=4){ // a few at a time
    await Promise.all(want.slice(i,i+4).map(g=>getSet(g.setId,g.lang).then(s=>{
      if(/^\d{4}-\d{2}-\d{2}/.test(s.releaseDate||""))found[g.lang+":"+g.setId]=s.releaseDate.slice(0,10);
      if(g.lang==="en"&&s.serie?.name)eras[g.lang+":"+g.setId]=String(s.serie.name);
    }).catch(()=>{missed?.push(g.lang+":"+g.setId)})));
  }
  const all={...savedSetDates(),...found};
  try{localStorage.setItem(DATES,JSON.stringify(all));localStorage.setItem(ERAS,JSON.stringify({...savedSetEras(),...eras}))}catch{}
  return all;
}
// One set's release date, for its page: "2026-11-14", or "" when TCGdex has none; kept like the ones above. Throws
// when TCGdex can't be reached, so the page can say so instead of "not known".
export async function loadSetDate(setId,lang="en"){
  const key=lang+":"+setId,kept=savedSetDates()[key];
  if(kept)return kept;
  const s=await getSet(setId,lang),d=/^\d{4}-\d{2}-\d{2}/.test(s.releaseDate||"")?s.releaseDate.slice(0,10):"";
  if(d)try{localStorage.setItem(DATES,JSON.stringify({...savedSetDates(),[key]:d}))}catch{}
  return d;
}
export function loadSet(setId,lang="en"){
  const key=lang+":"+setId;
  return sets[key]||(sets[key]=getSet(setId,lang).then(s=>(s.cards||[]).map(c=>{
    const image=lang==="ja"?jaPicture(c):c.image;
    return {cardId:c.id,number:String(c.localId),name:c.name,img:image?`${image}/low.webp`:""};
  })).catch(e=>{delete sets[key];throw e}));
}
// How many prints a set has for a master set (every card in each of its plain versions: normal, holo, reverse holo,
// 1st edition), from TCGdex's count; 0 when unknown
export function loadSetPrints(setId,lang="en"){
  return getSet(setId,lang).then(s=>{const n=s.cardCount||{};return ["normal","holo","reverse","firstEd"].reduce((t,k)=>t+(Number.isFinite(+n[k])?+n[k]:0),0)});
}
// Everything kept about a picked card (loadCard's answer): the label fields, its picture, and the ids that let
// My Dex group it by set. Used by Find card and by the window of a card you don't own yet.
export function cardDetails(pick,typedName=""){
  const c=pick.card;
  return {...labelFields(pick),name:pick.needsName&&typedName?typedName:pick.name,img:c.image?`${c.image}/low.webp`:"",
    cardId:c.id,setId:c.set.id,lang:pick.language==="Japanese"?"ja":"en",number:String(c.localId),
    setCount:c.set.cardCount?.total||c.set.cardCount?.official||0,link:pick.url||"",
    rarityName:rarityName(c.rarity),year:String(pick.year||""),illustrator:String(c.illustrator||""),
    category:String(c.category||""),types:(c.types||[]).map(String).slice(0,2)};
}
// "special illustration rare" → "Special Illustration Rare"
export const rarityName=r=>String(r||"").replace(/(^|\s)\p{Ll}/gu,m=>m.toUpperCase());
// The rarity's name from the label's short code (cards saved before rarity names were kept)
const CODE_NAME=Object.fromEntries(Object.entries(RARITY).reverse().map(([n,c])=>[c,n]));
export const rarityFromCode=code=>CODE_NAME[code]?rarityName(CODE_NAME[code]):"";
// The label fields filled from a picked card
function labelFields({card:c,year,name,setName,language}){
  const total=c.set.cardCount&&c.set.cardCount.official;
  const type=String((c.types||[])[0]||"").toLowerCase();
  return {
    name, s1:setName,
    s2:[`#${c.localId}${total&&/^\d+$/.test(c.localId)?"/"+String(total).padStart(3,"0"):""}`,year,language].filter(Boolean).join(" · "),
    // never keep the previous card's rarity: no matching symbol means no rarity box
    rarity:RARITY[String(c.rarity||"").toLowerCase()]||(/promo/i.test(c.set.name)?"promo":"none"),
    style:type==="darkness"?"dark":type==="colorless"?"normal":(STYLES[type]?type:"classic"),
  };
}
