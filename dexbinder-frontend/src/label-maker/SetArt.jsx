// Set logos and the app's own set badge, shared by My Dex and the card windows. Logos come from TCGdex (English
// sets only: TCGdex has no Japanese logos) and are shown as they are, only to say which set a card is from.
import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { useLogoArt, usePreview, usePreviewsReady, useSlow } from "./previews";
import { loadSetLogos, seriesOf } from "./cards";
import { withCode } from "./setcodes";

// { setId: { logo, symbol } } once the list is here; null while it loads
export function useSetLogos() {
  const [logos, setLogos] = useState(null);
  useEffect(() => {
    let live = true;
    loadSetLogos()
      .then((map) => live && setLogos(map))
      .catch(() => live && setLogos({})); // offline the first time, or TCGdex down: the app's badge instead
    return () => {
      live = false;
    };
  }, []);
  return logos;
}
export const artOf = (logos, g) => (g.setId && g.lang !== "ja" ? (logos || {})[g.setId] || {} : {});

// Two letters for the badge: a number in the name if it has one (151), else the first letters of two words
function initials(name) {
  const words = String(name || "").split(/[\s\-–:&]+/).filter(Boolean);
  const number = words.find((w) => /^\d+$/.test(w));
  if (number) return number.slice(0, 3);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : Array.from(words[0] || "?").slice(0, 2).join("");
  return letters.toUpperCase();
}

// The app's own badge for a set with no logo (new sets, Japanese sets, cards typed by hand): never an imitation
// of an official logo, just the set's name in the app's colors
export function SetBadge({ name, series, big }) {
  if (!big)
    return (
      <span className="flex h-9 w-14 shrink-0 items-center justify-center rounded-lg border-2 border-gold bg-primary text-sm font-extrabold tracking-wide text-primary-foreground" aria-hidden="true">
        {initials(name)}
      </span>
    );
  return (
    <span className="mx-auto block w-full max-w-60 rounded-xl border-[3px] border-gold bg-primary px-3 py-2.5 text-center text-primary-foreground">
      {series && <span className="block text-[10px] font-bold tracking-[0.14em] uppercase opacity-90">{series}</span>}
      <span className="block text-xl leading-tight font-extrabold break-words">{name}</span>
    </span>
  );
}

// A logo or symbol with its blurry preview (previews.js) under it until it has loaded and faded in. Both pictures
// share one grid cell and the same classes, so the preview sits exactly where the logo will be. The logo itself is
// shown as it is: the preview is only a stand-in while it loads.
export function LogoImage({ src, className, wrap, onError }) {
  const preview = usePreview(src);
  const [loaded, setLoaded] = useState(false);
  const [under, setUnder] = useState(true);
  const slow = useSlow(loaded, src);
  const blur = preview && slow; // a logo saved on the phone shows at once, with no blur and no fade
  const img = useRef(null);
  useEffect(() => {
    if (img.current?.complete && img.current.naturalWidth) setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => setUnder(false), 350);
    return () => clearTimeout(t);
  }, [loaded]);
  const cell = "[grid-area:1/1]";
  return (
    <span className={cn("grid", wrap)}>
      {blur && under && <img src={preview} alt="" aria-hidden="true" draggable={false} data-preview className={cn(cell, className)} />}
      <img
        ref={img}
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        onLoad={() => setLoaded(true)}
        onError={onError}
        className={cn(cell, className, blur && "transition-opacity duration-300", !loaded && blur && "opacity-0")}
      />
    </span>
  );
}

// A set's picture: its logo; else its symbol (list only); else the app's badge. A picture that fails to load
// moves on to the next one.
// lang: a Japanese set has no TCGdex logo. Until TCGdex's set list is here (or offline without it), the logo the
// previews know is used, so the logo and its blurry preview show at once instead of the badge
export function SetArt({ art, name, setId, big, lang }) {
  const known = useLogoArt(lang === "ja" ? "" : setId);
  const ready = usePreviewsReady();
  if (!art.logo && !art.symbol) art = known;
  const [bad, setBad] = useState({});
  // the first moment after opening, before the kept logos are read: an empty space, not the letters
  if (!art.logo && !art.symbol && !ready && lang !== "ja" && setId) return <span className={big ? "mx-auto block h-20 w-full max-w-60" : "block h-10 w-16"} />;
  const fail = (src) => () => setBad((b) => ({ ...b, [src]: true }));
  const img = (src, className, wrap) => <LogoImage key={src} src={src} onError={fail(src)} className={cn("object-contain", className)} wrap={wrap} />;
  if (art.logo && !bad[art.logo]) return img(art.logo, big ? "mx-auto h-20 w-full max-w-60" : "h-10 w-16", big ? "w-full" : "shrink-0");
  if (!big && art.symbol && !bad[art.symbol]) return img(art.symbol, "size-8", "shrink-0");
  return <SetBadge name={name} series={seriesOf(setId)} big={big} />;
}

// The Set line of a card's info: the set's name (on the Set line, like the other rows), its logo underneath.
// Japanese sets and sets with no logo get the app's badge; a card typed by hand (no set id) keeps the plain name.
export function SetLine({ setId, lang, name }) {
  const logos = useSetLogos();
  const known = useLogoArt(lang === "ja" ? "" : setId);
  const [bad, setBad] = useState(false);
  if (!setId) return name;
  const shown = withCode(name, lang, setId); // "Stellar Crown (SCR)"
  const logo = !bad && (artOf(logos, { setId, lang }).logo || known.logo);
  if (logos === null && lang !== "ja" && !logo) return shown; // the logo list is on its way: the name until then, no flicker
  return (
    <span className="flex flex-col items-start gap-1.5">
      <span>{shown}</span>
      {logo ? (
        <LogoImage key={logo} src={logo} onError={() => setBad(true)} className="h-12 w-auto max-w-44 object-contain object-left" />
      ) : (
        <SetBadge name={name} />
      )}
    </span>
  );
}
