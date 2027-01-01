// A phone drawer that opens small and grows with the finger (V 1.14.8; a deck's card window). Pull up: the drawer gets
// taller exactly as far as the finger moved, and once it is at its tallest the same pull scrolls what's inside. Pull
// down: back to the top of the text first, then the drawer gets smaller. Let go on the way and it glides on if
// it was thrown or moved a third of the way, else back. Swiping the top part down still closes it: that is the drawer's own (vaul).
// body: the scrolling part (a node, or null while closed or when this isn't wanted)
import { useEffect } from "react";

export const SMALL = 0.6;
const TALL = 0.9;
const SLOP = 6; // px before a touch counts as a pull
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useGrow(body) {
  useEffect(() => {
    const el = body?.closest("[data-panel]");
    if (!el) return;
    const small = () => innerHeight * SMALL;
    // as tall as what's in it, at most 90% of the screen
    const tall = () => Math.min(innerHeight * TALL, el.offsetHeight - body.clientHeight + body.scrollHeight);
    const canGrow = () => tall() > small() + 1;
    let h = 0; // the height while it moves
    let frame = 0;
    const set = (v) => {
      h = v;
      el.style.maxHeight = `${v}px`;
    };
    const rest = (big) => {
      el.style.maxHeight = `${(big ? TALL : SMALL) * 100}dvh`; // follows the screen and the content again
      el.dataset.tall = String(big);
    };
    const stop = () => cancelAnimationFrame(frame);
    const begin = () => {
      stop();
      h = el.offsetHeight;
    };
    // moves by dy (up is +): the drawer first, then the text; the other way around going down
    const move = (dy) => {
      if (dy > 0) {
        const grow = Math.min(dy, Math.max(0, tall() - h));
        if (grow) set(h + grow);
        if (dy > grow) body.scrollTop += dy - grow;
      } else {
        const back = Math.min(-dy, body.scrollTop);
        if (back) body.scrollTop -= back;
        if (-dy > back) set(Math.max(small(), h + dy + back));
      }
    };
    const glide = (big) => {
      const from = h;
      const to = big ? tall() : small();
      const ms = still() ? 0 : Math.min(320, 140 + Math.abs(to - from));
      const t0 = performance.now();
      const step = (now) => {
        const p = ms ? Math.min(1, Math.max(0, now - t0) / ms) : 1;
        set(from + (to - from) * (1 - (1 - p) ** 3));
        if (p < 1) frame = requestAnimationFrame(step);
        else rest(big);
      };
      frame = requestAnimationFrame(step);
    };
    // let go at speed v (px a ms, up is +)
    const settle = (v) => {
      const top = tall();
      if (h > small() + 1 && h < top - 1) {
        // a throw decides; else a third of the way is enough to go on
        const way = (h - small()) / (top - small());
        return glide(Math.abs(v) > 0.2 ? v > 0 : way > (el.dataset.tall === "true" ? 0.7 : 0.3));
      }
      const big = h >= top - 1;
      rest(big);
      if (!big || Math.abs(v) < 0.1 || still()) return;
      let last = performance.now();
      const coast = (now) => {
        const dt = Math.min(40, Math.max(0, now - last));
        last = now;
        const at = body.scrollTop;
        body.scrollTop += v * dt;
        v *= Math.exp(-dt / 325);
        if (Math.abs(v) > 0.02 && (dt === 0 || body.scrollTop !== at)) frame = requestAnimationFrame(coast);
      };
      frame = requestAnimationFrame(coast);
    };

    let touch = null; // { x, y, inBody, ours, track }
    const start = (e) => {
      stop();
      if (e.touches.length > 1) {
        if (touch?.ours) settle(0);
        touch = null;
        return;
      }
      const t = e.touches[0];
      touch = { x: t.clientX, y: t.clientY, inBody: body.contains(e.target), ours: null, track: [] };
      // caught while gliding: it stays where the finger stopped it
      if (el.style.maxHeight.endsWith("px")) begin();
    };
    const drag = (e) => {
      if (!touch || touch.ours === false) return;
      const t = e.touches[0];
      const dy = touch.y - t.clientY;
      if (touch.ours === null) {
        const dx = Math.abs(t.clientX - touch.x);
        if (Math.max(dx, Math.abs(dy)) < SLOP) return;
        begin();
        // ours when the drawer has to change size; anything else (reading on, closing by the top) is left alone
        const grows = dy > 0 && h < tall() - 1;
        const shrinks = dy < 0 && touch.inBody && body.scrollTop <= 0 && h > small() + 1;
        touch.ours = dx <= Math.abs(dy) && canGrow() && e.cancelable && (grows || shrinks);
        if (!touch.ours) {
          if (el.style.maxHeight.endsWith("px")) settle(0);
          return;
        }
      }
      e.preventDefault();
      move(dy);
      touch.y = t.clientY;
      touch.track.push([e.timeStamp, dy]);
      if (touch.track.length > 6) touch.track.shift();
    };
    const end = (e) => {
      const was = touch;
      touch = null;
      if (!was?.ours) {
        if (was && el.style.maxHeight.endsWith("px")) settle(0);
        return;
      }
      const recent = was.track.filter(([at]) => e.timeStamp - at < 100);
      const span = recent.length > 1 ? e.timeStamp - recent[0][0] : 0;
      settle(span ? recent.slice(1).reduce((n, [, d]) => n + d, 0) / span : 0);
    };
    // while the top part is pulled up, vaul must not move the drawer as well
    const pointer = (e) => touch?.ours && !touch.inBody && e.stopPropagation();

    // a mouse wheel or touchpad (a narrow window), and the keyboard
    let pause = 0;
    const wheel = (e) => {
      if (e.ctrlKey || !e.deltaY || !canGrow()) return;
      stop();
      if (!el.style.maxHeight.endsWith("px")) h = el.offsetHeight;
      const ours = e.deltaY > 0 ? h < tall() - 1 : body.scrollTop <= 0 && h > small() + 1;
      if (!ours) return;
      e.preventDefault();
      move(e.deltaY * (e.deltaMode === 1 ? 16 : 1));
      clearTimeout(pause);
      const up = e.deltaY > 0;
      pause = setTimeout(() => (h > small() + 1 && h < tall() - 1 ? glide(up) : settle(0)), 140);
    };
    const scrolled = () => {
      if (touch || el.style.maxHeight.endsWith("px") || body.scrollTop < 2 || el.dataset.tall === "true" || !canGrow()) return;
      begin();
      glide(true);
    };

    el.dataset.tall = "false";
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", drag, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    el.addEventListener("pointermove", pointer);
    body.addEventListener("wheel", wheel, { passive: false });
    body.addEventListener("scroll", scrolled, { passive: true });
    return () => {
      stop();
      clearTimeout(pause);
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", drag);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
      el.removeEventListener("pointermove", pointer);
      body.removeEventListener("wheel", wheel);
      body.removeEventListener("scroll", scrolled);
    };
  }, [body]);
}
