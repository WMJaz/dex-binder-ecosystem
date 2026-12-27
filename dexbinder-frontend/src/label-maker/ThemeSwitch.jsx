import { useEffect, useRef, useState } from "react";
import { cn } from "cn";

// The side menu's day and night switch (V 1.11.6): a lilac sky with a violet sun for light mode, a charcoal sky with a
// red moon and yellow stars for dark mode. The sun stretches as it slides across and becomes the moon (a dark circle
// covers part of it), clouds drift off and stars come out. Only colors and simple shapes: no characters.
// Shiny (V 1.11.7): each flip has a 1 in 5 chance (SHINY) of landing in rare colors instead: a blue sun on a green sky,
// or a golden moon with blue stars. A shiny flip bursts with light rays, gold stars and blue twinkles (kept small on
// the right, where the menu's edge is). A shiny stays
// shiny (kept in "dexThemeShiny") until the next flip. Only the switch changes; the app keeps its own colors.
// The whole menu row is the switch (SideMenu.jsx); this is only its picture. Phones set to reduce motion: no movement.
export const SHINY = 0.2;
// shiny: rare colors; burst: changes on each shiny flip (plays the sparkle once)
export function ThemeSwitch({ dark, shiny, burst }) {
  const [stretch, setStretch] = useState(false);
  const [sparkle, setSparkle] = useState(false);
  const first = useRef(true);
  const firstBurst = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false); // no stretch when the menu first shows
    setStretch(false);
    const go = requestAnimationFrame(() => setStretch(true));
    const done = setTimeout(() => setStretch(false), 650);
    return () => (cancelAnimationFrame(go), clearTimeout(done));
  }, [dark]);
  useEffect(() => {
    if (firstBurst.current) return void (firstBurst.current = false); // a kept shiny doesn't burst on opening
    if (!burst) return;
    // the sparkle's pieces are remade for each burst (key below), so a shiny flip right after another still plays
    setSparkle(true);
    const done = setTimeout(() => setSparkle(false), 1800);
    return () => clearTimeout(done);
  }, [burst]);
  return (
    <span className={cn("dn-switch", dark && "dn-on", shiny && "dn-shiny", sparkle && "dn-burst")} aria-hidden="true" data-theme-switch={dark ? "dark" : "light"} data-shiny={shiny ? "1" : undefined}>
      <span className="dn-clip">
        <span className="dn-day" />
        <span className="dn-night" />
        <span className="dn-cloud" style={{ width: 11, height: 5, left: 33, top: 6 }} />
        <span className="dn-cloud" style={{ width: 8, height: 4, left: 41, top: 17 }} />
        <span className="dn-spark dn-spark-day" style={{ left: 28, top: 14, fontSize: 6 }}>✦</span>
        <span className="dn-spark dn-spark-night" style={{ left: 7, top: 4, fontSize: 7 }}>✦</span>
        <span className="dn-spark dn-spark-night" style={{ left: 18, top: 15, fontSize: 6 }}>✦</span>
        <span className="dn-spark dn-spark-night" style={{ left: 5, top: 16, fontSize: 4 }}>✦</span>
        <span className={cn("dn-knob", stretch && "dn-go")}>
          <span className="dn-cover" />
        </span>
      </span>
      {/* the shiny sparkle: rays, gold stars and blue twinkles out from the sun or moon */}
      <span className="dn-fx" key={burst || 0}>
        <svg width="1" height="1">
          <circle className="dn-flash" r="14" fill="#fffbe0" />
          <g stroke="#ffe680" strokeWidth="2" strokeLinecap="round">
            {[-20, 40, 100, 160, 215, 280].map((a, i) => (
              <line key={a} className="dn-ray" x1="6" y1="0" x2={i % 2 ? 22 : 26} y2="0" style={{ "--a": `${a}deg` }} />
            ))}
          </g>
          <g fill="#ffd23f" stroke="#fff6c0" strokeWidth=".6">
            {[
              [-30, -18, 120, 0.5, 6],
              [20, -16, -100, 0.55, 5],
              [-24, 18, 80, 0.6, 5],
              [18, 18, 150, 0.5, 6],
            ].map(([x, y, r, d, s]) => (
              <path key={`${x}${y}`} className="dn-bit" style={{ "--x": `${x}px`, "--y": `${y}px`, "--r": `${r}deg`, "--d": `${d}s` }} d={star(s)} />
            ))}
          </g>
          <g fill="#bff4ff">
            {[
              [-8, -26, 45, 0.6, 5],
              [12, 25, -45, 0.65, 4],
              [22, 0, 90, 0.7, 4],
              [-38, 0, -90, 0.7, 4],
            ].map(([x, y, r, d, s]) => (
              <path key={`${x}${y}`} className="dn-bit" style={{ "--x": `${x}px`, "--y": `${y}px`, "--r": `${r}deg`, "--d": `${d}s` }} d={twinkle(s)} />
            ))}
          </g>
        </svg>
      </span>
    </span>
  );
}

