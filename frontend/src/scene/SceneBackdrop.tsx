// The moving backdrop behind the public pages. Sections say which scene they want:
//   data-scene="s2,0.06,0.86"   one scene, from and to how far along its camera path
//   data-scene="s5|s4|s2|s3"    several scenes in turn (the service cards)
//   data-track="4"              shipment tracking: travel from pick-up to this stage
//   data-go                     a form was sent: travel on to the end of the scene
import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import type { Folder, SceneEngine, SceneId } from "./engine";
import "./scene.css";

type Shot = [SceneId, number];
const AVIF = "data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAJQAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAgAAAAIAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAALW1kYXQSAAoIGAA2iAhoNCAyFxrHh4XhzDDDAoAAAJA1jjv5pkvJ4SQQ";
type View = { a: Shot; b: Shot | null; m: number };
const ALL: SceneId[] = ["s1", "s2", "s3", "s4", "s5"], STOPS = [0.45, 1.5, 2.45, 3.4, 4.5, 4.95];
const PUBLIC = /^\/($|about\/?$|services(\/|$)|contact\/?$|login\/?$|signup\/?$)/;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), damp = (a: number, b: number, dt: number, l: number) => a + (b - a) * (1 - Math.exp(-l * dt));
const ease = (v: number) => { const k = clamp(v); return k * k * (3 - 2 * k); };

function through(list: SceneId[], x: number, f = 0.3): View {
  x = clamp(x, 0, list.length - 0.0001); const i = Math.floor(x), k = x - i, last = i === list.length - 1;
  return !last && k > 1 - f ? { a: [list[i], 1], b: [list[i + 1], 0], m: ease((k - 1 + f) / f) } : { a: [list[i], last ? k : k / (1 - f)], b: null, m: 0 };
}

