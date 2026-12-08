import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const GridGame = require("../doxtr_html_layout_grid/static/doxtr-grid-game.js");

test("LightCycleEngine moves bikes, records trails, and blocks 180-degree reversals", () => {
  const engine = new GridGame.LightCycleEngine(
    20,
    [
      { color: "#FF8300", direction: "up", x: 10, y: 10 },
      { color: "#00D8FF", direction: "down", x: 5, y: 5 },
    ],
    1
  );

  assert.equal(engine.phase, "ready");
  engine.start();
  assert.equal(engine.phase, "playing");

  // Reversing from up -> down is ignored; left is accepted
  engine.setBikeDirection(0, "down");
  assert.equal(engine.bikes[0].nextDirection, "up");
  engine.setBikeDirection(0, "left");
  assert.equal(engine.bikes[0].nextDirection, "left");

  engine.tick();
  assert.equal(engine.bikes[0].x, 9);
  assert.equal(engine.bikes[0].y, 10);
  assert.equal(engine.bikes[0].trail.length, 2);
});

test("LightCycleEngine derezzes bikes hitting walls, trails, or head-on cells", () => {
  const wallEngine = new GridGame.LightCycleEngine(
    10,
    [
      { color: "#FF8300", direction: "up", x: 5, y: 0 },
      { color: "#00D8FF", direction: "down", x: 2, y: 2 },
    ],
    0
  );
  wallEngine.start();
  wallEngine.tick();
  assert.equal(wallEngine.bikes[0].alive, false);
  assert.equal(wallEngine.phase, "gameover");

  // Head-on collision in the center cell (5, 5)
  const headOn = new GridGame.LightCycleEngine(
    15,
    [
      { color: "#FF8300", direction: "right", x: 4, y: 5 },
      { color: "#00D8FF", direction: "left", x: 6, y: 5 },
    ],
    0
  );
  headOn.start();
  headOn.bikes[1].direction = "left";
  headOn.bikes[1].nextDirection = "left";
  // Force head-on regardless of AI dodge by placing trail barrier next to AI except left
  headOn.occupied.add("6,4");
  headOn.occupied.add("6,6");
  headOn.occupied.add("7,5");
  headOn.tick();
  assert.equal(headOn.bikes[0].alive, false);
  assert.equal(headOn.bikes[1].alive, false);
  assert.equal(headOn.phase, "gameover");
  assert.equal(headOn.winner, -1);
});

test("createTronSequenceDetector triggers case-insensitively on 'tron' and respects timeouts", () => {
  let nowMs = 1000;
  const detector = GridGame.createTronSequenceDetector({ now: () => nowMs });

  assert.equal(detector.feedKey("T").started, true);
  assert.equal(detector.feedKey("r").continuedAfterStart, true);
  assert.equal(detector.feedKey("O").matched, false);
  const final = detector.feedKey("n");
  assert.equal(final.matched, true);
  assert.equal(detector.getBuffer(), "");

  // Timed-out prefix resets cleanly
  assert.equal(detector.feedKey("t").started, true);
  nowMs += 2000;
  assert.equal(detector.feedKey("r").matched, false);
  assert.equal(detector.getBuffer(), "");

  // Recovery when typing t-t-r-o-n
  assert.equal(detector.feedKey("t").started, true);
  assert.equal(detector.feedKey("t").getBuffer?.() ?? detector.getBuffer(), "t");
  assert.equal(detector.feedKey("r").continuedAfterStart, true);
  assert.equal(detector.feedKey("o").matched, false);
  assert.equal(detector.feedKey("n").matched, true);
});