// a five-point star and a four-point twinkle of size s, around 0,0
const star = (s) =>
  "M" +
  Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? s * 0.42 : s;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    return `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
  }).join(" ") +
  "Z";
const twinkle = (s) => `M0,${-s} C${s * 0.12},${-s * 0.12} ${s * 0.12},${-s * 0.12} ${s},0 C${s * 0.12},${s * 0.12} ${s * 0.12},${s * 0.12} 0,${s} C${-s * 0.12},${s * 0.12} ${-s * 0.12},${s * 0.12} ${-s},0 C${-s * 0.12},${-s * 0.12} ${-s * 0.12},${-s * 0.12} 0,${-s}Z`;

// The small four-point star beside "Dark mode" while the switch is shiny
export function ShinyMark() {
  return (
    <svg viewBox="0 0 20 20" className="ml-1 inline-block size-3.5 align-[-1px]" aria-hidden="true" data-shiny-mark>
      <path d="M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0Z" fill="#2b6a7a" stroke="#fff" strokeWidth="1.2" />
      <path d="M10 6 C10.4 8.6 11.4 9.6 14 10 C11.4 10.4 10.4 11.4 10 14 C9.6 11.4 8.6 10.4 6 10 C8.6 9.6 9.6 8.6 10 6Z" fill="#fff" />
    </svg>
  );
}

// Switching the theme (V 1.11.9): the switch moves first, and the page changes once it has arrived (THEME_DELAY), so the
// switch's motion and the page's repaint never share frames. The new colors then grow as a circle from the switch over
// the whole screen (the browser's View Transitions: a picture of the new page revealed by a growing clip, done on the
// graphics chip). On a shiny flip the page waits for the sparkle too (SPARKLE_DELAY): slide, sparkle, then the circle.
// Browsers without it change at once. A second tap before then just changes the target. Reduce motion:
// the page changes at once, no circle.
export const THEME_DELAY = 600;
export const SPARKLE_DELAY = 1500; // the sparkle (0.45 s to about 1.5 s) has faded by then
export const REVEAL_MS = 550;
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
// The middle of the switch that's on screen (the side menu's or the shared page's); the top right corner if none is
function origin() {
  for (const el of document.querySelectorAll(".dn-switch")) {
    const r = el.getBoundingClientRect();
    if (r.width && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight) return [r.left + r.width / 2, r.top + r.height / 2];
  }
  return [innerWidth - 40, 40];
}
export function applyTheme(dark, delay = THEME_DELAY) {
  // While the theme changes, the page's own little color fades are off (.theme-switching in theme.css): under the circle
  // the new page is live, and ~100 elements fading their colors made the phone redraw them every frame of the circle.
  const root = document.documentElement;
  const done = () => {
    root.classList.remove("theme-switching");
    for (const el of document.querySelectorAll("[data-vt-on]")) delete el.dataset.vtOn;
  };
  const set = () => {
    root.classList.add("theme-switching");
    document.documentElement.classList.toggle("dark", dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#1a1012" : "#fff7f5"); // the browser bar matches the page
  };
  try {
    localStorage.setItem("slabTheme", dark ? "dark" : "light"); // remembered at once, even if the page closes before the change
  } catch {
    /* not remembered */
  }
  clearTimeout(applyTheme.t);
  if (reduced()) return set(), requestAnimationFrame(() => requestAnimationFrame(done));
  applyTheme.t = setTimeout(() => {
    if (!document.startViewTransition) return set(), requestAnimationFrame(() => requestAnimationFrame(done));
    // The circle is given in shares (%) of the page's picture, not px: on Android Chrome px on these pictures came out
    // about 1/devicePixelRatio the size (off the switch, too small, then a jump). A % radius counts against
    // hypot(width, height) / √2; a little extra makes sure the last corner is covered before it ends.
    const [x, y] = origin();
    const w = innerWidth;
    const h = innerHeight;
    const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)); // to the farthest corner
    const r = (far / (Math.hypot(w, h) / Math.SQRT2)) * 100 + 2;
    const at = `${((x / w) * 100).toFixed(2)}% ${((y / h) * 100).toFixed(2)}%`;
    // Bars that stick to the top while scrolling ([data-vt]: the shared page's binder card, the app's header) get their
    // own layer: in the page's picture Android Chrome drew them under the address bar (their top row went missing
    // until the change ended). Their own layer is placed by where they really are; the same circle, in their own %.
    // Only a bar nothing covers (in the app the side menu lies over the header: a layer of its own would draw it on top).
    const bars = [...document.querySelectorAll("[data-vt]")]
      .map((el) => [el, el.getBoundingClientRect()])
      .filter(([el, b]) => {
        if (!b.width || b.bottom <= 0 || b.top >= h) return false;
        const hit = document.elementFromPoint(b.left + b.width / 2, Math.max(1, b.top) + Math.min(b.height, h) / 2);
        return hit && el.contains(hit);
      });
    for (const [el] of bars) el.dataset.vtOn = el.dataset.vt;
    root.classList.add("theme-switching"); // before the old picture is taken: the bars' layers exist on both sides
    const grow = (pseudo, keyframes) =>
      root.animate({ clipPath: keyframes }, { duration: REVEAL_MS, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: pseudo });
    const reveal = document.startViewTransition(set);
    reveal.ready
      .then(() => {
        grow("::view-transition-new(root)", [`circle(0% at ${at})`, `circle(${r.toFixed(2)}% at ${at})`]);
        for (const [el, b] of bars) {
          // in shares of the bar's own box too: px came out about 1/devicePixelRatio the size on the phone
          const c = `${(((x - b.left) / b.width) * 100).toFixed(2)}% ${(((y - b.top) / b.height) * 100).toFixed(2)}%`;
          const rb = ((far + 4) / (Math.hypot(b.width, b.height) / Math.SQRT2)) * 100;
          grow(`::view-transition-new(vt-${el.dataset.vt})`, [`circle(0% at ${c})`, `circle(${rb.toFixed(2)}% at ${c})`]);
        }
      })
      .catch(() => {}); // skipped (a second change came first): the colors are already right
    reveal.finished.finally(done);
  }, delay);
}
