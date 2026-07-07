import React, { useState, useEffect, useRef, useMemo, useContext, createContext } from "https://esm.sh/react@18.2.0";
import { createRoot } from "https://esm.sh/react-dom@18.2.0/client?deps=react@18.2.0";
import {
  Sprout, Sun, Droplets, Scissors, Thermometer, Clock, Plus, ChevronRight,
  X, BookOpen, Trash2, Check, TriangleAlert, Wind, CalendarDays, Gauge,
  Leaf, Minus, Sparkles, CircleCheck, Bell, RefreshCw, Pencil, Cloud, CloudOff, LogOut,
} from "https://esm.sh/lucide-react@0.383.0?deps=react@18.2.0";

/* ================================================================== */
/*  STORAGE  — localStorage with graceful in-memory fallback           */
/*  (Works on GitHub Pages / installed PWA. In sandboxed previews that  */
/*   block localStorage it quietly falls back so nothing crashes.)      */
/* ================================================================== */

const _mem = {};
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return _mem[k] ?? null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { _mem[k] = v; } },
};
const loadJSON = (k, fb) => { try { const v = store.get(k); return v ? JSON.parse(v) : fb; } catch { return fb; } };
const saveJSON = (k, v) => store.set(k, JSON.stringify(v));

/* ================================================================== */
/*  FIREBASE SYNC  (cross-device: iPhone <-> iPad, behind a login)     */
/*  Paste your web config below, enable Email/Password sign-in in the  */
/*  Firebase console, and sign in with the same account on every       */
/*  device. Leave the config blank to run local-only. Everything is    */
/*  offline-first: local saves are instant, the cloud just mirrors.    */
/* ================================================================== */

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCN_0GDBLemG6ZCK_xF-oyj-V37ODC3kDQ",
  authDomain: "microgreens-ff01e.firebaseapp.com",       // e.g. understory-xxxx.firebaseapp.com
  databaseURL: "https://microgreens-ff01e-default-rtdb.europe-west1.firebasedatabase.app",      // e.g. https://understory-xxxx-default-rtdb.europe-west1.firebasedatabase.app
  projectId: "microgreens-ff01e",
};

const fb = (() => {
  try {
    if (typeof window !== "undefined" && window.firebase && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.databaseURL) {
      if (!window.firebase.apps.length) window.firebase.initializeApp(FIREBASE_CONFIG);
      return { ready: true, auth: window.firebase.auth(), db: window.firebase.database() };
    }
  } catch { /* fall through to local-only */ }
  return { ready: false, auth: null, db: null };
})();

const cloudPath = (uid, k) => `understory/${uid}/${k}`;
const cloudPush = (uid, k, items) => {
  if (!fb.ready || !uid) return;
  try { fb.db.ref(cloudPath(uid, k)).set({ items, updatedAt: Date.now() }); } catch { /* SDK queues offline */ }
};
const cloudSub = (uid, k, cb) => {
  if (!fb.ready || !uid) return null;
  const ref = fb.db.ref(cloudPath(uid, k));
  const h = ref.on("value", (snap) => { const v = snap.val(); cb(v ? (v.items ?? []) : null); });
  return () => ref.off("value", h);
};

/* ================================================================== */
/*  NOTIFICATIONS                                                      */
/* ================================================================== */

async function askNotify() {
  try {
    if (!("Notification" in window)) return "unsupported";
    let p = Notification.permission;
    if (p === "default") p = await Notification.requestPermission();
    return p;
  } catch { return "error"; }
}
function fireNotify(title, body) {
  try {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title, { body, tag: "understory", renotify: true });
    }
  } catch { /* ignore */ }
}

/* ================================================================== */
/*  BUILT-IN VARIETIES                                                 */
/* ================================================================== */

const MICROGREENS = [
  { id: "radish", type: "microgreen", name: "Radish", cultivar: "China Rose", family: "Brassica",
    color: "#C2506E", flavor: "Hot & peppery", difficulty: 1, yield: "High",
    soakHours: 0, blackoutDays: 3, harvestMin: 8, harvestMax: 12, tempC: [18, 24], lightHrs: [12, 16],
    density: "1½ tbsp per small tray", flags: [], tips: [
      "One of the fastest and most forgiving microgreens — a great first grow.",
      "Pink-blushed stems deepen with more light. Don't over-water or they stretch." ] },
  { id: "broccoli", type: "microgreen", name: "Broccoli", cultivar: "Calabrese", family: "Brassica",
    color: "#4E8C4A", flavor: "Mild & fresh", difficulty: 1, yield: "High",
    soakHours: 0, blackoutDays: 4, harvestMin: 8, harvestMax: 12, tempC: [18, 24], lightHrs: [12, 16],
    density: "1 tbsp per small tray", flags: [], tips: [
      "Fine seed — sow evenly and mist gently so it doesn't wash into clumps.",
      "Fuzzy white root hairs in the first days are normal, not mould." ] },
  { id: "pea", type: "microgreen", name: "Pea Shoots", cultivar: "Speckled", family: "Legume",
    color: "#7FB069", flavor: "Sweet & crunchy", difficulty: 2, yield: "High",
    soakHours: 10, blackoutDays: 3, harvestMin: 9, harvestMax: 14, tempC: [18, 21], lightHrs: [12, 14],
    density: "A dense single layer", flags: ["soak", "weight", "tall"], tips: [
      "Soak overnight until seeds swell, then sow shoulder-to-shoulder.",
      "Cut just above the lowest leaf and many trays regrow a second cut." ] },
  { id: "sunflower", type: "microgreen", name: "Sunflower", cultivar: "Black Oil", family: "Aster",
    color: "#E0A500", flavor: "Nutty & crisp", difficulty: 2, yield: "High",
    soakHours: 10, blackoutDays: 4, harvestMin: 8, harvestMax: 12, tempC: [18, 24], lightHrs: [12, 16],
    density: "A dense single layer", flags: ["soak", "weight", "hulls", "tall"], tips: [
      "Weight the blackout tray so shoots push off their hulls as they rise.",
      "Pick off any stuck black hulls during greening — harvest once true leaves show." ] },
  { id: "kale", type: "microgreen", name: "Kale", cultivar: "Red Russian", family: "Brassica",
    color: "#2F6B4F", flavor: "Mild cabbage", difficulty: 1, yield: "Medium",
    soakHours: 0, blackoutDays: 4, harvestMin: 8, harvestMax: 12, tempC: [18, 22], lightHrs: [12, 16],
    density: "1 tbsp per small tray", flags: [], tips: ["Tender and sweet — reliable and quick, much like broccoli."] },
  { id: "arugula", type: "microgreen", name: "Arugula", cultivar: "Wild Rocket", family: "Brassica",
    color: "#6BA368", flavor: "Peppery & nutty", difficulty: 1, yield: "Medium",
    soakHours: 0, blackoutDays: 3, harvestMin: 8, harvestMax: 12, tempC: [16, 22], lightHrs: [12, 16],
    density: "1 tbsp per small tray", flags: ["mucilaginous"], tips: [
      "Seeds form a clear gel when wet — that's normal, so mist rather than soak." ] },
  { id: "mustard", type: "microgreen", name: "Mustard", cultivar: "Red Garnet", family: "Brassica",
    color: "#D4A017", flavor: "Spicy, wasabi-like", difficulty: 1, yield: "Medium",
    soakHours: 0, blackoutDays: 3, harvestMin: 8, harvestMax: 12, tempC: [18, 22], lightHrs: [12, 16],
    density: "1 tbsp per small tray", flags: ["mucilaginous"], tips: ["More light gives deeper red-purple leaves and more heat."] },
  { id: "cabbage", type: "microgreen", name: "Red Cabbage", cultivar: "Red Acre", family: "Brassica",
    color: "#7A4E9E", flavor: "Mild & sweet", difficulty: 1, yield: "Medium",
    soakHours: 0, blackoutDays: 4, harvestMin: 9, harvestMax: 14, tempC: [18, 22], lightHrs: [12, 16],
    density: "1 tbsp per small tray", flags: [], tips: ["Striking magenta stems — one of the prettiest on a plate."] },
  { id: "beet", type: "microgreen", name: "Beetroot", cultivar: "Bull's Blood", family: "Amaranth",
    color: "#9E2B4E", flavor: "Earthy & sweet", difficulty: 2, yield: "Medium",
    soakHours: 6, blackoutDays: 6, harvestMin: 12, harvestMax: 18, tempC: [18, 22], lightHrs: [12, 16],
    density: "1 tbsp per small tray", flags: ["soak", "slow"], tips: [
      "Each seed cluster holds several plants, so germination looks patchy — be patient.",
      "Deep crimson stems are the reward for the longer wait." ] },
  { id: "coriander", type: "microgreen", name: "Coriander", cultivar: "Cilantro", family: "Apiaceae",
    color: "#86A96E", flavor: "Citrus & herby", difficulty: 3, yield: "Low",
    soakHours: 8, blackoutDays: 6, harvestMin: 14, harvestMax: 21, tempC: [18, 22], lightHrs: [12, 14],
    density: "A spread single layer", flags: ["soak", "crack", "slow"], tips: [
      "Gently crack the round seed pods first for faster, more even sprouting.",
      "Slow and a little fussy, but the flavour is worth it." ] },
  { id: "amaranth", type: "microgreen", name: "Amaranth", cultivar: "Red Garnet", family: "Amaranth",
    color: "#B4436C", flavor: "Mild & earthy", difficulty: 3, yield: "Low",
    soakHours: 0, blackoutDays: 4, harvestMin: 12, harvestMax: 20, tempC: [21, 24], lightHrs: [12, 16],
    density: "Surface-sow, very fine", flags: ["warmth", "slow"], tips: [
      "Tiny seeds — scatter on the surface, don't bury, and keep warm and humid.",
      "Jewel-magenta throughout. Slow, but a real showpiece." ] },
  { id: "wheatgrass", type: "microgreen", name: "Wheatgrass", cultivar: "Hard Wheat", family: "Grass",
    color: "#6FA84B", flavor: "Sweet & grassy", difficulty: 1, yield: "High",
    soakHours: 10, blackoutDays: 3, harvestMin: 8, harvestMax: 12, tempC: [18, 22], lightHrs: [12, 16],
    density: "A dense single layer", flags: ["soak", "tall"], tips: [
      "Grown for juicing — cut at about 15 cm before it splits into a second blade.",
      "Good airflow keeps the dense mat free of mould." ] },
  { id: "kohlrabi", type: "microgreen", name: "Kohlrabi", cultivar: "Purple", family: "Brassica",
    color: "#5B8C7B", flavor: "Mild broccoli", difficulty: 1, yield: "Medium",
    soakHours: 0, blackoutDays: 4, harvestMin: 8, harvestMax: 12, tempC: [18, 22], lightHrs: [12, 16],
    density: "1 tbsp per small tray", flags: [], tips: ["Purple-tinged stems and a clean, sweet crunch — easy and quick."] },
  { id: "basil", type: "microgreen", name: "Basil", cultivar: "Genovese", family: "Lamiaceae",
    color: "#3E7D5A", flavor: "Sweet & aromatic", difficulty: 3, yield: "Low",
    soakHours: 0, blackoutDays: 6, harvestMin: 16, harvestMax: 25, tempC: [21, 26], lightHrs: [14, 16],
    density: "Surface-sow evenly", flags: ["mucilaginous", "warmth", "slow"], tips: [
      "Loves warmth — keep it above 21°C or it sulks.",
      "Seeds gel when wet, so mist gently and never let it dry out." ] },
];

