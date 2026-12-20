import { STYLES } from "./label";
import { JA_SETS, englishName, japaneseURL, loadSpecies, matchSpecies } from "./japan";

// TCGdex has some Scarlet & Violet pictures it does not list. A wrong guess just shows "No picture".
const jaPicture = (c) => c.image || (/^SV/.test(c.id) && !/^SV-P/.test(c.id) ? `https://assets.tcgdex.net/ja/SV/${setIdOf(c)}/${c.localId}` : "");

const API="https://api.tcgdex.net/v2/";
const getJSON=async(u,lang="en")=>{const r=await fetch(API+lang+"/"+u);if(!r.ok)throw new Error(r.status);return r.json()};
export const num=id=>String(id).replace(/^0+(?=\d)/,"");
export const setIdOf=c=>c.id.slice(0,-(String(c.localId).length+1));
const RARITY={"common":"c","uncommon":"u","rare":"r","rare holo":"r","holo rare":"r","double rare":"rr","illustration rare":"ir","ultra rare":"ur",
  "special illustration rare":"sir","hyper rare":"hr","mega hyper rare":"mhr","shiny rare":"shr","shiny ultra rare":"shur",
  "ace spec rare":"ace","futuristic rare":"fur","black white rare":"bwr","mega attack rare":"ma","promo":"promo"};
const PHONE=/^(A\d|B\d|P-)/;   // set ids of the phone game (A1, B1, P-A)
// Set and rarity lists, loaded once per language. Japanese only offers the sets in JA_SETS.
const lists={};
export function loadLists(lang="en"){
  return lists[lang]||(lists[lang]=Promise.all([lang==="ja"?Object.entries(JA_SETS).map(([id,[name]])=>({id,name})):getJSON("sets"),getJSON("rarities",lang)]).then(([sets,rarities])=>({
    setNames:Object.fromEntries(sets.map(s=>[s.id,s.name])),
    sets:sets.filter(s=>!PHONE.test(s.id)).reverse(),
    rarities:rarities.filter(r=>!/diamond|star$|crown|(one|two) shiny|^none$/i.test(r)),
  })).catch(e=>{delete lists[lang];throw e}));
}
// PriceCharting's address: /game/pokemon-<set>/<card name>-<number>
const slug=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9&'’]+/g,"-").replace(/^-+|-+$/g,"");
const SETSLUG={"151":"scarlet-&-violet-151"};
function chartingURL(c){
  const set=/promo/i.test(c.set.name)?"promo":(SETSLUG[c.set.name]||slug(c.set.name));
  return `https://www.pricecharting.com/game/pokemon-${set}/${slug(c.name)}-${num(c.localId).toLowerCase()}`;
}

