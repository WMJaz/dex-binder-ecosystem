import { useEffect, useRef, useState } from "react";
import { cn } from "cn";

// The side menu's day and night switch (V 1.11.6): a lilac sky with a violet sun for light mode, a charcoal sky with a
// red moon and yellow stars for dark mode. The sun stretches as it slides across and becomes the moon (a dark circle
// covers part of it), clouds drift off and stars come out. Only colors and simple shapes: no characters.
// The whole menu row is the switch (SideMenu.jsx); this is only its picture. Phones set to reduce motion: no movement.
export function ThemeSwitch({ dark }) {
  const [stretch, setStretch] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false); // no stretch when the menu first shows
    setStretch(false);
    const go = requestAnimationFrame(() => setStretch(true));
    const done = setTimeout(() => setStretch(false), 650);
    return () => (cancelAnimationFrame(go), clearTimeout(done));
  }, [dark]);
  return (
    <span className={cn("dn-switch", dark && "dn-on")} aria-hidden="true" data-theme-switch={dark ? "dark" : "light"}>
      <span className="dn-day" />
      <span className="dn-night" />
      <span className="dn-cloud" style={{ width: 15, height: 7, left: 44, top: 8 }} />
      <span className="dn-cloud" style={{ width: 10, height: 5, left: 55, top: 23 }} />
      <span className="dn-spark dn-spark-day" style={{ left: 37, top: 20, fontSize: 8 }}>✦</span>
      <span className="dn-spark dn-spark-night" style={{ left: 9, top: 6, fontSize: 9 }}>✦</span>
      <span className="dn-spark dn-spark-night" style={{ left: 24, top: 20, fontSize: 7 }}>✦</span>
      <span className="dn-spark dn-spark-night" style={{ left: 7, top: 22, fontSize: 5 }}>✦</span>
      <span className={cn("dn-knob", stretch && "dn-go")}>
        <span className="dn-cover" />
      </span>
    </span>
  );
}

// Switching the theme: the whole app fades between light and dark for a moment (not on reduce motion)
export function fadeTheme() {
  if (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const root = document.documentElement;
  root.classList.add("theme-fade");
  clearTimeout(fadeTheme.t);
  fadeTheme.t = setTimeout(() => root.classList.remove("theme-fade"), 450);
}