const SPROUTS = [
  { id: "mung", type: "sprout", name: "Mung Bean", cultivar: "Classic", family: "Legume",
    color: "#A7B36B", flavor: "Crunchy & fresh", difficulty: 1, yield: "High",
    soakHours: 10, rinsesPerDay: 3, sproutMin: 3, sproutMax: 5, tempC: [18, 24],
    amount: "3–4 tbsp dry per jar", flags: [], tips: [
      "The classic stir-fry bean sprout. A weighted, dark grow gives fatter, whiter shoots.",
      "Drain really well each time — mung is thirsty but hates sitting in water." ] },
  { id: "lentil", type: "sprout", name: "Green Lentil", cultivar: "Whole", family: "Legume",
    color: "#7D8C4E", flavor: "Peppery & nutty", difficulty: 1, yield: "High",
    soakHours: 8, rinsesPerDay: 2, sproutMin: 2, sproutMax: 4, tempC: [18, 24],
    amount: "3 tbsp dry per jar", flags: [], tips: ["Fast and fool-proof — often ready in two to three days.", "Use whole lentils; split ones won't sprout."] },
  { id: "chickpea", type: "sprout", name: "Chickpea", cultivar: "Garbanzo", family: "Legume",
    color: "#C9A961", flavor: "Nutty & hearty", difficulty: 1, yield: "High",
    soakHours: 12, rinsesPerDay: 3, sproutMin: 2, sproutMax: 4, tempC: [18, 24],
    amount: "4 tbsp dry per jar", flags: [], tips: ["Soak the full 12 hours — they're big and drink a lot.", "Best eaten with just a short tail; lightly cook if you prefer."] },
  { id: "adzuki", type: "sprout", name: "Adzuki Bean", cultivar: "Red", family: "Legume",
    color: "#9E4A3C", flavor: "Sweet & nutty", difficulty: 2, yield: "Medium",
    soakHours: 10, rinsesPerDay: 2, sproutMin: 3, sproutMax: 5, tempC: [18, 24],
    amount: "3 tbsp dry per jar", flags: [], tips: ["Sweet, tender sprouts — lovely raw or briefly steamed."] },
  { id: "alfalfa", type: "sprout", name: "Alfalfa", cultivar: "Common", family: "Legume",
    color: "#8FB56B", flavor: "Mild & grassy", difficulty: 2, yield: "Medium",
    soakHours: 5, rinsesPerDay: 2, sproutMin: 5, sproutMax: 7, tempC: [18, 22],
    amount: "1–2 tbsp dry per jar", flags: ["greenup"], tips: [
      "Tiny seeds swell into a big fluffy jar — don't overfill.",
      "Give the last day in indirect light to green the leaves." ] },
  { id: "broccoli-s", type: "sprout", name: "Broccoli", cultivar: "Sprouting", family: "Brassica",
    color: "#5E9E57", flavor: "Mild & fresh", difficulty: 2, yield: "Medium",
    soakHours: 7, rinsesPerDay: 2, sproutMin: 3, sproutMax: 5, tempC: [18, 22],
    amount: "2 tbsp dry per jar", flags: ["greenup"], tips: ["Prized for their punchy, peppery-mild flavour and delicate leaves."] },
  { id: "radish-s", type: "sprout", name: "Radish", cultivar: "Sprouting", family: "Brassica",
    color: "#C2506E", flavor: "Hot & peppery", difficulty: 2, yield: "Medium",
    soakHours: 6, rinsesPerDay: 2, sproutMin: 3, sproutMax: 5, tempC: [18, 22],
    amount: "2 tbsp dry per jar", flags: ["greenup"], tips: ["Serious heat — a little goes a long way in salads and sandwiches."] },
  { id: "fenugreek", type: "sprout", name: "Fenugreek", cultivar: "Methi", family: "Legume",
    color: "#C7A23A", flavor: "Nutty, curry-like", difficulty: 2, yield: "Medium",
    soakHours: 7, rinsesPerDay: 2, sproutMin: 3, sproutMax: 5, tempC: [18, 24],
    amount: "2 tbsp dry per jar", flags: [], tips: ["Slightly bitter with a warm curry note — harvest short before bitterness builds."] },
  { id: "clover", type: "sprout", name: "Red Clover", cultivar: "Common", family: "Legume",
    color: "#B06B8A", flavor: "Mild & sweet", difficulty: 2, yield: "Medium",
    soakHours: 5, rinsesPerDay: 2, sproutMin: 4, sproutMax: 6, tempC: [18, 22],
    amount: "1–2 tbsp dry per jar", flags: ["greenup"], tips: ["Very like alfalfa — mild, tender, and lovely greened up at the end."] },
];

const DIFF_LABEL = { 1: "Easy", 2: "Moderate", 3: "Advanced" };

/* ================================================================== */
/*  DATES + STAGE ENGINE                                               */
/* ================================================================== */

const MS_DAY = 86400000;
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const daysBetween = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / MS_DAY);
const addDays = (d, n) => { const x = startOfDay(d); x.setDate(x.getDate() + n); return x; };
const fmtDate = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const dstr = (d) => { const x = startOfDay(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };

const STAGE_COLORS = {
  scheduled: "#9AA391", blackout: "#C79A34", soak: "#3E8FB0", sprouting: "#C79A34",
  light: "#2F8F55", ready: "#1F7A44", overdue: "#C7622E", harvested: "#7C8A72",
};

function computeStatus(grow, v, now = new Date()) {
  if (!v) return null;
  const dayIndex = daysBetween(grow.sowDate, now);
  const start = startOfDay(grow.sowDate);
  if (v.type === "sprout") {
    let stage, label, next;
    if (grow.harvestedAt) { stage = "harvested"; label = "Finished"; next = "Rinse the jar and start the next batch."; }
    else if (dayIndex < 0) { stage = "scheduled"; label = "Scheduled"; next = `Starts ${fmtDate(start)} — soak ${v.soakHours}h to begin.`; }
    else if (dayIndex === 0) { stage = "soak"; label = "Soak & rinse"; next = `Soak ${v.soakHours}h, then rinse, drain and jar at an angle.`; }
    else if (dayIndex < v.sproutMin) { stage = "sprouting"; label = "Sprouting"; next = `Rinse & drain ${v.rinsesPerDay}× today. Keep out of direct sun.`; }
    else if (dayIndex <= v.sproutMax) { stage = "ready"; label = "Ready to eat"; next = "Final rinse, drain well, refrigerate."; }
    else { stage = "overdue"; label = "Eat now"; next = "Past best — refrigerate and use today."; }
    return { v, type: "sprout", dayIndex, stage, label, next, color: STAGE_COLORS[stage],
      progress: clamp(dayIndex / v.sproutMax), readyFrom: v.sproutMin,
      dates: { start, from: addDays(start, v.sproutMin), to: addDays(start, v.sproutMax) } };
  }
  // microgreen
  let stage, label, next;
  if (grow.harvestedAt) { stage = "harvested"; label = "Harvested"; next = "Clean the tray and start the next round."; }
  else if (dayIndex < 0) { stage = "scheduled"; label = "Scheduled"; next = `Sowing ${fmtDate(start)}${v.soakHours ? ` — soak seed ${v.soakHours}h first` : ""}.`; }
  else if (dayIndex < v.blackoutDays) { stage = "blackout"; label = "Blackout"; next = "Keep covered and dark. Mist to hold moisture."; }
  else if (dayIndex < v.harvestMin) { stage = "light"; label = "Under light"; next = "Uncovered and bright. Water from below daily."; }
  else if (dayIndex <= v.harvestMax) { stage = "ready"; label = "Ready to harvest"; next = "Cut at soil level with clean scissors."; }
  else { stage = "overdue"; label = "Harvest now"; next = "Past its window — harvest today for best flavour."; }
  return { v, type: "microgreen", dayIndex, stage, label, next, color: STAGE_COLORS[stage],
    progress: clamp(dayIndex / v.harvestMax), readyFrom: v.harvestMin,
    dates: { start, lightStart: addDays(start, v.blackoutDays), from: addDays(start, v.harvestMin), to: addDays(start, v.harvestMax) } };
}

/* logs */
const wateredToday = (g) => (g.waterLog || []).some((iso) => daysBetween(iso, new Date()) === 0);
const rinsesToday = (g) => (g.rinseLog || []).filter((iso) => daysBetween(iso, new Date()) === 0).length;
const ackedToday = (g, kind) => !!(g.acks && g.acks[`${dstr(new Date())}:${kind}`]);

/* ================================================================== */
/*  TASK / REMINDER ENGINE                                             */
/* ================================================================== */

function getTasks(grows, byId, now = new Date()) {
  const tasks = [];
  for (const g of grows) {
    if (g.harvestedAt) continue;
    const v = byId[g.varietyId]; if (!v) continue;
    const s = computeStatus(g, v, now); if (!s) continue;
    const nm = g.nickname || v.name;
    if (v.type === "sprout") {
      if (s.stage === "soak" || s.stage === "sprouting") {
        const done = rinsesToday(g) >= v.rinsesPerDay;
        tasks.push({ id: g.id + ":rinse", growId: g.id, kind: "rinse", label: `Rinse & drain ${nm}`,
          sub: `${rinsesToday(g)}/${v.rinsesPerDay} today`, target: v.rinsesPerDay, done, color: STAGE_COLORS.sprouting });
      } else if (s.stage === "ready" || s.stage === "overdue") {
        tasks.push({ id: g.id + ":harvest", growId: g.id, kind: "harvest", label: `Refrigerate ${nm}`,
          sub: "ready to eat", done: false, color: STAGE_COLORS.ready });
      }
    } else {
      if (s.stage === "blackout") {
        tasks.push({ id: g.id + ":mist", growId: g.id, kind: "mist", label: `Mist ${nm}`,
          sub: "keep covered", done: ackedToday(g, "mist"), color: STAGE_COLORS.blackout });
      } else if (s.stage === "light") {
        if (s.dayIndex === v.blackoutDays)
          tasks.push({ id: g.id + ":uncover", growId: g.id, kind: "uncover", label: `Uncover ${nm}`,
            sub: "move into the light", done: ackedToday(g, "uncover"), color: STAGE_COLORS.light });
        tasks.push({ id: g.id + ":water", growId: g.id, kind: "water", label: `Water ${nm}`,
          sub: "from below, off the leaves", done: wateredToday(g), color: STAGE_COLORS.light });
      } else if (s.stage === "ready" || s.stage === "overdue") {
        tasks.push({ id: g.id + ":harvest", growId: g.id, kind: "harvest", label: `Harvest ${nm}`,
          sub: "cut at soil level", done: false, color: STAGE_COLORS.ready });
      }
    }
  }
  // undone first
  return tasks.sort((a, b) => (a.done === b.done ? 0 : a.done ? 1 : -1));
}

/* ================================================================== */
/*  ART — seedling (soil) and sprout jar                               */
/* ================================================================== */

function Seedling({ stage, progress, color, size = 92, count = 4 }) {
  const p = clamp(progress, 0.04, 1);
  const isBlackout = stage === "blackout" || stage === "scheduled";
  const isHarvested = stage === "harvested";
  const lush = stage === "ready" || stage === "overdue";
  const soilY = 78;
  const baseH = isHarvested ? 9 : 14 + p * 48;
  const stemColor = isBlackout ? "#CFC98A" : "#4C9A5E";
  const leafColor = isBlackout ? "#D8D190" : color;
  const showLeaves = !isBlackout && !isHarvested;
  const stems = Array.from({ length: isHarvested ? 5 : count }).map((_, i, a) => {
    const spread = 46, x = 50 - spread / 2 + (spread / (a.length - 1 || 1)) * i;
    const jitter = ((i * 7) % 5) - 2, h = baseH * (0.82 + ((i * 13) % 40) / 100);
    return { x: x + jitter, h, i };
  });
  return (
    <div className="seedling" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
        <defs><clipPath id="sc"><rect x="8" y={soilY} width="84" height="24" rx="6" /></clipPath></defs>
        {lush && <circle cx="50" cy="46" r="34" fill={color} opacity="0.08" />}
        <rect x="8" y={soilY} width="84" height="24" rx="6" fill="#6B5A45" />
        <rect x="8" y={soilY} width="84" height="7" rx="4" fill="#7C6A53" />
        <g clipPath="url(#sc)" opacity="0.35">
          {[16, 30, 44, 58, 72, 84, 24, 52, 66].map((cx, k) =>
            <circle key={k} cx={cx} cy={soilY + 12 + ((k * 5) % 9)} r="1.5" fill="#4c3f30" />)}
        </g>
        <g className="plantsway">
          {stems.map(({ x, h, i }) => {
            const topY = soilY - h, hook = isBlackout ? 4 : 0;
            const cx = x + (isBlackout ? (i % 2 ? 5 : -5) : 0);
            const d = `M ${x} ${soilY} Q ${cx} ${soilY - h * 0.55} ${x + hook} ${topY}`;
            return (
              <g key={i} className="stemsway" style={{ animationDelay: `${i * 0.35}s`, transformOrigin: `${x}px ${soilY}px` }}>
                <path d={d} fill="none" stroke={stemColor} strokeWidth={isHarvested ? 2.4 : 2} strokeLinecap="round" />
                {showLeaves && (<>
                  <ellipse cx={x + hook - 4.2} cy={topY + 1} rx={3.6 + p * 2} ry={2} fill={leafColor}
                    transform={`rotate(-32 ${x + hook - 4.2} ${topY + 1})`} />
                  <ellipse cx={x + hook + 4.2} cy={topY + 1} rx={3.6 + p * 2} ry={2} fill={leafColor}
                    transform={`rotate(32 ${x + hook + 4.2} ${topY + 1})`} />
                  {lush && <circle cx={x + hook} cy={topY - 1} r={1.6} fill={leafColor} opacity="0.9" />}
                </>)}
                {isBlackout && <circle cx={x + hook} cy={topY} r="2.4" fill="#D8D190" />}
              </g>
            );
          })}
        </g>
        {isBlackout && <path d="M 12 78 Q 50 26 88 78" fill="#2b3a2f" opacity="0.10" stroke="#2b3a2f" strokeOpacity="0.18" strokeWidth="1.5" />}
        {lush && <line x1="14" y1={soilY - baseH * 0.28} x2="86" y2={soilY - baseH * 0.28} stroke={color} strokeWidth="1" strokeDasharray="3 3" opacity="0.55" />}
        {isHarvested && <line x1="16" y1={soilY - 2} x2="84" y2={soilY - 2} stroke="#7C8A72" strokeWidth="1" strokeDasharray="2 3" opacity="0.5" />}
      </svg>
    </div>
  );
}

function JarSprout({ stage, progress, color, size = 92 }) {
  const p = clamp(progress, 0.05, 1);
  const soaking = stage === "soak" || stage === "scheduled";
  const ready = stage === "ready" || stage === "overdue";
  const finished = stage === "harvested";
  const density = soaking ? 0 : Math.round(6 + p * 8);
  // sprout tangle strokes
  const strokes = Array.from({ length: density }).map((_, i) => {
    const bx = 30 + ((i * 37) % 40);            // base x within jar
    const spread = ((i % 5) - 2) * 5;
    const topY = 42 - p * 8 - ((i * 11) % 10);
    const cx = bx + spread;
    return { d: `M ${bx} 74 Q ${cx} 58 ${cx + (i % 2 ? 4 : -4)} ${topY}`, tip: { x: cx + (i % 2 ? 4 : -4), y: topY }, i };
  });
  return (
    <div className="seedling" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
        {ready && <circle cx="50" cy="52" r="34" fill={color} opacity="0.08" />}
        {/* jar */}
        <g className="jarsway" style={{ transformOrigin: "50px 80px" }}>
          <path d="M32 26 L32 20 Q32 17 35 17 L65 17 Q68 17 68 20 L68 26" fill="none" stroke="#9fb0a4" strokeWidth="2" />
          {/* mesh lid hint */}
          <line x1="34" y1="18" x2="66" y2="18" stroke="#c7d0c6" strokeWidth="1.4" strokeDasharray="2 2" />
          <path d="M28 26 Q28 24 30 24 L70 24 Q72 24 72 26 L72 80 Q72 88 64 88 L36 88 Q28 88 28 80 Z"
            fill="#eef3ef" opacity="0.55" stroke="#9fb0a4" strokeWidth="2" />
          {/* soak water */}
          {soaking && (<>
            <path d="M29 60 L71 60 L71 79 Q71 87 64 87 L36 87 Q29 87 29 79 Z" fill="#7fb7cf" opacity="0.45" />
            {[38, 46, 54, 62, 42, 58, 50].map((cx, k) =>
              <circle key={k} cx={cx} cy={70 + ((k * 4) % 12)} r="2.4" fill="#caa96b" opacity="0.9" />)}
            <ellipse cx="50" cy="60" rx="21" ry="2" fill="#bfe0ee" opacity="0.7" />
          </>)}
          {/* sprout mass */}
          {!soaking && (
            <g clipPath="none">
              {/* seed layer */}
              <path d="M31 74 Q50 66 69 74 L69 82 Q69 87 63 87 L37 87 Q31 87 31 82 Z"
                fill={finished ? "#d8ddce" : "#e5dcbf"} opacity="0.9" />
              {strokes.map(({ d, tip, i }) => (
                <g key={i} className="stemsway" style={{ animationDelay: `${i * 0.2}s`, transformOrigin: "50px 74px" }}>
                  <path d={d} fill="none" stroke={finished ? "#c8cdbc" : "#ece6cf"} strokeWidth="1.6" strokeLinecap="round" />
                  {ready && <circle cx={tip.x} cy={tip.y} r="1.7" fill={color} opacity="0.9" />}
                  {!ready && !finished && <circle cx={tip.x} cy={tip.y} r="1.2" fill="#f2edda" />}
                </g>
              ))}
            </g>
          )}
        </g>
        {finished && <line x1="34" y1="88" x2="66" y2="88" stroke="#7C8A72" strokeWidth="1" strokeDasharray="2 3" opacity="0.5" />}
      </svg>
    </div>
  );
}

function GrowArt({ v, stage, progress, size, count }) {
  return v.type === "sprout"
    ? <JarSprout stage={stage} progress={progress} color={v.color} size={size} />
    : <Seedling stage={stage} progress={progress} color={v.color} size={size} count={count} />;
}

function Ring({ progress, color, day, size = 56 }) {
  const r = 22, c = 2 * Math.PI * r, off = c * (1 - clamp(progress));
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 56 56" width={size} height={size}>
        <circle cx="28" cy="28" r={r} fill="none" stroke="#E4E9DC" strokeWidth="4" />
        <circle cx="28" cy="28" r={r} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={off} transform="rotate(-90 28 28)" style={{ transition: "stroke-dashoffset .7s ease" }} />
      </svg>
      <div className="ring-num" style={{ color }}><span>{day < 0 ? "–" : day}</span></div>
    </div>
  );
}

