import { STYLES } from "./label";

const API="https://api.tcgdex.net/v2/en/";
const getJSON=async u=>{const r=await fetch(API+u);if(!r.ok)throw new Error(r.status);return r.json()};
export const num=id=>String(id).replace(/^0+(?=\d)/,"");
export const setIdOf=c=>c.id.slice(0,-(String(c.localId).length+1));
const RARITY={"common":"c","uncommon":"u","rare":"r","rare holo":"r","holo rare":"r","double rare":"rr","illustration rare":"ir","ultra rare":"ur",
  "special illustration rare":"sir","hyper rare":"hr","mega hyper rare":"mhr","shiny rare":"shr","shiny ultra rare":"shur",
  "ace spec rare":"ace","futuristic rare":"fur","black white rare":"bwr","mega attack rare":"ma","promo":"promo"};
const PHONE=/^(A\d|B\d|P-)/;   // set ids of the phone game (A1, B1, P-A)
// Set and rarity lists, loaded once
let lists=null;
export function loadLists(){
  return lists||(lists=Promise.all([getJSON("sets"),getJSON("rarities")]).then(([sets,rarities])=>({
    setNames:Object.fromEntries(sets.map(s=>[s.id,s.name])),
    sets:sets.filter(s=>!PHONE.test(s.id)).reverse(),
    rarities:rarities.filter(r=>!/diamond|star$|crown|(one|two) shiny|^none$/i.test(r)),
  })).catch(e=>{lists=null;throw e}));
}
// PriceCharting's address: /game/pokemon-<set>/<card name>-<number>
const slug=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9&'’]+/g,"-").replace(/^-+|-+$/g,"");
const SETSLUG={"151":"scarlet-&-violet-151"};
function chartingURL(c){
  const set=/promo/i.test(c.set.name)?"promo":(SETSLUG[c.set.name]||slug(c.set.name));
  return `https://www.pricecharting.com/game/pokemon-${set}/${slug(c.name)}-${num(c.localId).toLowerCase()}`;
}

// Returns {list, found}. A set or a rarity on its own is enough to search.
export async function searchCards(text,set,rarity){
  const words=text.trim().split(/\s+/).filter(Boolean);
  // a last word holding a digit ("238", "TG05", "223/197") is the card number
  const numberOf=w=>num(w.replace(/^#/,"").split("/")[0]).toLowerCase();
  let want="";
  if(words.length>1&&/\d/.test(words[words.length-1]))want=numberOf(words.pop());
  else if(words.length===1&&/^#?\d/.test(words[0])&&set)want=numberOf(words.pop());
  if(!words.length&&!set&&!rarity)return null;
  const query=[words.length&&"name="+encodeURIComponent(words.join(" ")),set&&"set.id=eq:"+encodeURIComponent(set),rarity&&"rarity=eq:"+encodeURIComponent(rarity)].filter(Boolean).join("&");
  const all=(await getJSON("cards?"+query)).filter(c=>!PHONE.test(c.id)&&(!want||num(c.localId).toLowerCase()===want));
  return {found:all.length,list:(set&&!words.length?all:all.reverse()).slice(0,300)};   // a whole set stays in card-number order
}
export async function loadCard(id){
  const card=await getJSON("cards/"+encodeURIComponent(id));
  const set=await getJSON("sets/"+encodeURIComponent(card.set.id)).catch(()=>({}));
  return {card,year:(set.releaseDate||"").slice(0,4),url:chartingURL(card)};
}
// The label fields filled from a picked card
export function labelFields({card:c,year}){
  const total=c.set.cardCount&&c.set.cardCount.official;
  const type=String((c.types||[])[0]||"").toLowerCase();
  return {
    name:c.name, s1:c.set.name,
    s2:[`#${c.localId}${total&&/^\d+$/.test(c.localId)?"/"+String(total).padStart(3,"0"):""}`,year,"English"].filter(Boolean).join(" · "),
    // never keep the previous card's rarity: no matching symbol means no rarity box
    rarity:RARITY[String(c.rarity||"").toLowerCase()]||(/promo/i.test(c.set.name)?"promo":"none"),
    style:type==="darkness"?"dark":(type&&STYLES[type]?type:"classic"),
  };
}