export default function SceneBackdrop() {
  const { pathname, hash } = useLocation(), how = useNavigationType(), on = PUBLIC.test(pathname), canvas = useRef<HTMLCanvasElement>(null), still = useRef<HTMLDivElement>(null);
  // links open at the top of the new page, or at the section they name (such as /#tracking)
  useEffect(() => { const at = hash && document.getElementById(hash.slice(1)); if (at) at.scrollIntoView(); else if (how !== "POP") scrollTo(0, 0); }, [pathname, hash, how]);
  useEffect(() => { document.documentElement.classList.toggle("scene", on); return () => document.documentElement.classList.remove("scene"); }, [on]);

  useEffect(() => {
    if (!on || !canvas.current || !still.current) return;
    const cv = canvas.current, pics = still.current, net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const thin = net?.effectiveType === "3g"; let folder: Folder = innerWidth > innerHeight && !thin ? "w" : thin ? "s" : still.current.clientWidth / still.current.clientHeight < 0.6 ? "t" : "m";
    // plain pictures instead of 3D for data saver, very slow connections and people who prefer less motion
    const lite = matchMedia("(prefers-reduced-motion: reduce)").matches || !!net?.saveData || /2g/.test(net?.effectiveType || "");
    let engine: SceneEngine | null = null, stop = false, raf = 0, last = performance.now(), y = scrollY, mx = 0, my = 0, px = 0, py = 0, shown = "", odd = false, moved = 0, rest = 0;
    const travel = new WeakMap<Element, number>(), t0 = last;

    const picture = (s: SceneId, u: number) => { const n = { s1: 13, s2: 9, s3: 13, s4: 9, s5: 9 }[s], src = `/scenes/${folder}/${s}_${Math.round(u * (n - 1))}.${folder === "s" ? "webp" : "avif"}?v=6`; if (shown === s) return; shown = s; const i = new Image(); i.alt = ""; i.onload = () => { if (stop) return; pics.append(i); requestAnimationFrame(() => requestAnimationFrame(() => i.classList.add("in"))); while (pics.children.length > 2) pics.firstElementChild!.remove(); }; i.src = src; };

    const sections = () => [...document.querySelectorAll<HTMLElement>("[data-scene]")].filter((e) => e.offsetHeight);
    const shot = (e: HTMLElement, q: number, dt: number): View => {
      const spec = e.dataset.scene!, track = e.dataset.track;
      if (track != null) { const to = STOPS[+track] ?? 0.45, now = travel.get(e) ?? 0.3, next = clamp(to, now - dt * 0.5, now + dt * 0.5); travel.set(e, next); return through(ALL, next); }
      if (spec.includes("|")) { const l = spec.split("|") as SceneId[]; return through(l, q * l.length); }
      const [s, from, to] = spec.split(","), sent = "go" in e.dataset, go = damp(travel.get(e) ?? 0, sent ? 1 : 0, dt, 0.9); travel.set(e, go);
      const u = +from + (+to - +from) * q; return { a: [s as SceneId, u + (1 - u) * go], b: null, m: 0 };
    };
    // how far the reading line is through a section; stacked service cards each get their own scene
    const progress = (e: HTMLElement, top: number, h: number, line: number, first: number) => {
      const cards = e.dataset.scene!.includes("|") ? [...e.querySelectorAll("article")].map((c) => { const r = c.getBoundingClientRect(); return r.top + r.height / 2 + scrollY; }) : [], m = cards.length;
      if (m > 2 && cards[1] > cards[0] + 40 && cards[2] > cards[1] + 40) { const k = cards.findIndex((v) => line < v); return k === 0 ? (clamp((line - top) / (cards[0] - top)) * 0.5) / m : k < 0 ? 1 - ((1 - clamp((line - cards[m - 1]) / 300)) * 0.5) / m : (k - 0.5 + (line - cards[k - 1]) / (cards[k] - cards[k - 1])) / m; }
      const start = Math.max(top, first); return clamp((line - start) / Math.max(1, top + h - start));
    };

    const view = (dt: number): { v: View; next?: SceneId } | null => {
      const list = sections(); if (!list.length) return null; const H = innerHeight, line = y + H * 0.52, box = list.map((e) => { const r = e.getBoundingClientRect(); return [r.top + scrollY, r.height]; });
      let i = box.findIndex(([t, h]) => line < t + h); if (i < 0) i = list.length - 1; const q = (j: number) => progress(list[j], box[j][0], box[j][1], line, H * 0.52), z = Math.min(H * 0.4, 330), side = (v: View) => (v.b && v.m > 0.5 ? v.b : v.a);
      let v = shot(list[i], q(i), dt); const toNext = box[i][0] + box[i][1] - line, toPrev = line - box[i][0];
      if (toNext < z && i < list.length - 1) v = { a: side(v), b: shot(list[i + 1], q(i + 1), 0).a, m: 0.5 - (0.5 * toNext) / z }; else if (toPrev < z && i > 0) v = { a: side(shot(list[i - 1], 1, 0)), b: side(v), m: 0.5 + (0.5 * toPrev) / z };
      // two sections in the same scene: move the camera from one to the other, never fade (that shows everything twice)
      if (v.b && v.a[0] === v.b[0]) v = { a: [v.a[0], v.a[1] + (v.b[1] - v.a[1]) * v.m], b: null, m: 0 };
      return { v: { ...v, m: ease(v.m) }, next: list[i + 1]?.dataset.scene!.slice(0, 2) as SceneId | undefined };
    };

    const frame = (now: number) => {
      if (stop) return; raf = requestAnimationFrame(frame); if (document.hidden) { last = now; return; }
      if (Math.abs(scrollY - y) > 0.5) moved = now; odd = !odd; if (odd && now - moved > 600) return; // half speed while nothing is scrolling, to save battery
      const dt = Math.min(0.4, (now - last) / 1000); last = now; y = lite ? scrollY : damp(y, scrollY, dt, 10); mx = damp(mx, px, dt, 3); my = damp(my, py, dt, 3); const r = view(dt); if (!r) return;
      // when scrolling stops, finish a dissolve towards the nearer scene and let the camera settle on a sharp picture
      const calm = now - moved > 220; rest = damp(rest, calm ? 1 : 0, dt, calm ? 2.6 : 7); r.v.m += (Math.round(r.v.m) - r.v.m) * rest;
      const [s, u] = r.v.m > 0.5 && r.v.b ? r.v.b : r.v.a;
      if (!engine) { picture(s, u); return; }
      if (engine.draw(r.v.a, r.v.b, r.v.m, { mx, my, t: (now - t0) / 1000, settle: rest, calm })) { cv.classList.add("in"); if (r.next) engine.load(r.next); } else if (!cv.classList.contains("in")) picture(s, u);
    };
    // older browsers without AVIF pictures get the small WebP set
    const test = new Image(); test.src = AVIF; const ready = test.decode().catch(() => { folder = "s"; }).then(() => { if (!stop) raf = requestAnimationFrame(frame); });
    const point = (e: PointerEvent) => { if (e.pointerType === "mouse") { px = (e.clientX / innerWidth - 0.5) * 2; py = (0.5 - e.clientY / innerHeight) * 1.4; } }, lost = () => { engine = null; shown = ""; cv.classList.remove("in"); };
    addEventListener("pointermove", point); cv.addEventListener("webglcontextlost", lost);
    // the page itself comes first; the 3D player is fetched once the browser is free
    const boot = () => { if (!stop && !lite) ready.then(() => import("./engine")).then((m) => { if (!stop) engine = new m.SceneEngine(cv, folder); }).catch((e) => console.warn("3D backdrop is off:", e)); }, idle = "requestIdleCallback" in window ? requestIdleCallback(boot, { timeout: 1500 }) : setTimeout(boot, 300) as unknown as number;
    return () => { stop = true; cancelAnimationFrame(raf); removeEventListener("pointermove", point); cv.removeEventListener("webglcontextlost", lost); if ("cancelIdleCallback" in window) cancelIdleCallback(idle); else clearTimeout(idle); engine?.destroy(); };
  }, [on]);

  return on ? <div className="scene-bg" aria-hidden="true"><div ref={still} className="scene-still" /><canvas ref={canvas} /></div> : null;
}