function DiffDots({ level }) {
  return (<span className="diff" title={DIFF_LABEL[level]}>
    {[1, 2, 3].map((n) => <i key={n} style={{ background: n <= level ? "var(--green)" : "var(--line)" }} />)}
  </span>);
}

/* ================================================================== */
/*  GUIDE BUILDERS                                                     */
/* ================================================================== */

function buildGuide(v) {
  const f = (k) => v.flags?.includes(k); const steps = [];
  if (v.soakHours) steps.push({ key: "soak", icon: Droplets, title: "Soak", meta: `${v.soakHours} hours`,
    body: f("crack") ? `Gently crack the seed pods, then soak in cool water about ${v.soakHours} hours until plump.`
      : `Soak the seed in cool water about ${v.soakHours} hours until swollen, then drain well before sowing.` });
  steps.push({ key: "sow", icon: Sprout, title: "Sow", meta: v.density || "Even layer",
    body: `${f("mucilaginous") ? "These seeds gel when wet, so scatter dry and mist — don't soak. " : ""}${f("warmth") ? "Surface-sow finely without burying. " : "Spread evenly over pre-moistened soil or a mat. "}Aim for a single even layer.` });
  steps.push({ key: "blackout", icon: Clock, title: "Blackout", meta: `${v.blackoutDays} days`,
    body: `Cover to block all light and keep warm at ${v.tempC[0]}–${v.tempC[1]}°C. Mist once or twice a day so the surface never dries.${f("weight") ? " Rest a light weighted tray on top for strong, even stems." : ""}${f("slow") ? " Germination is slow and uneven here — be patient." : ""}` });
  steps.push({ key: "light", icon: Sun, title: "Light", meta: `${v.lightHrs[0]}–${v.lightHrs[1]} h / day`,
    body: `Uncover once shoots reach for the lid and stand them in bright, indirect light. Water from below, keep it off the leaves, and give a little airflow.${f("hulls") ? " Pick off clinging seed hulls as the leaves open." : ""}` });
  steps.push({ key: "harvest", icon: Scissors, title: "Harvest", meta: `Day ${v.harvestMin}–${v.harvestMax}`,
    body: `When the seed leaves are open and colour is full, cut just above the soil with clean scissors. Rinse, dry, and refrigerate.` });
  return steps;
}

function buildSproutGuide(v) {
  const steps = [];
  steps.push({ key: "soak", icon: Droplets, title: "Soak", meta: `${v.soakHours} hours`,
    body: `Rinse ${v.amount || "the seed"}, cover generously with cool water and soak about ${v.soakHours} hours until swollen.` });
  steps.push({ key: "drain", icon: Wind, title: "Drain & set", meta: "Angle the jar",
    body: `Drain fully and prop the jar mesh-side down at an angle, somewhere warm and out of direct sun, so air flows and water keeps draining.` });
  steps.push({ key: "rinse", icon: RefreshCw, title: "Rinse & drain", meta: `${v.rinsesPerDay}× / day`,
    body: `Flood with cool water, swirl, and drain thoroughly ${v.rinsesPerDay} times a day. Draining well is what keeps sprouts sweet — standing water is what spoils them.` });
  if (v.flags?.includes("greenup")) steps.push({ key: "green", icon: Sun, title: "Green up", meta: "Final day",
    body: `On the last day, move the jar into bright, indirect light so the tiny leaves turn green.` });
  steps.push({ key: "harvest", icon: Scissors, title: "Harvest", meta: `Day ${v.sproutMin}–${v.sproutMax}`,
    body: `When tails reach about 1–4 cm (or leaves show on small seeds), give a final rinse, drain very well, and refrigerate. Eat the whole sprout — seed, root and shoot.` });
  return steps;
}

const buildAnyGuide = (v) => (v.type === "sprout" ? buildSproutGuide(v) : buildGuide(v));

/* ================================================================== */
/*  APP                                                                */
/* ================================================================== */

const VarietyCtx = createContext({ byId: {}, list: [], custom: [] });