test("attachTronEasterEgg launches modal on 'tron' while restoring single-key 't' theme flip", () => {
  const listeners = { capture: [], bubble: [] };
  const attrs = { "content": "dark" };
  const storage = new Map([["doxtr-color-scheme", "dark"]]);
  const eventsDispatched = [];

  const root = {
    dataset: { colorScheme: "dark" },
    dispatchEvent(ev) {
      eventsDispatched.push(ev);
    },
  };
  const meta = {
    getAttribute: (k) => (k === "content" ? attrs[k] : null),
    setAttribute: (k, v) => {
      attrs[k] = v;
    },
  };
  const toggleBtn = {
    attrs: { "data-doxtr-theme-shortcut": "t", "aria-pressed": "true" },
    getAttribute(k) {
      return this.attrs[k] ?? null;
    },
    setAttribute(k, v) {
      this.attrs[k] = v;
    },
  };

  function makeBtn() {
    return {
      classList: { toggle() {} },
      attrs: {},
      setAttribute(k, v) {
        this.attrs[k] = v;
      },
      getAttribute(k) {
        return this.attrs[k] ?? null;
      },
      addEventListener() {},
      focus() {},
    };
  }

  const modal = {
    open: false,
    hidden: true,
    showModal() {
      this.open = true;
      this.hidden = false;
    },
    close() {
      this.open = false;
      this.hidden = true;
    },
    setAttribute(k) {
      if (k === "open") this.open = true;
    },
    removeAttribute(k) {
      if (k === "open") this.open = false;
    },
    addEventListener() {},
    querySelector(sel) {
      if (sel === "[data-doxtr-tron-canvas]") {
        return { width: 600, height: 600, getContext: () => null };
      }
      if (sel === "[data-doxtr-tron-start]" || sel === "[data-doxtr-tron-restart]") {
        return makeBtn();
      }
      return null;
    },
    querySelectorAll() {
      return [];
    },
  };

  const doc = {
    documentElement: root,
    activeElement: null,
    getElementById(id) {
      if (id === "doxtr-color-scheme-meta") return meta;
      return null;
    },
    querySelector(sel) {
      if (sel === "[data-doxtr-tron-modal]") return modal;
      if (sel === "[data-doxtr-theme-toggle]") return toggleBtn;
      return null;
    },
    querySelectorAll() {
      return [];
    },
  };

  const win = {
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, v),
      removeItem: (k) => storage.delete(k),
    },
    CustomEvent: class CustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    },
    addEventListener(type, fn, capture) {
      if (type === "keydown") {
        (capture ? listeners.capture : listeners.bubble).push(fn);
      }
    },
  };

  // Simulate DoxtrCore bubble handler toggling dark -> light on bare 't' outside inputs
  win.addEventListener("keydown", (e) => {
    if (e.target && e.target.tagName !== "INPUT" && e.key.toLowerCase() === "t") {
      root.dataset.colorScheme = root.dataset.colorScheme === "dark" ? "light" : "dark";
      storage.set("doxtr-color-scheme", root.dataset.colorScheme);
      attrs.content = root.dataset.colorScheme;
      toggleBtn.setAttribute("aria-pressed", root.dataset.colorScheme === "dark" ? "true" : "false");
    }
  });

  const controller = GridGame.attachTronEasterEgg(doc, win);
  assert.ok(controller);

  const fireKey = (key, targetTag = "BODY") => {
    let defaultPrevented = false;
    let stopped = false;
    const ev = {
      key,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      target: { tagName: targetTag, isContentEditable: false },
      preventDefault() {
        defaultPrevented = true;
      },
      stopPropagation() {
        stopped = true;
      },
    };
    for (const fn of listeners.capture) fn(ev);
    if (!stopped) {
      for (const fn of listeners.bubble) fn(ev);
    }
    return { defaultPrevented, stopped };
  };

  // Typing inside INPUT must not toggle modal or start sequence
  fireKey("t", "INPUT");
  fireKey("r", "INPUT");
  fireKey("o", "INPUT");
  fireKey("n", "INPUT");
  assert.equal(modal.open, false);

  // Typing 't' alone toggles dark -> light, then immediate 'tron' reverts its own 't' back to 'light'
  fireKey("t");
  assert.equal(root.dataset.colorScheme, "light");
  fireKey("t");
  assert.equal(root.dataset.colorScheme, "dark");
  fireKey("r");
  assert.equal(root.dataset.colorScheme, "light");
  fireKey("o");
  fireKey("n");
  assert.equal(modal.open, true);
  fireKey("Escape");
  assert.equal(modal.open, false);

  // Reset scheme to 'dark' and type clean 'tron'
  fireKey("t");
  assert.equal(root.dataset.colorScheme, "dark");

  // Wait beyond timeout or reset detector cleanly via Escape/non-matching key then type 'tron'
  fireKey("x");
  fireKey("t");
  assert.equal(root.dataset.colorScheme, "light");
  fireKey("r");
  assert.equal(root.dataset.colorScheme, "dark");
  assert.equal(storage.get("doxtr-color-scheme"), "dark");
  fireKey("o");
  fireKey("n");
  assert.equal(modal.open, true);

  // Enter starts countdown
  fireKey("Enter");
  assert.equal(controller.getEngine().phase, "countdown");

  // Esc closes modal cleanly
  fireKey("Escape");
  assert.equal(modal.open, false);
  assert.equal(controller.getEngine().phase, "ready");
});
