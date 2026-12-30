import qrcode from "qrcode-generator";
import { versionName } from "./versions";

export const STYLES={
  classic:{n:"Classic white",bgc:"#ffffff",txt:"#14171f",stripe:"#1f3a93",bd:"#1f3a93",tagbg:"#1f3a93",tagtx:"#fff"},
  fire:{n:"Fire",bgc:"#fff4ee",txt:"#3a120a",stripe:"#e4532c",bd:"#e4532c",tagbg:"#e4532c",tagtx:"#fff"},
  water:{n:"Water",bgc:"#eef6ff",txt:"#0b2747",stripe:"#2f80ed",bd:"#2f80ed",tagbg:"#2f80ed",tagtx:"#fff"},
  grass:{n:"Grass",bgc:"#f0faee",txt:"#123a14",stripe:"#3fa34d",bd:"#3fa34d",tagbg:"#3fa34d",tagtx:"#fff"},
  lightning:{n:"Lightning",bgc:"#fffbe6",txt:"#3b2f00",stripe:"#f2c200",bd:"#d4a900",tagbg:"#f2c200",tagtx:"#2a2100"},
  psychic:{n:"Psychic",bgc:"#fbf0fb",txt:"#3d0f3d",stripe:"#b44fb4",bd:"#b44fb4",tagbg:"#b44fb4",tagtx:"#fff"},
  fighting:{n:"Fighting",bgc:"#fbf3ec",txt:"#3a2210",stripe:"#b2622b",bd:"#b2622b",tagbg:"#b2622b",tagtx:"#fff"},
  dark:{n:"Dark",bgc:"#1c1f26",txt:"#f2f3f5",stripe:"#7d8597",bd:"#9aa1b0",tagbg:"#f2f3f5",tagtx:"#1c1f26"},
  dragon:{n:"Dragon",bgc:"#f8f5e6",txt:"#2b2708",stripe:"#8d7b16",bd:"#8d7b16",tagbg:"#8d7b16",tagtx:"#fff"},
  fairy:{n:"Fairy",bgc:"#fff0f6",txt:"#4a0d2c",stripe:"#e0609a",bd:"#e0609a",tagbg:"#e0609a",tagtx:"#fff"},
  normal:{n:"Normal",bgc:"#f4f3f0",txt:"#26241f",stripe:"#8f8a80",bd:"#8f8a80",tagbg:"#8f8a80",tagtx:"#fff"},
  holo:{n:"Holo shine",bgc:"#fff",txt:"#1d1d2b",stripe:"linear-gradient(#ff7ab6,#7ab8ff,#7affc1,#ffe27a)",bd:"#8a7bd8",tagbg:"#1d1d2b",tagtx:"#fff",holo:1}
};
const G='';
const SP=(()=>{let p=[];for(let i=0;i<10;i++){const r=i%2?2:4.7,a=-Math.PI/2+i*Math.PI/5;p.push((5+r*Math.cos(a)).toFixed(2)+","+(5.3+r*Math.sin(a)).toFixed(2))}return p.join(" ")})();
const SH={
  star:(f,st,w)=>`<polygon points="${SP}" fill="${f}" stroke="${st}" stroke-width="${w}" stroke-linejoin="round"/>`,
  black:()=>SH.star("#16181d","#16181d",.3), white:()=>SH.star("#fff","#16181d",.6),
  gold:()=>SH.star("#e8b923","#6b4e00",.5), silver:()=>SH.star("#c9cfd6","#3f464e",.5),
  pink:()=>SH.star("#ec5aa8","#6e1047",.5), fut:()=>SH.star("#2ec4b6","#6a3fc0",.7),
  hgold:()=>SH.star("none","#b8860b",1.05),
  circle:()=>`<circle cx="5" cy="5.3" r="3.1" fill="#16181d"/>`,
  diamond:()=>`<rect x="2.3" y="2.6" width="5.4" height="5.4" transform="rotate(45 5 5.3)" fill="#16181d"/>`,
  spark:()=>`<path d="M5 .3C5.7 3.7 6.5 4.6 9.8 5.3 6.5 6 5.7 6.9 5 10.3 4.3 6.9 3.5 6 .2 5.3 3.5 4.6 4.3 3.7 5 .3Z" fill="#e8b923" stroke="#16181d" stroke-width=".6" stroke-linejoin="round"/>`
};
export const RAR={
  none:{n:"No box"}, custom:{n:"Custom text (old style)"},
  c:{n:"Common",ab:"C",s:["circle"]}, u:{n:"Uncommon",ab:"U",s:["diamond"]}, r:{n:"Rare",ab:"R",s:["black"]},
  rr:{n:"Double Rare",ab:"RR",s:["black","black"]}, ir:{n:"Illustration Rare",ab:"IR",s:["gold"]},
  ur:{n:"Ultra Rare",ab:"UR",s:["silver","silver"]}, sir:{n:"Special Illustration Rare",ab:"SIR",s:["gold","gold"]},
  hr:{n:"Hyper Rare",ab:"HR",s:["gold","gold","gold"]}, mhr:{n:"Mega Hyper Rare",ab:"MHR",s:["spark"]},
  shr:{n:"Shiny Rare",ab:"",s:["hgold"]}, shur:{n:"Shiny Ultra Rare",ab:"",s:["hgold","hgold"]},
  ace:{n:"ACE SPEC Rare",ab:"",s:["pink"]}, bwr:{n:"Black White Rare",ab:"BWR",s:["black","white"]},
  ma:{n:"Mega Attack Rare",ab:"MA",s:["ma"]}, fur:{n:"Futuristic Rare",ab:"",s:["fut"]}, promo:{n:"Promo card",ab:"",s:["promo"]}
};
function symSVG(k){
  const r=RAR[k];if(!r||!r.s)return"";
  if(r.s[0]==="ma")return `<svg viewBox="0 0 16 10" style="max-height:6.5mm"><rect x=".4" y=".8" width="15.2" height="8.6" rx="2" fill="#ffd1e6" stroke="#16181d" stroke-width=".5"/><text x="8" y="7.6" text-anchor="middle" font-family="Archivo,sans-serif" font-weight="800" font-size="6.4" fill="#16181d">MA</text></svg>`;
  if(r.s[0]==="promo")return `<svg viewBox="0 0 29 10.6">${SH.black()}<text x="11" y="7.2" font-family="Archivo,sans-serif" font-weight="800" font-size="4.3" fill="#16181d">PROMO</text></svg>`;
  const n=r.s.length,w=n*10+(n-1)*1;
  return `<svg viewBox="0 0 ${w} 10.6">${G}${r.s.map((t,i)=>`<g transform="translate(${i*11} 0)">${SH[t]()}</g>`).join("")}</svg>`;
}
// Only PriceCharting card pages get a QR code. Returns {url} or {msg}.
export function cardLink(v){
  v=String(v||"").trim();if(!v)return{};
  let u;try{u=new URL(/^https?:\/\//i.test(v)?v:"https://"+v)}catch(e){return{msg:"That is not a web link."}}
  if(!/^(www\.)?pricecharting\.com$/i.test(u.hostname))return{msg:"Paste a link from pricecharting.com."};
  if(!u.pathname.startsWith("/game/"))return{msg:"Open the card itself first, then copy its link (it contains /game/)."};
  return{url:"https://www.pricecharting.com"+u.pathname};   // tracking extras dropped: shorter link, easier to scan
}
// V 1.12.7: what a label's QR code can open. A label typed by hand: a PriceCharting card page only (as before).
// A label made from a card (it has cardId): also the card's Collectr page (or Collectr's search) or any web link of
// your own. Returns { url } (PriceCharting and Collectr pages made short, without tracking extras) or { msg }.
export function qrLink(v,fromCard){
  v=String(v||"").trim();if(!v)return{};
  if(!fromCard)return cardLink(v);
  let u;try{u=new URL(/^https?:\/\//i.test(v)?v:"https://"+v)}catch(e){return{msg:"That is not a web link."}}
  if(!/^https?:$/.test(u.protocol)||!u.hostname.includes("."))return{msg:"That is not a web link."};
  if(/^(www\.)?pricecharting\.com$/i.test(u.hostname))return cardLink(v);
  if(/^(app\.|www\.)?getcollectr\.com$/i.test(u.hostname)){
    const m=u.pathname.match(/^\/explore\/product\/(\d{1,12})(\/|$)/);
    if(m)return{url:"https://app.getcollectr.com/explore/product/"+m[1]};
    if(u.searchParams.get("query"))return{url:"https://app.getcollectr.com/?query="+encodeURIComponent(u.searchParams.get("query"))};
    return{msg:"Open the card itself first, then copy its link (it contains /explore/product/)."};
  }
  return{url:u.href};
}
export function qrSVG(text){
  const q=qrcode(0,"M");q.addData(text);q.make();
  const n=q.getModuleCount(),m=2;let d="";
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))d+=`M${c+m} ${r+m}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n+2*m} ${n+2*m}" shape-rendering="crispEdges"><path d="${d}" fill="#000"/></svg>`;
}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// A label's finished design is kept until the label changes: drawing QR codes is slow, and the preview and the
// print sheet ask for every label again and again.
const designs=new Map();
export function labelHTML(it,cut){
  const key=JSON.stringify([cut?1:0,it.style,it.rarity,it.name,it.s1,it.s2,it.note,it.big,it.small,it.link,it.cardId?1:0,it.showVersion?it.version:""]);
  let html=designs.get(key);
  if(html==null){
    html=drawLabel(it,cut);
    designs.set(key,html);
    if(designs.size>1000)designs.delete(designs.keys().next().value); // the oldest goes
  }
  return html;
}
function drawLabel(it,cut){
  const st=STYLES[it.style]||STYLES.classic;
  const vars=`--bgc:${st.bgc};--txt:${st.txt};--stripe:${st.stripe};--bd:${st.bd};--tagbg:${st.tagbg};--tagtx:${st.tagtx}`;
  const R=RAR[it.rarity];
  const tag=(R&&R.s)?`<div class="rb"><div class="sy">${symSVG(it.rarity)}</div><span>${esc(R.n)}${R.ab?" ("+R.ab+")":""}</span></div>`:(it.rarity==="custom"&&(it.big||it.small))?`<div class="tag"><b>${esc(it.big)}</b>${it.small?`<i>${esc(it.small)}</i>`:""}</div>`:"<div></div>";
  const link=qrLink(it.link,Boolean(it.cardId)).url;
  const qr=link?`<div class="qr">${qrSVG(link)}</div>`:"";
  const version=it.showVersion?versionName(it.version):""; // the card's version, when switched on in the label editor
  const html=`<div class="lbl${st.holo?" holo":""}${qr?" hasqr":""}" style="${vars}"><div class="t"><div class="nm">${esc(it.name)}</div>${it.s1?`<div class="s1">${esc(it.s1)}</div>`:""}${it.s2?`<div class="s2">${esc(it.s2)}</div>`:""}${version?`<div class="nt">${esc(version)}</div>`:""}${it.note?`<div class="nt">${esc(it.note)}</div>`:""}</div>${qr}${tag}</div>`;
  return cut?`<div class="cutw">${html}</div>`:html;
}