function App() {
  const [tab, setTab] = useState("grows");
  const [grows, setGrows] = useState(() => loadJSON("us:grows", []));
  const [custom, setCustom] = useState(() => loadJSON("us:custom", []));
  const [settings, setSettings] = useState(() => loadJSON("us:settings", { notify: false, time: "08:00", lastNotified: "" }));
  const [openGrow, setOpenGrow] = useState(null);
  const [openVariety, setOpenVariety] = useState(null);
  const [adding, setAdding] = useState(false);
  const [prefill, setPrefill] = useState(null);
  const [editVariety, setEditVariety] = useState(undefined); // undefined=closed, null=new, obj=edit
  const [addType, setAddType] = useState("microgreen");
  const [showBell, setShowBell] = useState(false);
  const [showSync, setShowSync] = useState(false);
  const [user, setUser] = useState(null);

  const lastSynced = useRef({ grows: "", custom: "" });
  const synced = useRef({ grows: false, custom: false });     // becomes true after the first cloud snapshot
  const stateRef = useRef({ grows, custom });
  useEffect(() => { stateRef.current = { grows, custom }; });

  // keep track of who's signed in (persists across app restarts)
  useEffect(() => {
    if (!fb.ready) return;
    return fb.auth.onAuthStateChanged((u) => setUser(u));
  }, []);

  // live subscriptions once signed in — a fresh device pulls existing data, edits stream in
  useEffect(() => {
    synced.current = { grows: false, custom: false };
    lastSynced.current = { grows: "", custom: "" };
    if (!fb.ready || !user) return;
    const uid = user.uid;
    const seedOrApply = (key, val, setter) => {
      if (val == null) {                     // nothing in the cloud yet → seed it from this device
        const local = stateRef.current[key];
        lastSynced.current[key] = JSON.stringify(local);
        synced.current[key] = true;
        if (local.length) cloudPush(uid, key, local);
        return;
      }
      lastSynced.current[key] = JSON.stringify(val);
      synced.current[key] = true;
      saveJSON(key === "grows" ? "us:grows" : "us:custom", val);
      setter(val);
    };
    const un1 = cloudSub(uid, "grows", (val) => seedOrApply("grows", val, setGrows));
    const un2 = cloudSub(uid, "custom", (val) => seedOrApply("custom", val, setCustom));
    return () => { un1 && un1(); un2 && un2(); };
  }, [user]);

  useEffect(() => {
    saveJSON("us:grows", grows);
    const js = JSON.stringify(grows);
    if (fb.ready && user && synced.current.grows && js !== lastSynced.current.grows) {
      lastSynced.current.grows = js; cloudPush(user.uid, "grows", grows);
    }
  }, [grows, user]);
  useEffect(() => {
    saveJSON("us:custom", custom);
    const js = JSON.stringify(custom);
    if (fb.ready && user && synced.current.custom && js !== lastSynced.current.custom) {
      lastSynced.current.custom = js; cloudPush(user.uid, "custom", custom);
    }
  }, [custom, user]);
  useEffect(() => saveJSON("us:settings", settings), [settings]); // reminders stay per-device

  const list = useMemo(() => [...MICROGREENS, ...SPROUTS, ...custom], [custom]);
  const byId = useMemo(() => Object.fromEntries(list.map((v) => [v.id, v])), [list]);
  const tasks = useMemo(() => getTasks(grows, byId), [grows, byId]);

  /* reminder loop */
  useEffect(() => {
    const check = () => {
      if (!settings.notify) return;
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      const today = dstr(new Date());
      if (settings.lastNotified === today) return;
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      if (hhmm < settings.time) return;
      const pending = getTasks(grows, byId).filter((t) => !t.done);
      if (pending.length === 0) { setSettings((s) => ({ ...s, lastNotified: today })); return; }
      const names = pending.slice(0, 3).map((t) => t.label).join(" · ");
      fireNotify(`${pending.length} thing${pending.length > 1 ? "s" : ""} to do today`,
        names + (pending.length > 3 ? " …" : ""));
      setSettings((s) => ({ ...s, lastNotified: today }));
    };
    check();
    const iv = setInterval(check, 60000);
    return () => clearInterval(iv);
  }, [settings, grows, byId]);

  const addGrow = (g) => setGrows((x) => [g, ...x]);
  const updateGrow = (id, patch) => setGrows((x) => x.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  const removeGrow = (id) => setGrows((x) => x.filter((g) => g.id !== id));

  const applyTask = (t) => {
    const g = grows.find((x) => x.id === t.growId); if (!g) return;
    if (t.kind === "water") { if (!wateredToday(g)) updateGrow(g.id, { waterLog: [...(g.waterLog || []), new Date().toISOString()] }); }
    else if (t.kind === "rinse") updateGrow(g.id, { rinseLog: [...(g.rinseLog || []), new Date().toISOString()] });
    else if (t.kind === "harvest") updateGrow(g.id, { harvestedAt: new Date().toISOString() });
    else { const key = `${dstr(new Date())}:${t.kind}`; updateGrow(g.id, { acks: { ...(g.acks || {}), [key]: !ackedToday(g, t.kind) } }); }
  };

  const saveVariety = (vObj) => {
    setCustom((c) => {
      const exists = c.some((x) => x.id === vObj.id);
      return exists ? c.map((x) => (x.id === vObj.id ? vObj : x)) : [...c, vObj];
    });
  };
  const deleteVariety = (id) => setCustom((c) => c.filter((x) => x.id !== id));

  const openGrowObj = grows.find((g) => g.id === openGrow) || null;
  const pendingCount = tasks.filter((t) => !t.done).length;

  return (
    <VarietyCtx.Provider value={{ byId, list, custom }}>
      <div className="wrap">
        <style>{CSS}</style>
        <div className="app">
          <header className="topbar">
            <div className="brand">
              <span className="mark"><Sprout size={18} strokeWidth={2.2} /></span>
              <span className="wordmark">Understory</span>
            </div>
            <div className="topactions">
              <button className={`bellbtn ${user ? "on" : ""}`} onClick={() => setShowSync(true)} aria-label="Sync">
                {user ? <Cloud size={18} /> : <CloudOff size={18} />}
              </button>
              <button className="bellbtn" onClick={() => setShowBell(true)} aria-label="Reminders">
                <Bell size={18} />
                {pendingCount > 0 && <span className="bell-dot">{pendingCount}</span>}
              </button>
            </div>
          </header>

          <main className="screen">
            {tab === "grows" && <GrowsScreen grows={grows} tasks={tasks} onTask={applyTask}
              onOpen={setOpenGrow} onAdd={() => { setPrefill(null); setAdding(true); }} onBrowse={() => setTab("library")} />}
            {tab === "library" && <LibraryScreen onOpen={setOpenVariety}
              onAdd={(type) => { setAddType(type); setEditVariety(null); }} />}
            {tab === "guide" && <GuideScreen />}
          </main>

          <nav className="tabbar">
            <TabBtn active={tab === "grows"} onClick={() => setTab("grows")} icon={Leaf} label="Grows" />
            <TabBtn active={tab === "library"} onClick={() => setTab("library")} icon={BookOpen} label="Library" />
            <TabBtn active={tab === "guide"} onClick={() => setTab("guide")} icon={Sun} label="Guide" />
          </nav>

          {tab === "grows" && <button className="fab" onClick={() => { setPrefill(null); setAdding(true); }} aria-label="Start a grow"><Plus size={22} strokeWidth={2.4} /></button>}
        </div>

        {openGrowObj && <GrowDetail grow={openGrowObj} onClose={() => setOpenGrow(null)} onUpdate={updateGrow} onDelete={(id) => { removeGrow(id); setOpenGrow(null); }} />}
        {openVariety && <VarietyDetail vid={openVariety} onClose={() => setOpenVariety(null)}
          onStart={(vid) => { setOpenVariety(null); setPrefill(vid); setAdding(true); }}
          onEdit={(vObj) => { setOpenVariety(null); setAddType(vObj.type); setEditVariety(vObj); }}
          onDelete={(id) => { deleteVariety(id); setOpenVariety(null); }} />}
        {adding && <AddGrow prefill={prefill} onClose={() => setAdding(false)}
          onAdd={(g) => { addGrow(g); setAdding(false); setTab("grows"); }} />}
        {editVariety !== undefined && <AddVariety initial={editVariety} type={addType}
          onClose={() => setEditVariety(undefined)} onSave={(v) => { saveVariety(v); setEditVariety(undefined); }} />}
        {showBell && <BellSettings settings={settings} setSettings={setSettings} onClose={() => setShowBell(false)} pending={pendingCount} />}
        {showSync && <SyncModal user={user} onClose={() => setShowSync(false)} />}
      </div>
    </VarietyCtx.Provider>
  );
}

function TabBtn({ active, onClick, icon: Icon, label }) {
  return (<button className={`tab ${active ? "on" : ""}`} onClick={onClick}>
    <Icon size={20} strokeWidth={active ? 2.4 : 1.9} /><span>{label}</span></button>);
}

/* ================================================================== */
/*  REMINDER SETTINGS                                                  */
/* ================================================================== */

function BellSettings({ settings, setSettings, onClose, pending }) {
  const [status, setStatus] = useState("Notification" in window ? Notification.permission : "unsupported");
  const toggle = async () => {
    if (!settings.notify) {
      const p = await askNotify();
      setStatus(p);
      if (p === "granted") { setSettings((s) => ({ ...s, notify: true })); fireNotify("Reminders on", "I'll nudge you when your grows need attention."); }
    } else setSettings((s) => ({ ...s, notify: false }));
  };
  return (
    <CenterModal onClose={onClose}>
      <div className="modal-head"><Bell size={18} /><b>Reminders</b></div>
      <p className="modal-p">A daily nudge for whatever needs doing — misting, watering, uncovering, rinsing sprouts, or harvesting.</p>
      <div className="setrow">
        <div><b>Daily notification</b><span>{status === "unsupported" ? "Not supported on this device" : status === "denied" ? "Blocked — enable in browser settings" : settings.notify ? "On" : "Off"}</span></div>
        <button className={`toggle ${settings.notify ? "on" : ""}`} onClick={toggle} disabled={status === "unsupported" || status === "denied"}><span /></button>
      </div>
      <label className="setrow">
        <div><b>Reminder time</b><span>When to send the daily summary</span></div>
        <input type="time" value={settings.time} onChange={(e) => setSettings((s) => ({ ...s, time: e.target.value, lastNotified: "" }))} />
      </label>
      <button className="btn ghost wide" onClick={() => fireNotify("Test reminder", pending ? `${pending} task${pending > 1 ? "s" : ""} waiting today.` : "Nothing needs doing right now — nice.")}>
        Send a test reminder
      </button>
      <p className="modal-note">Notifications fire while the app is open or freshly backgrounded. For alerts when it's fully closed, add Understory to your Home Screen and pair it with a push service.</p>
      <button className="btn primary wide" onClick={onClose}>Done</button>
    </CenterModal>
  );
}

/* ================================================================== */
/*  SYNC / ACCOUNT                                                     */
/* ================================================================== */

function SyncModal({ user, onClose }) {
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const friendly = (code) => ({
    "auth/invalid-email": "That email doesn't look right.",
    "auth/weak-password": "Password needs at least 6 characters.",
    "auth/email-already-in-use": "That account already exists — use Sign in.",
    "auth/user-not-found": "No account with that email — use Create account.",
    "auth/wrong-password": "Email or password doesn't match.",
    "auth/invalid-credential": "Email or password doesn't match.",
    "auth/too-many-requests": "Too many tries — wait a minute and try again.",
    "auth/network-request-failed": "No connection — try again when you're online.",
  }[code] || "Something went wrong — try again.");

  const go = async (mode) => {
    if (!email.trim() || !pass) { setErr("Enter an email and a password."); return; }
    setBusy(true); setErr("");
    try {
      if (mode === "in") await fb.auth.signInWithEmailAndPassword(email.trim(), pass);
      else await fb.auth.createUserWithEmailAndPassword(email.trim(), pass);
      onClose();
    } catch (e) { setErr(friendly(e && e.code)); }
    finally { setBusy(false); }
  };

  return (
    <CenterModal onClose={onClose}>
      <div className="modal-head"><Cloud size={18} /><b>Sync</b></div>

      {!fb.ready && (<>
        <p className="modal-p">Sync is off — this copy is running local-only, so your grows stay on this device.</p>
        <p className="modal-note">To sync between iPhone and iPad, paste your Firebase config into <b>app.jsx</b> (the README in the repo walks through it), then reload.</p>
        <button className="btn primary wide" onClick={onClose}>Done</button>
      </>)}

      {fb.ready && !user && (<>
        <p className="modal-p">Sign in with the same email on each device and your grows and library stay in step everywhere.</p>
        <Field label="Email"><input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></Field>
        <Field label="Password"><input type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="6+ characters" /></Field>
        {err && <p className="errline">{err}</p>}
        <button className="btn primary wide" disabled={busy} onClick={() => go("in")}>{busy ? "Working…" : "Sign in"}</button>
        <button className="btn ghost wide" disabled={busy} onClick={() => go("up")}>Create account</button>
      </>)}

      {fb.ready && user && (<>
        <div className="setrow">
          <div><b>Syncing as</b><span>{user.email}</span></div>
          <Check size={18} style={{ color: "var(--green)" }} />
        </div>
        <p className="modal-note">Grows and your library mirror live to every device signed in with this account. Reminder settings stay per-device. Signing out keeps a local copy here.</p>
        <button className="btn danger wide" onClick={() => { try { fb.auth.signOut(); } catch { /* noop */ } onClose(); }}><LogOut size={16} /> Sign out</button>
        <button className="btn primary wide" onClick={onClose}>Done</button>
      </>)}
    </CenterModal>
  );
}

/* ================================================================== */
/*  GROWS SCREEN                                                       */
/* ================================================================== */

function GrowsScreen({ grows, tasks, onTask, onOpen, onAdd, onBrowse }) {
  if (grows.length === 0) {
    return (
      <div className="empty">
        <div className="empty-art"><Seedling stage="light" progress={0.7} color="#2F8F55" size={140} /></div>
        <h2>Nothing growing yet</h2>
        <p>Start your first tray or jar and Understory tracks every stage — from soak to the day it's ready to eat.</p>
        <button className="btn primary" onClick={onAdd}><Plus size={18} /> Start a grow</button>
        <button className="btn ghost" onClick={onBrowse}>Browse the library</button>
      </div>
    );
  }
  const active = grows.filter((g) => !g.harvestedAt);
  const done = grows.filter((g) => g.harvestedAt);
  const openTasks = tasks.filter((t) => !t.done);
  return (
    <div className="stack">
      {openTasks.length > 0 && (
        <div className="today">
          <div className="today-head"><Bell size={14} /> Today · {openTasks.length} to do</div>
          {openTasks.map((t) => (
            <button key={t.id} className="task" onClick={() => onTask(t)}>
              <span className="task-check" style={{ borderColor: t.color }} />
              <div className="task-txt"><b>{t.label}</b><span>{t.sub}</span></div>
              {t.kind === "rinse" ? <RefreshCw size={16} /> : t.kind === "harvest" ? <Scissors size={16} /> :
                t.kind === "water" ? <Droplets size={16} /> : <Check size={16} />}
            </button>
          ))}
        </div>
      )}
      <div className="screen-head"><h1>Your grows</h1><span className="count">{active.length} growing</span></div>
      {active.map((g) => <GrowCard key={g.id} grow={g} onOpen={onOpen} />)}
      {done.length > 0 && (<>
        <div className="divider"><span>Finished</span></div>
        {done.map((g) => <GrowCard key={g.id} grow={g} onOpen={onOpen} />)}
      </>)}
      <div className="pad" />
    </div>
  );
}

function GrowCard({ grow, onOpen }) {
  const { byId } = useContext(VarietyCtx);
  const v = byId[grow.varietyId];
  if (!v) return (
    <button className="card grow-card" onClick={() => onOpen(grow.id)}>
      <div className="grow-body"><h3>{grow.nickname || "Removed variety"}</h3><p className="next">This variety was deleted from the library.</p></div>
    </button>
  );
  const s = computeStatus(grow, v);
  const total = v.type === "sprout" ? v.sproutMax : v.harvestMax;
  const rinseInfo = v.type === "sprout" && (s.stage === "sprouting" || s.stage === "soak")
    ? `${rinsesToday(grow)}/${v.rinsesPerDay} rinses today` : null;
  return (
    <button className="card grow-card" onClick={() => onOpen(grow.id)}>
      <div className="grow-art"><GrowArt v={v} stage={s.stage} progress={s.progress} size={92} /></div>
      <div className="grow-body">
        <div className="grow-top">
          <div><h3>{grow.nickname || v.name}</h3><span className="sub">{v.type === "sprout" ? "Sprouts" : "Microgreen"} · {v.name}</span></div>
          <Ring progress={s.progress} color={s.color} day={s.dayIndex} />
        </div>
        <div className="stagebar">
          <span className="pill" style={{ background: s.color + "1f", color: s.color }}>{s.label}</span>
          {s.stage !== "harvested" && s.stage !== "scheduled" && <span className="daytext">Day {Math.max(0, s.dayIndex)} of {total}</span>}
        </div>
        <p className="next">{rinseInfo || s.next}</p>
      </div>
      <ChevronRight className="chev" size={18} />
    </button>
  );
}

/* ================================================================== */
/*  GROW DETAIL                                                        */
/* ================================================================== */

function GrowDetail({ grow, onClose, onUpdate, onDelete }) {
  const { byId } = useContext(VarietyCtx);
  const v = byId[grow.varietyId];
  const [splash, setSplash] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  if (!v) return (
    <Sheet onClose={onClose}><div className="detail"><h1 className="detail-title">{grow.nickname || "Removed variety"}</h1>
      <p className="detail-sub">This variety no longer exists in your library.</p>
      <button className="btn danger wide" onClick={() => onDelete(grow.id)}><Trash2 size={16} /> Delete this grow</button></div></Sheet>
  );
  const s = computeStatus(grow, v);
  const isSprout = v.type === "sprout";
  const guide = buildAnyGuide(v);
  const watered = wateredToday(grow), rinses = rinsesToday(grow);

  const logWater = () => { if (watered) return; onUpdate(grow.id, { waterLog: [...(grow.waterLog || []), new Date().toISOString()] }); setSplash(true); setTimeout(() => setSplash(false), 900); };
  const logRinse = () => { onUpdate(grow.id, { rinseLog: [...(grow.rinseLog || []), new Date().toISOString()] }); setSplash(true); setTimeout(() => setSplash(false), 900); };
  const harvest = () => onUpdate(grow.id, { harvestedAt: new Date().toISOString() });

  const phaseKey = isSprout
    ? { scheduled: "soak", soak: "soak", sprouting: "rinse", ready: "harvest", overdue: "harvest", harvested: "harvest" }[s.stage]
    : { scheduled: "sow", blackout: "blackout", light: "light", ready: "harvest", overdue: "harvest", harvested: "harvest" }[s.stage];

  const timeline = isSprout
    ? [{ k: "soak", label: "Soak", date: s.dates.start, on: s.stage === "soak" },
       { k: "rinse", label: "Rinse", date: addDays(s.dates.start, 1), on: s.stage === "sprouting" },
       { k: "ready", label: "Ready", date: s.dates.from, on: s.stage === "ready" || s.stage === "overdue" }]
    : [{ k: "blackout", label: "Blackout", date: s.dates.start, on: s.stage === "blackout" },
       { k: "light", label: "Light", date: s.dates.lightStart, on: s.stage === "light" },
       { k: "ready", label: "Harvest", date: s.dates.from, on: s.stage === "ready" || s.stage === "overdue" }];

  const lastLog = isSprout ? (grow.rinseLog || []).slice(-1)[0] : (grow.waterLog || []).slice(-1)[0];

  return (
    <Sheet onClose={onClose}>
      <div className="detail">
        <div className="detail-hero" style={{ background: `linear-gradient(160deg, ${v.color}14, transparent)` }}>
          {splash && <div className="splash"><Droplets size={26} /></div>}
          <GrowArt v={v} stage={s.stage} progress={s.progress} size={132} />
          <span className="pill big" style={{ background: s.color + "22", color: s.color }}>{s.label}</span>
        </div>
        <h1 className="detail-title">{grow.nickname || v.name}</h1>
        <p className="detail-sub">{isSprout ? "Sprouts" : "Microgreen"} · {v.name} · {v.flavor.toLowerCase()}</p>

        {s.stage !== "harvested" && (
          <div className="timeline">
            {timeline.map((ph) => {
              const past = new Date() >= addDays(ph.date, 0) && !ph.on;
              return (
                <div key={ph.k} className={`tl-node ${ph.on ? "on" : ""} ${past ? "past" : ""}`}>
                  <div className="tl-dot" style={ph.on ? { background: s.color } : {}} />
                  <div className="tl-label">{ph.label}</div>
                  <div className="tl-date">{fmtDate(ph.date)}</div>
                </div>
              );
            })}
          </div>
        )}

        {s.stage !== "harvested" && (
          <section className="care">
            <div className="care-head"><Gauge size={16} /> Right now</div>
            <p className="care-now">{s.next}</p>
            <div className="care-stats">
              <Stat icon={Thermometer} label="Keep at" value={`${v.tempC[0]}–${v.tempC[1]}°C`} />
              {isSprout ? <Stat icon={RefreshCw} label="Rinse" value={`${v.rinsesPerDay}× / day`} />
                : <Stat icon={Sun} label="Light" value={`${v.lightHrs[0]}–${v.lightHrs[1]} h`} />}
              <Stat icon={CalendarDays} label="Ready" value={fmtDate(s.dates.from)} />
            </div>
          </section>
        )}

        {s.stage !== "harvested" && (
          <div className="actions">
            {isSprout ? (
              <button className={`btn wide ${rinses >= v.rinsesPerDay ? "done" : "primary"}`} onClick={logRinse}>
                <RefreshCw size={18} /> {rinses >= v.rinsesPerDay ? `Rinsed ${rinses}× today` : `Log rinse (${rinses}/${v.rinsesPerDay})`}
              </button>
            ) : (s.stage === "light" || s.stage === "blackout") && (
              <button className={`btn wide ${watered ? "done" : "primary"}`} onClick={logWater}>
                {watered ? <><Check size={18} /> Watered today</> : <><Droplets size={18} /> Water today</>}
              </button>
            )}
            {(s.stage === "ready" || s.stage === "overdue" || s.stage === "light" || s.stage === "sprouting") && (
              <button className="btn wide harvest" onClick={harvest}>
                {isSprout ? <><CircleCheck size={18} /> Mark finished</> : <><Scissors size={18} /> Mark harvested</>}
              </button>
            )}
          </div>
        )}
        {lastLog && <p className="lastwater">Last {isSprout ? "rinsed" : "watered"} {relDay(lastLog)} · {(isSprout ? grow.rinseLog : grow.waterLog || []).length} logged</p>}

        {grow.harvestedAt && <div className="harvested-note"><CircleCheck size={18} /> {isSprout ? "Finished" : "Harvested"} {fmtDate(grow.harvestedAt)}. Nice work.</div>}

        <section className="method">
          <div className="care-head"><BookOpen size={16} /> Full method</div>
          {guide.map((st) => {
            const cur = st.key === phaseKey;
            return (
              <div key={st.key} className={`method-step ${cur ? "cur" : ""}`}>
                <span className="ms-icon" style={cur ? { background: v.color, color: "#fff" } : {}}><st.icon size={15} /></span>
                <div><div className="ms-top"><b>{st.title}</b><span>{st.meta}</span></div><p>{st.body}</p></div>
              </div>
            );
          })}
        </section>

        <button className="btn danger wide" onClick={() => setConfirmDel(true)}><Trash2 size={16} /> Delete this grow</button>
        {confirmDel && (
          <div className="confirm"><p>Delete “{grow.nickname || v.name}”? This can't be undone.</p>
            <div className="confirm-row"><button className="btn ghost" onClick={() => setConfirmDel(false)}>Keep it</button>
              <button className="btn danger" onClick={() => onDelete(grow.id)}>Delete</button></div></div>
        )}
        <div className="pad" />
      </div>
    </Sheet>
  );
}

function relDay(iso) { const d = daysBetween(iso, new Date()); return d === 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`; }
function Stat({ icon: Icon, label, value }) {
  return (<div className="stat"><Icon size={15} /><div><span>{label}</span><b>{value}</b></div></div>);
}

/* ================================================================== */
/*  LIBRARY                                                            */
/* ================================================================== */

function LibraryScreen({ onOpen, onAdd }) {
  const { list } = useContext(VarietyCtx);
  const [type, setType] = useState("microgreen");
  const [q, setQ] = useState("");
  const items = list.filter((v) => v.type === type &&
    (v.name + (v.cultivar || "") + v.flavor).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="stack">
      <div className="screen-head"><h1>Library</h1><span className="count">{items.length} varieties</span></div>
      <div className="seg">
        <button className={type === "microgreen" ? "on" : ""} onClick={() => setType("microgreen")}>Microgreens</button>
        <button className={type === "sprout" ? "on" : ""} onClick={() => setType("sprout")}>Bean sprouts</button>
      </div>
      <input className="search" placeholder="Search varieties or flavours" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="grid">
        {items.map((v) => {
          const total = v.type === "sprout" ? v.sproutMax : v.harvestMax;
          const min = v.type === "sprout" ? v.sproutMin : v.harvestMin;
          return (
            <button key={v.id} className="tile" onClick={() => onOpen(v.id)}>
              <div className="tile-art" style={{ background: `radial-gradient(circle at 50% 120%, ${v.color}22, transparent 70%)` }}>
                <GrowArt v={v} stage={v.type === "sprout" ? "sprouting" : "light"} progress={0.66} size={78} count={3} />
              </div>
              <div className="tile-name"><h3>{v.name}</h3>{v.custom && <span className="badge">Yours</span>}</div>
              <span className="sub">{v.cultivar || (v.type === "sprout" ? "Sprouts" : "Microgreen")}</span>
              <div className="tile-foot"><DiffDots level={v.difficulty} /><span className="days">{min}–{total}d</span></div>
            </button>
          );
        })}
        <button className="tile add-tile" onClick={() => onAdd(type)}>
          <div className="add-plus"><Plus size={26} /></div>
          <h3>Add your own</h3><span className="sub">{type === "sprout" ? "a new sprout" : "a new microgreen"}</span>
        </button>
      </div>
      <div className="pad" />
    </div>
  );
}

function VarietyDetail({ vid, onClose, onStart, onEdit, onDelete }) {
  const { byId } = useContext(VarietyCtx);
  const v = byId[vid];
  const [confirmDel, setConfirmDel] = useState(false);
  if (!v) return null;
  const isSprout = v.type === "sprout";
  const guide = buildAnyGuide(v);
  const min = isSprout ? v.sproutMin : v.harvestMin;
  const max = isSprout ? v.sproutMax : v.harvestMax;
  return (
    <Sheet onClose={onClose}>
      <div className="detail">
        <div className="detail-hero" style={{ background: `linear-gradient(160deg, ${v.color}18, transparent)` }}>
          <GrowArt v={v} stage={isSprout ? "ready" : "ready"} progress={0.9} size={140} />
        </div>
        <div className="vd-title"><h1 className="detail-title">{v.name}</h1>{v.custom && <span className="badge">Yours</span>}</div>
        <p className="detail-sub">{v.cultivar ? v.cultivar + " · " : ""}{isSprout ? "Bean sprout" : "Microgreen"}</p>

        <div className="facts">
          <Fact label="Flavour" value={v.flavor} />
          <Fact label="Difficulty" value={DIFF_LABEL[v.difficulty]} />
          <Fact label="Ready in" value={`${min}–${max} days`} />
          <Fact label="Temperature" value={`${v.tempC[0]}–${v.tempC[1]}°C`} />
          {isSprout ? <Fact label="Rinse" value={`${v.rinsesPerDay}× / day`} /> : <Fact label="Soak" value={v.soakHours ? `${v.soakHours} hours` : "None"} />}
          {isSprout ? <Fact label="Per jar" value={v.amount || "—"} /> : <Fact label="Yield" value={v.yield} />}
        </div>

        <section className="method">
          <div className="care-head"><BookOpen size={16} /> How to grow it</div>
          {guide.map((st) => (
            <div key={st.key} className="method-step">
              <span className="ms-icon"><st.icon size={15} /></span>
              <div><div className="ms-top"><b>{st.title}</b><span>{st.meta}</span></div><p>{st.body}</p></div>
            </div>
          ))}
        </section>

        {v.tips?.length > 0 && (
          <section className="tips">
            <div className="care-head"><Sparkles size={16} /> Grower's notes</div>
            {v.tips.map((t, i) => <p key={i} className="tip"><Leaf size={13} /> {t}</p>)}
          </section>
        )}

        <button className="btn primary wide" onClick={() => onStart(v.id)}><Plus size={18} /> Start growing {v.name}</button>
        {v.custom && (
          <div className="confirm-row" style={{ marginTop: 10 }}>
            <button className="btn ghost" onClick={() => onEdit(v)}><Pencil size={16} /> Edit</button>
            <button className="btn danger" onClick={() => setConfirmDel(true)}><Trash2 size={16} /> Delete</button>
          </div>
        )}
        {confirmDel && (
          <div className="confirm"><p>Remove “{v.name}” from your library? Existing grows of it will show as removed.</p>
            <div className="confirm-row"><button className="btn ghost" onClick={() => setConfirmDel(false)}>Keep it</button>
              <button className="btn danger" onClick={() => onDelete(v.id)}>Delete</button></div></div>
        )}
        <div className="pad" />
      </div>
    </Sheet>
  );
}

function Fact({ label, value }) { return <div className="fact"><span>{label}</span><b>{value}</b></div>; }

/* ================================================================== */
/*  ADD / EDIT VARIETY                                                 */
/* ================================================================== */

const MICRO_FLAGS = [
  ["weight", "Weight during blackout"], ["mucilaginous", "Gel-forming seed (don't soak)"],
  ["hulls", "Sheds seed hulls"], ["warmth", "Likes it warm"], ["slow", "Slow / uneven"], ["crack", "Crack seed first"],
];

function AddVariety({ initial, type, onClose, onSave }) {
  const isEdit = !!initial;
  const t = initial ? initial.type : type;
  const isSprout = t === "sprout";
  const [f, setF] = useState(() => initial || {
    name: "", cultivar: "", color: isSprout ? "#8FB56B" : "#4E8C4A", flavor: "", difficulty: 1, yield: "Medium",
    soakHours: isSprout ? 8 : 0, tempC: isSprout ? [18, 22] : [18, 22],
    blackoutDays: 4, harvestMin: 8, harvestMax: 12, lightHrs: [12, 16], density: "1 tbsp per small tray", flags: [],
    rinsesPerDay: 2, sproutMin: 3, sproutMax: 5, amount: "2 tbsp dry per jar",
    tips: [],
  });
  const [tipsText, setTipsText] = useState((initial?.tips || []).join("\n"));
  const set = (k, val) => setF((x) => ({ ...x, [k]: val }));
  const setPair = (k, i, val) => setF((x) => { const a = [...x[k]]; a[i] = Number(val); return { ...x, [k]: a }; });
  const toggleFlag = (fl) => setF((x) => ({ ...x, flags: x.flags.includes(fl) ? x.flags.filter((y) => y !== fl) : [...x.flags, fl] }));

  const valid = f.name.trim().length > 0;
  const save = () => {
    if (!valid) return;
    const base = {
      id: initial?.id || `c_${Date.now()}`, type: t, custom: true,
      name: f.name.trim(), cultivar: f.cultivar.trim(), family: initial?.family || "Custom",
      color: f.color, flavor: f.flavor.trim() || "Fresh", difficulty: Number(f.difficulty), yield: f.yield,
      tempC: f.tempC.map(Number), tips: tipsText.split("\n").map((s) => s.trim()).filter(Boolean),
    };
    const full = isSprout
      ? { ...base, soakHours: Number(f.soakHours), rinsesPerDay: Number(f.rinsesPerDay), sproutMin: Number(f.sproutMin), sproutMax: Number(f.sproutMax), amount: f.amount.trim(), flags: f.flags.filter((x) => x === "greenup") }
      : { ...base, soakHours: Number(f.soakHours), blackoutDays: Number(f.blackoutDays), harvestMin: Number(f.harvestMin), harvestMax: Number(f.harvestMax), lightHrs: f.lightHrs.map(Number), density: f.density.trim() || "Even layer", flags: [...(Number(f.soakHours) > 0 ? ["soak"] : []), ...f.flags] };
    onSave(full);
  };

  return (
    <Sheet onClose={onClose}>
      <div className="detail add">
        <h1 className="detail-title small">{isEdit ? "Edit variety" : `New ${isSprout ? "sprout" : "microgreen"}`}</h1>
        <p className="detail-sub">{isSprout ? "Jar-and-rinse method." : "Soil / mat method with a blackout phase."}</p>

        <div className="preview-line">
          <GrowArt v={{ ...f, type: t }} stage={isSprout ? "sprouting" : "light"} progress={0.6} size={64} count={3} />
          <div><b>{f.name || "Your variety"}</b><span>{f.flavor || "flavour"}</span></div>
        </div>

        <Field label="Name"><input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={isSprout ? "e.g. Soybean" : "e.g. Cress"} /></Field>
        <Field label="Cultivar (optional)"><input value={f.cultivar} onChange={(e) => set("cultivar", e.target.value)} placeholder="e.g. Curled" /></Field>
        <Field label="Flavour"><input value={f.flavor} onChange={(e) => set("flavor", e.target.value)} placeholder="e.g. Peppery & crisp" /></Field>

        <div className="row2">
          <Field label="Colour"><div className="colorrow"><input type="color" value={f.color} onChange={(e) => set("color", e.target.value)} /><span style={{ color: f.color }}>{f.color}</span></div></Field>
          <Field label="Difficulty">
            <select value={f.difficulty} onChange={(e) => set("difficulty", e.target.value)}>
              <option value={1}>Easy</option><option value={2}>Moderate</option><option value={3}>Advanced</option>
            </select>
          </Field>
        </div>

        <div className="row2">
          <Field label="Soak (hours)"><input type="number" min="0" value={f.soakHours} onChange={(e) => set("soakHours", e.target.value)} /></Field>
          <Field label={isSprout ? "Rinses / day" : "Blackout (days)"}>
            <input type="number" min="0" value={isSprout ? f.rinsesPerDay : f.blackoutDays} onChange={(e) => set(isSprout ? "rinsesPerDay" : "blackoutDays", e.target.value)} />
          </Field>
        </div>

        <div className="row2">
          <Field label="Ready from (day)"><input type="number" min="1" value={isSprout ? f.sproutMin : f.harvestMin} onChange={(e) => set(isSprout ? "sproutMin" : "harvestMin", e.target.value)} /></Field>
          <Field label="Ready until (day)"><input type="number" min="1" value={isSprout ? f.sproutMax : f.harvestMax} onChange={(e) => set(isSprout ? "sproutMax" : "harvestMax", e.target.value)} /></Field>
        </div>

        <div className="row2">
          <Field label="Temp min °C"><input type="number" value={f.tempC[0]} onChange={(e) => setPair("tempC", 0, e.target.value)} /></Field>
          <Field label="Temp max °C"><input type="number" value={f.tempC[1]} onChange={(e) => setPair("tempC", 1, e.target.value)} /></Field>
        </div>

        {isSprout ? (
          <>
            <Field label="Seed per jar"><input value={f.amount} onChange={(e) => set("amount", e.target.value)} placeholder="e.g. 3 tbsp dry per jar" /></Field>
            <label className="checkline"><input type="checkbox" checked={f.flags.includes("greenup")} onChange={() => toggleFlag("greenup")} /> Green up in light on the final day</label>
          </>
        ) : (
          <>
            <div className="row2">
              <Field label="Light min (h)"><input type="number" value={f.lightHrs[0]} onChange={(e) => setPair("lightHrs", 0, e.target.value)} /></Field>
              <Field label="Light max (h)"><input type="number" value={f.lightHrs[1]} onChange={(e) => setPair("lightHrs", 1, e.target.value)} /></Field>
            </div>
            <Field label="Seeding density"><input value={f.density} onChange={(e) => set("density", e.target.value)} placeholder="e.g. 1 tbsp per small tray" /></Field>
            <div className="field"><span>Growing traits</span>
              <div className="flags">{MICRO_FLAGS.map(([k, lbl]) => (
                <button key={k} className={`flagchip ${f.flags.includes(k) ? "on" : ""}`} onClick={() => toggleFlag(k)}>{lbl}</button>
              ))}</div>
            </div>
          </>
        )}

        <Field label="Grower's notes (one per line)"><textarea rows={3} value={tipsText} onChange={(e) => setTipsText(e.target.value)} placeholder={"A tip per line…"} /></Field>

        <button className={`btn wide ${valid ? "primary" : "done"}`} onClick={save} disabled={!valid}>
          <Check size={18} /> {isEdit ? "Save changes" : "Add to library"}
        </button>
        <div className="pad" />
      </div>
    </Sheet>
  );
}

function Field({ label, children }) { return (<label className="field"><span>{label}</span>{children}</label>); }

/* ================================================================== */
/*  ADD GROW                                                           */
/* ================================================================== */

function AddGrow({ prefill, onClose, onAdd }) {
  const { list, byId } = useContext(VarietyCtx);
  const [vid, setVid] = useState(prefill || null);
  const [nick, setNick] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [trays, setTrays] = useState(1);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const v = vid ? byId[vid] : null;
  const isSprout = v?.type === "sprout";
  const items = list.filter((x) => (filter === "all" || x.type === filter) &&
    (x.name + (x.cultivar || "")).toLowerCase().includes(q.toLowerCase()));

  const create = () => {
    if (!vid) return;
    onAdd({ id: `g_${Date.now()}`, varietyId: vid, nickname: nick.trim(),
      sowDate: startOfDay(date + "T00:00").toISOString(), trays,
      waterLog: [], rinseLog: [], acks: {}, createdAt: new Date().toISOString() });
  };
  const readyDay = v ? (isSprout ? v.sproutMin : v.harvestMin) : 0;
  const midDay = v ? (isSprout ? 1 : v.blackoutDays) : 0;

  return (
    <Sheet onClose={onClose}>
      <div className="detail add">
        <h1 className="detail-title small">Start a grow</h1>
        {!v && (<>
          <p className="detail-sub">Pick what you're growing.</p>
          <div className="seg small">
            <button className={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>All</button>
            <button className={filter === "microgreen" ? "on" : ""} onClick={() => setFilter("microgreen")}>Microgreens</button>
            <button className={filter === "sprout" ? "on" : ""} onClick={() => setFilter("sprout")}>Sprouts</button>
          </div>
          <input className="search" placeholder="Search varieties" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="picklist">
            {items.map((x) => (
              <button key={x.id} className="pick" onClick={() => setVid(x.id)}>
                <span className="dot" style={{ background: x.color }} />
                <div className="pick-txt"><b>{x.name}</b><span>{x.type === "sprout" ? "Sprouts" : "Microgreen"} · {x.type === "sprout" ? x.sproutMin + "–" + x.sproutMax : x.harvestMin + "–" + x.harvestMax}d</span></div>
                <DiffDots level={x.difficulty} />
              </button>
            ))}
          </div>
        </>)}

        {v && (<>
          <button className="picked" onClick={() => setVid(null)}>
            <span className="dot" style={{ background: v.color }} />
            <div className="pick-txt"><b>{v.name}</b><span>{isSprout ? "Sprouts" : "Microgreen"} — tap to change</span></div>
          </button>
          <Field label={<>Nickname <i>(optional)</i></>}><input value={nick} onChange={(e) => setNick(e.target.value)} placeholder={`e.g. Kitchen ${v.name.toLowerCase()}`} /></Field>
          <Field label={isSprout ? "Start date" : "Sowing date"}>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <p className="fieldnote">{isSprout ? `Soak the seed ${v.soakHours}h to begin.` : v.soakHours ? `Soak the seed ${v.soakHours}h before this.` : "No soaking needed for this one."}</p>
          {!isSprout && (
            <Field label="Trays">
              <div className="stepper">
                <button onClick={() => setTrays((t) => Math.max(1, t - 1))}><Minus size={16} /></button>
                <b>{trays}</b><button onClick={() => setTrays((t) => Math.min(20, t + 1))}><Plus size={16} /></button>
              </div>
            </Field>
          )}
          <div className="preview-line">
            <GrowArt v={v} stage={isSprout ? "sprouting" : "light"} progress={0.6} size={64} count={3} />
            <div><b>Ready around {fmtDate(addDays(startOfDay(date + "T00:00"), readyDay))}</b>
              <span>{isSprout ? `Rinsing from ${fmtDate(addDays(startOfDay(date + "T00:00"), 1))}` : `Blackout until ${fmtDate(addDays(startOfDay(date + "T00:00"), midDay))}`}</span></div>
          </div>
          <button className="btn primary wide" onClick={create}>
            {isSprout ? <><Droplets size={18} /> Start soaking</> : <><Sprout size={18} /> Add to my grows</>}
          </button>
        </>)}
        <div className="pad" />
      </div>
    </Sheet>
  );
}

/* ================================================================== */
/*  GUIDE                                                              */
/* ================================================================== */

const MICRO_PHASES = [
  { icon: Droplets, color: "#3E8FB0", title: "Soak", tag: "Some seeds only", body: "Larger seeds — peas, sunflower, wheatgrass, beet — drink up overnight so they burst evenly. Small brassicas and any gel-forming seed skip this and just get misted." },
  { icon: Clock, color: "#C79A34", title: "Blackout", tag: "2–6 days", body: "Covered and dark, the seeds germinate and stretch toward light. Warmth (18–24°C) and constant surface moisture matter most. A light weight builds strong, even stems." },
  { icon: Sun, color: "#2F8F55", title: "Light", tag: "Until harvest", body: "Uncover when shoots press against the lid. Bright indirect light greens them and thickens the stems. Water from below, off the leaves, with a little airflow to prevent mould." },
  { icon: Scissors, color: "#1F7A44", title: "Harvest", tag: "The payoff", body: "When the seed leaves are open and colour is full, snip just above the soil with clean scissors. Rinse, dry well, and refrigerate — most keep a good week." },
];
const MICRO_PROBLEMS = [
  { title: "Fuzzy white on the roots?", body: "Usually root hairs, not mould — they vanish when misted. True mould is web-like and smells musty; improve airflow and water less." },
  { title: "Tall, pale and floppy?", body: "Too little light after blackout. Move somewhere brighter and uncover a touch earlier next time." },
  { title: "Patchy germination?", body: "Sow more evenly, keep the surface consistently moist through blackout, and give slow seeds like beet and coriander extra days." },
];
const SPROUT_PHASES = [
  { icon: Droplets, color: "#3E8FB0", title: "Soak", tag: "6–12 hours", body: "Rinse, then cover generously with cool water until the seeds swell. Bigger beans like chickpea drink longest; tiny seeds like alfalfa only need a few hours." },
  { icon: Wind, color: "#8A8F7A", title: "Drain & set", tag: "The key step", body: "Drain completely and prop the jar mesh-side down at an angle, warm and out of direct sun. Airflow and full drainage are what keep sprouts sweet." },
  { icon: RefreshCw, color: "#C79A34", title: "Rinse & drain", tag: "2–3× a day", body: "Flood, swirl, and drain thoroughly two or three times a day until tails appear. Standing water is the single biggest cause of spoilage." },
  { icon: Sun, color: "#2F8F55", title: "Green up", tag: "Optional", body: "Small seeds — alfalfa, clover, broccoli, radish — can sit in indirect light for the last day to turn their leaves green." },
  { icon: Scissors, color: "#1F7A44", title: "Harvest", tag: "Day 2–7", body: "When tails are 1–4 cm (or leaves show), rinse, drain very well, and refrigerate. Eat the whole sprout — seed, root and shoot." },
];
const SPROUT_PROBLEMS = [
  { title: "Musty or sour smell?", body: "Not draining enough. Rinse more often, drain until no water pools, and make sure air can circulate around the jar." },
  { title: "Nothing sprouting?", body: "Seed may be old, too cold, or over-soaked. Use fresh seed sold for sprouting, keep at room temperature, and don't soak beyond the stated time." },
  { title: "Slimy or grey patches?", body: "Contamination from standing water or heat. Discard the batch, wash the jar well, and rinse more frequently next time." },
];

function GuideScreen() {
  const [type, setType] = useState("microgreen");
  const isSprout = type === "sprout";
  const phases = isSprout ? SPROUT_PHASES : MICRO_PHASES;
  const problems = isSprout ? SPROUT_PROBLEMS : MICRO_PROBLEMS;
  return (
    <div className="stack">
      <div className="screen-head"><h1>How they grow</h1></div>
      <div className="seg">
        <button className={!isSprout ? "on" : ""} onClick={() => setType("microgreen")}>Microgreens</button>
        <button className={isSprout ? "on" : ""} onClick={() => setType("sprout")}>Bean sprouts</button>
      </div>
      <p className="lede">{isSprout
        ? "Sprouts grow in a jar with no soil and no light — just soak, then rinse and drain until they're ready. You eat the whole thing."
        : "Grown in soil or on a mat, microgreens germinate in the dark, green up under light, and get cut above the roots. Learn the four steps once and every variety follows."}</p>

      <div className="phases">
        {phases.map((p, i) => (
          <div key={p.title} className="phase">
            <div className="phase-rail"><span className="phase-num" style={{ background: p.color }}>{i + 1}</span>{i < phases.length - 1 && <span className="phase-line" />}</div>
            <div className="phase-body">
              <div className="phase-top"><span className="phase-icon" style={{ color: p.color, background: p.color + "18" }}><p.icon size={16} /></span><h3>{p.title}</h3><span className="phase-tag">{p.tag}</span></div>
              <p>{p.body}</p>
            </div>
          </div>
        ))}
      </div>

      {isSprout && (
        <div className="safety"><TriangleAlert size={15} /> Raw sprouts carry a small food-safety risk. Use clean jars and seed sold for sprouting, keep everything well-drained, and refrigerate promptly. If in doubt, a quick steam or stir-fry makes them safer.</div>
      )}

      <div className="care-head trouble-head"><TriangleAlert size={16} /> When something looks off</div>
      {problems.map((p) => (
        <div key={p.title} className="trouble"><span className="tr-icon"><TriangleAlert size={16} /></span><div><b>{p.title}</b><p>{p.body}</p></div></div>
      ))}
      <div className="pad" />
    </div>
  );
}

/* ================================================================== */
/*  SHEET + MODAL                                                      */
/* ================================================================== */

function Sheet({ children, onClose }) {
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <div className="sheet-scroll">{children}</div>
      </div>
    </div>
  );
}
function CenterModal({ children, onClose }) {
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  return (<div className="modal-bg" onClick={onClose}><div className="modal" onClick={(e) => e.stopPropagation()}>{children}</div></div>);
}

/* ================================================================== */
/*  STYLES                                                             */
/* ================================================================== */

const CSS = `
/* Self-hosted fonts — the four .ttf files sit next to index.html.
   If they're missing the app quietly falls back to system fonts. */
@font-face{font-family:'Fraunces';src:url('./fraunces.ttf') format('truetype');font-weight:100 900;font-style:normal;font-display:swap;}
@font-face{font-family:'Hanken Grotesk';src:url('./hanken.ttf') format('truetype');font-weight:100 900;font-style:normal;font-display:swap;}
@font-face{font-family:'DM Mono';src:url('./dmmono-regular.ttf') format('truetype');font-weight:400;font-style:normal;font-display:swap;}
@font-face{font-family:'DM Mono';src:url('./dmmono-medium.ttf') format('truetype');font-weight:500;font-style:normal;font-display:swap;}
:root{--ink:#232a20;--ink-soft:#5b6553;--canvas:#EBEFE4;--surface:#FBFCF9;--surface-2:#F2F5EC;
--line:#DEE3D4;--green:#2F8F55;--green-deep:#193a2a;--gold:#C79A34;--danger:#B5502F;--shadow:0 18px 40px -22px rgba(30,50,35,.35);}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
.wrap{min-height:100vh;background:#dfe4d6;display:flex;justify-content:center;font-family:'Hanken Grotesk',system-ui,sans-serif;color:var(--ink);}
.app{width:100%;max-width:460px;min-height:100vh;background:var(--canvas);position:relative;box-shadow:0 0 60px rgba(0,0,0,.06);overflow:hidden;}
.topbar{position:sticky;top:0;z-index:20;display:flex;align-items:center;justify-content:space-between;padding:16px 20px 12px;background:linear-gradient(var(--canvas),var(--canvas) 70%,transparent);}
.brand{display:flex;align-items:center;gap:9px;}
.mark{width:30px;height:30px;border-radius:9px;background:var(--green);color:#fff;display:grid;place-items:center;box-shadow:0 4px 12px -4px rgba(47,143,85,.6);}
.wordmark{font-family:'Fraunces',serif;font-weight:600;font-size:21px;letter-spacing:-.01em;}
.bellbtn{position:relative;width:38px;height:38px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--ink-soft);display:grid;place-items:center;cursor:pointer;}
.bell-dot{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:var(--danger);color:#fff;font-size:11px;font-weight:700;display:grid;place-items:center;font-family:'DM Mono',monospace;}
.topactions{display:flex;gap:8px;}
.bellbtn.on{color:var(--green);border-color:#bcd9c6;}
.errline{color:var(--danger);font-size:13px;margin:2px 0 10px;}
.screen{padding:4px 18px 120px;min-height:calc(100vh - 60px);}
.screen-head{display:flex;align-items:baseline;justify-content:space-between;margin:10px 2px 16px;}
.screen-head h1{font-family:'Fraunces',serif;font-weight:600;font-size:30px;margin:0;letter-spacing:-.02em;}
.count{font-family:'DM Mono',monospace;font-size:12px;color:var(--ink-soft);}
.stack{display:flex;flex-direction:column;}
.lede{font-size:15.5px;line-height:1.55;color:var(--ink-soft);margin:0 2px 20px;}

/* today panel */
.today{background:var(--green-deep);border-radius:20px;padding:14px 14px 8px;margin:6px 0 18px;box-shadow:var(--shadow);}
.today-head{display:flex;align-items:center;gap:7px;color:#cfe3d4;font-family:'DM Mono',monospace;font-size:11px;text-transform:uppercase;letter-spacing:.1em;margin:0 2px 10px;}
.task{display:flex;align-items:center;gap:12px;width:100%;background:rgba(255,255,255,.06);border:none;border-radius:13px;padding:11px 13px;margin-bottom:6px;cursor:pointer;text-align:left;color:#eef3ea;font-family:inherit;transition:background .15s;}
.task:active{background:rgba(255,255,255,.14);}
.task-check{width:20px;height:20px;border-radius:50%;border:2px solid;flex:0 0 auto;background:transparent;}
.task-txt{flex:1;min-width:0;}
.task-txt b{display:block;font-size:14.5px;font-weight:600;}
.task-txt span{font-size:12px;color:#a9c1af;}
.task svg{color:#a9c1af;flex:0 0 auto;}

/* cards */
.card{background:var(--surface);border:1px solid var(--line);border-radius:20px;box-shadow:var(--shadow);text-align:left;width:100%;cursor:pointer;font-family:inherit;color:inherit;transition:transform .18s ease;}
.card:active{transform:scale(.985);}
.grow-card{display:flex;align-items:stretch;gap:6px;padding:14px 12px 14px 6px;margin-bottom:14px;position:relative;}
.grow-art{flex:0 0 92px;display:grid;place-items:center;}
.grow-body{flex:1;min-width:0;padding:2px 6px 0 2px;}
.grow-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;}
.grow-body h3{font-family:'Fraunces',serif;font-size:18px;font-weight:600;margin:0;letter-spacing:-.01em;}
.sub{font-size:12.5px;color:var(--ink-soft);}
.stagebar{display:flex;align-items:center;gap:8px;margin:8px 0 6px;}
.pill{font-family:'DM Mono',monospace;font-size:11px;font-weight:500;padding:4px 9px;border-radius:999px;text-transform:uppercase;letter-spacing:.06em;white-space:nowrap;}
.pill.big{font-size:12px;padding:6px 14px;margin-top:4px;}
.daytext{font-family:'DM Mono',monospace;font-size:12px;color:var(--ink-soft);}
.next{font-size:13.5px;line-height:1.45;color:var(--ink-soft);margin:0;}
.chev{position:absolute;right:10px;top:50%;transform:translateY(-50%);color:var(--line);}
.ring{position:relative;flex:0 0 auto;}
.ring-num{position:absolute;inset:0;display:grid;place-items:center;font-family:'DM Mono',monospace;font-weight:500;font-size:17px;}
.diff{display:inline-flex;gap:3px;align-items:center;}
.diff i{width:6px;height:6px;border-radius:2px;display:block;}
.divider{display:flex;align-items:center;gap:12px;margin:8px 2px 16px;color:var(--ink-soft);}
.divider span{font-family:'DM Mono',monospace;font-size:11px;text-transform:uppercase;letter-spacing:.12em;}
.divider:before,.divider:after{content:"";height:1px;background:var(--line);flex:1;}

.empty{padding:36px 20px;text-align:center;display:flex;flex-direction:column;align-items:center;}
.empty-art{margin:20px 0 6px;}
.empty h2{font-family:'Fraunces',serif;font-size:25px;font-weight:600;margin:6px 0 8px;}
.empty p{color:var(--ink-soft);font-size:15px;line-height:1.55;max-width:300px;margin:0 0 22px;}

.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;font-family:inherit;font-size:15px;font-weight:600;border-radius:14px;padding:13px 18px;border:1px solid transparent;cursor:pointer;transition:.15s;}
.btn.primary{background:var(--green);color:#fff;box-shadow:0 8px 20px -8px rgba(47,143,85,.7);}
.btn.primary:active{transform:scale(.97);}
.btn.ghost{background:transparent;color:var(--green);}
.btn.wide{width:100%;margin-top:10px;}
.btn.harvest{background:var(--green-deep);color:#eef3ea;}
.btn.done{background:var(--surface-2);color:var(--green);border-color:var(--line);}
.btn.danger{background:transparent;color:var(--danger);border-color:var(--line);}
.btn:disabled{opacity:.7;}
.empty .btn.primary{margin-bottom:6px;}

.fab{position:fixed;bottom:88px;right:calc(50% - 230px + 20px);z-index:30;width:58px;height:58px;border-radius:20px;background:var(--green);color:#fff;border:none;display:grid;place-items:center;cursor:pointer;box-shadow:0 14px 30px -8px rgba(47,143,85,.75);transition:transform .16s;}
.fab:active{transform:scale(.92);}
@media(max-width:460px){.fab{right:20px;}}

.tabbar{position:fixed;bottom:0;left:50%;transform:translateX(-50%);width:100%;max-width:460px;z-index:25;display:flex;background:rgba(251,252,249,.92);backdrop-filter:blur(14px);border-top:1px solid var(--line);padding:8px 12px calc(8px + env(safe-area-inset-bottom));}
.tab{flex:1;background:none;border:none;display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px;color:var(--ink-soft);font-family:inherit;font-size:11px;font-weight:600;cursor:pointer;transition:color .15s;}
.tab.on{color:var(--green);}

/* segmented */
.seg{display:flex;background:var(--surface-2);border:1px solid var(--line);border-radius:14px;padding:4px;margin-bottom:16px;}
.seg button{flex:1;border:none;background:transparent;font-family:inherit;font-size:13.5px;font-weight:600;color:var(--ink-soft);padding:9px;border-radius:10px;cursor:pointer;transition:.15s;}
.seg button.on{background:var(--surface);color:var(--green);box-shadow:0 2px 6px -3px rgba(0,0,0,.2);}
.seg.small button{font-size:12.5px;padding:7px;}

.search{width:100%;padding:12px 15px;border-radius:14px;border:1px solid var(--line);background:var(--surface);font-family:inherit;font-size:15px;color:var(--ink);margin-bottom:16px;outline:none;}
.search:focus{border-color:var(--green);}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:13px;}
.tile{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:8px 12px 13px;text-align:left;cursor:pointer;font-family:inherit;color:inherit;box-shadow:var(--shadow);transition:transform .16s;}
.tile:active{transform:scale(.97);}
.tile-art{height:88px;display:grid;place-items:center;border-radius:12px;margin-bottom:6px;}
.tile-name{display:flex;align-items:center;gap:6px;}
.tile h3{font-family:'Fraunces',serif;font-size:17px;font-weight:600;margin:0;}
.tile .sub{font-size:12px;}
.tile-foot{display:flex;align-items:center;justify-content:space-between;margin-top:9px;}
.days{font-family:'DM Mono',monospace;font-size:12px;color:var(--ink-soft);}
.badge{font-family:'DM Mono',monospace;font-size:9.5px;text-transform:uppercase;letter-spacing:.08em;background:var(--surface-2);color:var(--green);padding:2px 6px;border-radius:6px;border:1px solid var(--line);}
.add-tile{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;border-style:dashed;background:transparent;box-shadow:none;min-height:170px;}
.add-plus{width:52px;height:52px;border-radius:16px;background:var(--surface-2);color:var(--green);display:grid;place-items:center;margin-bottom:8px;}
.add-tile h3{margin:0;}

/* sheet */
.sheet-bg{position:fixed;inset:0;z-index:60;background:rgba(25,35,25,.42);display:flex;justify-content:center;align-items:flex-end;animation:fade .2s ease;}
.sheet{width:100%;max-width:460px;height:94vh;background:var(--canvas);border-radius:26px 26px 0 0;position:relative;animation:slideup .3s cubic-bezier(.2,.8,.2,1);box-shadow:0 -20px 60px -20px rgba(0,0,0,.4);}
.sheet-close{position:absolute;top:14px;right:14px;z-index:5;width:36px;height:36px;border-radius:12px;border:none;background:var(--surface-2);color:var(--ink-soft);display:grid;place-items:center;cursor:pointer;}
.sheet-scroll{height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch;}
@keyframes slideup{from{transform:translateY(100%);}to{transform:translateY(0);}}
@keyframes fade{from{opacity:0;}to{opacity:1;}}

/* modal */
.modal-bg{position:fixed;inset:0;z-index:70;background:rgba(25,35,25,.42);display:grid;place-items:center;padding:22px;animation:fade .2s ease;}
.modal{width:100%;max-width:380px;background:var(--canvas);border-radius:22px;padding:22px;box-shadow:0 30px 60px -20px rgba(0,0,0,.5);animation:pop .25s ease;}
@keyframes pop{from{transform:scale(.94);opacity:0;}to{transform:scale(1);opacity:1;}}
.modal-head{display:flex;align-items:center;gap:9px;font-family:'Fraunces',serif;font-size:20px;color:var(--green);}
.modal-head b{color:var(--ink);}
.modal-p{font-size:14px;color:var(--ink-soft);line-height:1.5;margin:8px 0 16px;}
.modal-note{font-size:12px;color:var(--ink-soft);line-height:1.5;margin:14px 0 16px;background:var(--surface-2);padding:11px 13px;border-radius:12px;}
.setrow{display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:13px 15px;margin-bottom:10px;}
.setrow b{display:block;font-size:14.5px;}
.setrow span{font-size:12px;color:var(--ink-soft);}
.setrow input[type=time]{border:1px solid var(--line);border-radius:10px;padding:7px 10px;font-family:'DM Mono',monospace;font-size:14px;background:var(--surface-2);color:var(--ink);}
.toggle{width:50px;height:30px;border-radius:15px;background:var(--line);border:none;position:relative;cursor:pointer;flex:0 0 auto;transition:background .2s;}
.toggle.on{background:var(--green);}
.toggle span{position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .2s;box-shadow:0 2px 4px rgba(0,0,0,.2);}
.toggle.on span{transform:translateX(20px);}
.toggle:disabled{opacity:.5;}

/* detail */
.detail{padding:22px 20px 0;}
.detail.add{padding-top:26px;}
.detail-hero{border-radius:22px;display:grid;place-items:center;padding:20px 0 8px;position:relative;margin-bottom:14px;}
.detail-title{font-family:'Fraunces',serif;font-size:28px;font-weight:600;margin:0;letter-spacing:-.02em;}
.detail-title.small{font-size:24px;}
.vd-title{display:flex;align-items:center;gap:10px;}
.detail-sub{color:var(--ink-soft);font-size:14px;margin:4px 0 18px;}
.timeline{display:flex;justify-content:space-between;position:relative;margin:0 6px 22px;padding-top:4px;}
.timeline:before{content:"";position:absolute;top:9px;left:14%;right:14%;height:2px;background:var(--line);}
.tl-node{display:flex;flex-direction:column;align-items:center;gap:5px;position:relative;z-index:1;flex:1;}
.tl-dot{width:14px;height:14px;border-radius:50%;background:var(--line);border:3px solid var(--canvas);}
.tl-node.past .tl-dot{background:var(--ink-soft);}
.tl-label{font-size:12px;font-weight:600;color:var(--ink-soft);}
.tl-node.on .tl-label{color:var(--ink);}
.tl-date{font-family:'DM Mono',monospace;font-size:10.5px;color:var(--ink-soft);}
.care,.method,.tips{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:15px 16px;margin-bottom:14px;}
.care-head{display:flex;align-items:center;gap:7px;font-family:'DM Mono',monospace;font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--ink-soft);margin-bottom:11px;}
.care-now{font-size:15px;line-height:1.5;margin:0 0 14px;font-weight:500;}
.care-stats{display:flex;gap:8px;}
.stat{flex:1;background:var(--surface-2);border-radius:12px;padding:10px;display:flex;gap:8px;align-items:center;color:var(--green);}
.stat div{display:flex;flex-direction:column;line-height:1.2;}
.stat span{font-size:10.5px;color:var(--ink-soft);}
.stat b{font-size:13px;color:var(--ink);font-family:'DM Mono',monospace;font-weight:500;}
.actions{display:flex;flex-direction:column;}
.splash{position:absolute;top:16px;left:50%;transform:translateX(-50%);color:#3E8FB0;animation:drop 1s ease forwards;z-index:4;}
@keyframes drop{0%{opacity:0;transform:translate(-50%,-6px) scale(.6);}30%{opacity:1;}100%{opacity:0;transform:translate(-50%,26px) scale(1.1);}}
.lastwater{font-family:'DM Mono',monospace;font-size:11.5px;color:var(--ink-soft);text-align:center;margin:10px 0 6px;}
.harvested-note{display:flex;align-items:center;gap:8px;background:var(--surface-2);border-radius:14px;padding:13px 15px;color:var(--green-deep);font-weight:600;font-size:14px;margin-bottom:14px;}
.method-step{display:flex;gap:12px;padding:11px 0;border-top:1px solid var(--line);}
.method-step:first-of-type{border-top:none;}
.method-step.cur{margin:0 -8px;padding:12px 8px;background:var(--surface-2);border-radius:12px;border-top:none;}
.ms-icon{flex:0 0 30px;height:30px;border-radius:9px;background:var(--surface-2);color:var(--green);display:grid;place-items:center;}
.ms-top{display:flex;align-items:baseline;gap:8px;}
.ms-top b{font-size:15px;font-family:'Fraunces',serif;font-weight:600;}
.ms-top span{font-family:'DM Mono',monospace;font-size:11px;color:var(--ink-soft);}
.method-step p{font-size:13.5px;line-height:1.5;color:var(--ink-soft);margin:3px 0 0;}
.tip{display:flex;gap:8px;font-size:14px;line-height:1.5;color:var(--ink-soft);margin:0 0 9px;}
.tip:last-child{margin-bottom:0;}
.tip svg{color:var(--green);flex:0 0 auto;margin-top:3px;}
.facts{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:16px;}
.fact{background:var(--surface);border:1px solid var(--line);border-radius:13px;padding:11px 13px;}
.fact span{display:block;font-size:11px;color:var(--ink-soft);font-family:'DM Mono',monospace;text-transform:uppercase;letter-spacing:.08em;margin-bottom:3px;}
.fact b{font-size:14px;font-weight:600;}
.confirm{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:15px;margin-top:12px;}
.confirm p{font-size:14px;margin:0 0 12px;}
.confirm-row{display:flex;gap:10px;}
.confirm-row .btn{flex:1;margin:0;}

/* phases */
.phases{margin-bottom:18px;}
.phase{display:flex;gap:14px;}
.phase-rail{display:flex;flex-direction:column;align-items:center;flex:0 0 30px;}
.phase-num{width:30px;height:30px;border-radius:50%;color:#fff;display:grid;place-items:center;font-family:'DM Mono',monospace;font-weight:500;font-size:14px;}
.phase-line{width:2px;flex:1;background:var(--line);margin:4px 0;}
.phase-body{padding-bottom:22px;flex:1;}
.phase-top{display:flex;align-items:center;gap:9px;margin-bottom:6px;flex-wrap:wrap;}
.phase-icon{width:28px;height:28px;border-radius:9px;display:grid;place-items:center;}
.phase-top h3{font-family:'Fraunces',serif;font-size:19px;font-weight:600;margin:0;}
.phase-tag{font-family:'DM Mono',monospace;font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;color:var(--ink-soft);margin-left:auto;}
.phase-body p{font-size:14px;line-height:1.55;color:var(--ink-soft);margin:0;}
.safety{display:flex;gap:9px;align-items:flex-start;background:#fbf3e6;border:1px solid #ecdcbf;color:#7a5b1e;border-radius:14px;padding:12px 14px;font-size:13px;line-height:1.5;margin-bottom:20px;}
.safety svg{flex:0 0 auto;margin-top:2px;}
.trouble-head{margin:8px 2px 14px;}
.trouble{display:flex;gap:12px;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:14px;margin-bottom:11px;}
.tr-icon{flex:0 0 34px;height:34px;border-radius:11px;background:var(--surface-2);color:var(--gold);display:grid;place-items:center;}
.trouble b{font-size:14.5px;display:block;margin-bottom:3px;}
.trouble p{font-size:13.5px;line-height:1.5;color:var(--ink-soft);margin:0;}

/* add grow / add variety forms */
.picklist{display:flex;flex-direction:column;gap:8px;}
.pick,.picked{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:12px 14px;cursor:pointer;font-family:inherit;color:inherit;transition:.14s;}
.pick:active{transform:scale(.98);}
.picked{margin-bottom:18px;border-color:var(--green);}
.dot{width:14px;height:14px;border-radius:50%;flex:0 0 auto;}
.pick-txt{flex:1;min-width:0;}
.pick-txt b{display:block;font-size:15px;}
.pick-txt span{font-size:12px;color:var(--ink-soft);}
.field{display:block;margin-bottom:16px;}
.field>span{display:block;font-size:13px;font-weight:600;margin-bottom:7px;}
.field>span i{font-weight:400;color:var(--ink-soft);font-style:normal;}
.field input,.field select,.field textarea{width:100%;padding:12px 14px;border-radius:13px;border:1px solid var(--line);background:var(--surface);font-family:inherit;font-size:15px;color:var(--ink);outline:none;}
.field textarea{resize:vertical;line-height:1.5;}
.field input:focus,.field select:focus,.field textarea:focus{border-color:var(--green);}
.fieldnote{font-size:12px;color:var(--ink-soft);margin:-8px 0 16px;}
.row2{display:grid;grid-template-columns:1fr 1fr;gap:12px;}
.colorrow{display:flex;align-items:center;gap:10px;}
.colorrow input[type=color]{width:46px;height:44px;padding:0;border:1px solid var(--line);border-radius:12px;background:none;cursor:pointer;}
.colorrow span{font-family:'DM Mono',monospace;font-size:13px;}
.flags{display:flex;flex-wrap:wrap;gap:8px;}
.flagchip{font-family:inherit;font-size:12.5px;font-weight:600;padding:8px 12px;border-radius:11px;border:1px solid var(--line);background:var(--surface);color:var(--ink-soft);cursor:pointer;transition:.14s;}
.flagchip.on{background:var(--green);color:#fff;border-color:var(--green);}
.checkline{display:flex;align-items:center;gap:10px;font-size:14px;margin-bottom:16px;cursor:pointer;}
.checkline input{width:18px;height:18px;accent-color:var(--green);}
.stepper{display:flex;align-items:center;gap:16px;background:var(--surface);border:1px solid var(--line);border-radius:13px;padding:8px 14px;width:max-content;}
.stepper button{width:32px;height:32px;border-radius:9px;border:1px solid var(--line);background:var(--surface-2);color:var(--ink);display:grid;place-items:center;cursor:pointer;}
.stepper b{font-family:'DM Mono',monospace;font-size:17px;min-width:20px;text-align:center;}
.preview-line{display:flex;align-items:center;gap:12px;background:var(--surface-2);border-radius:14px;padding:10px 14px;margin-bottom:16px;}
.preview-line b{display:block;font-size:14px;}
.preview-line span{font-size:12px;color:var(--ink-soft);}
.pad{height:34px;}

.seedling{display:grid;place-items:center;}
.plantsway{transform-origin:50px 78px;animation:sway 5.5s ease-in-out infinite;}
.stemsway{animation:sway2 4.5s ease-in-out infinite;}
.jarsway{animation:jar 6s ease-in-out infinite;}
@keyframes sway{0%,100%{transform:rotate(-1.1deg);}50%{transform:rotate(1.1deg);}}
@keyframes sway2{0%,100%{transform:rotate(.8deg);}50%{transform:rotate(-.8deg);}}
@keyframes jar{0%,100%{transform:rotate(-.6deg);}50%{transform:rotate(.6deg);}}
@media(prefers-reduced-motion:reduce){*{animation:none !important;transition:none !important;}}
`;

/* ================================================================== */
/*  MOUNT                                                              */
/* ================================================================== */
createRoot(document.getElementById("root")).render(<App />);