// Returns {list, found}. A set or a rarity on its own is enough to search.
export async function searchCards(text,set,rarity,lang="en"){
  const words=text.trim().split(/\s+/).filter(Boolean);
  // a last word holding a digit ("238", "TG05", "223/197") is the card number
  const numberOf=w=>num(w.replace(/^#/,"").split("/")[0]).toLowerCase();
  let want="";
  if(words.length>1&&/\d/.test(words[words.length-1]))want=numberOf(words.pop());
  else if(words.length===1&&/^#?\d/.test(words[0])&&set)want=numberOf(words.pop());
  if(!words.length&&!set&&!rarity)return null;
  if(lang==="ja")return searchJapanese(words.join(" "),want,set,rarity);
  const query=[words.length&&"name="+encodeURIComponent(words.join(" ")),set&&"set.id=eq:"+encodeURIComponent(set),rarity&&"rarity=eq:"+encodeURIComponent(rarity)].filter(Boolean).join("&");
  const all=(await getJSON("cards?"+query)).filter(c=>!PHONE.test(c.id)&&(!want||num(c.localId).toLowerCase()===want));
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
  const order=Object.keys(JA_SETS);
  all=all.filter(c=>JA_SETS[setIdOf(c)]&&fits(c.name)&&(!want||num(c.localId).toLowerCase()===want)).map(c=>({...c,image:jaPicture(c)}));
  if(name)all.sort((a,b)=>order.indexOf(setIdOf(b))-order.indexOf(setIdOf(a)));   // newest first
  return {found:all.length,list:all.slice(0,300)};
}
export async function loadCard(id,lang="en"){
  const card=await getJSON("cards/"+encodeURIComponent(id),lang);
  if(lang==="ja")card.image=jaPicture(card);
  const set=await getJSON("sets/"+encodeURIComponent(card.set.id),lang).catch(()=>({}));
  const year=(set.releaseDate||"").slice(0,4);
  if(lang!=="ja")return {card,year,name:card.name,setName:card.set.name,language:"English",url:chartingURL(card)};
  // Trainer and Energy cards have no Pokédex number: the name stays Japanese until the user types it in English
  const pokemon=card.dexId?.length?(await loadSpecies())[card.dexId[0]-1]:"";
  const name=pokemon?englishName(card.name,pokemon):card.name;
  return {card,year,name,needsName:!pokemon,setName:JA_SETS[card.set.id]?.[0]||card.set.name,language:"Japanese",
    url:pokemon?japaneseURL(card.set.id,name,num(card.localId)):""};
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
function getSet(setId,lang){
  const key=lang+":"+setId;
  return setAnswers[key]||(setAnswers[key]=getJSON("sets/"+encodeURIComponent(setId),lang).catch(e=>{delete setAnswers[key];throw e}));
}
// Release dates of sets, for My Dex's order (newest first): { "en:me06": "2026-11-06" }. A release date never
// changes, so each is asked once and kept in this browser; after that the order is instant, offline too.
const DATES="dexSetDates";
const ERAS="dexSetEras"; // the era TCGdex names for an English set, for sets the app can't tell from their code
const saved=(key)=>{try{const x=JSON.parse(localStorage.getItem(key)||"{}");return x&&typeof x==="object"&&!Array.isArray(x)?x:{}}catch{return {}}};
export const savedSetDates=()=>saved(DATES);
export const savedSetEras=()=>saved(ERAS);
export async function loadSetDates(groups){
  const want=groups.filter(g=>g.setId&&!savedSetDates()[g.lang+":"+g.setId]);
  if(!want.length)return savedSetDates();
  const found={},eras={};
  for(let i=0;i<want.length;i+=4){ // a few at a time
    await Promise.all(want.slice(i,i+4).map(g=>getSet(g.setId,g.lang).then(s=>{
      if(/^\d{4}-\d{2}-\d{2}/.test(s.releaseDate||""))found[g.lang+":"+g.setId]=s.releaseDate.slice(0,10);
      if(g.lang==="en"&&s.serie?.name)eras[g.lang+":"+g.setId]=String(s.serie.name);
    }).catch(()=>{})));
  }
  const all={...savedSetDates(),...found};
  try{localStorage.setItem(DATES,JSON.stringify(all));localStorage.setItem(ERAS,JSON.stringify({...savedSetEras(),...eras}))}catch{}
  return all;
}
export function loadSet(setId,lang="en"){
  const key=lang+":"+setId;
  return sets[key]||(sets[key]=getSet(setId,lang).then(s=>(s.cards||[]).map(c=>{
    const image=lang==="ja"?jaPicture(c):c.image;
    return {cardId:c.id,number:String(c.localId),name:c.name,img:image?`${image}/low.webp`:""};
  })).catch(e=>{delete sets[key];throw e}));
}
// Everything kept about a picked card (loadCard's answer): the label fields, its picture, and the ids that let
// My Dex group it by set. Used by Find card and by the window of a card you don't own yet.
export function cardDetails(pick,typedName=""){
  const c=pick.card;
  return {...labelFields(pick),name:pick.needsName&&typedName?typedName:pick.name,img:c.image?`${c.image}/low.webp`:"",
    cardId:c.id,setId:c.set.id,lang:pick.language==="Japanese"?"ja":"en",number:String(c.localId),
    setCount:c.set.cardCount?.total||c.set.cardCount?.official||0,link:pick.url||"",
    rarityName:rarityName(c.rarity),year:String(pick.year||""),illustrator:String(c.illustrator||"")};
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
