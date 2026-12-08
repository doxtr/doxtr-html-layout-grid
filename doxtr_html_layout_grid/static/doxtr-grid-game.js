/* Light Cycle mini-game & 'tron' Easter egg controller inspired by educlopez/thegridcn-ui */
((root, factory) => {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.DoxtrGridGame = api;
  }
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", () => {
      api.attachTronEasterEgg(document, typeof window !== "undefined" ? window : globalThis);
    });
  }
})(typeof window !== "undefined" ? window : globalThis, () => {
  "use strict";

  const GRID_SIZE = 80;
  const COUNTDOWN_SECONDS = 3;
  const COLOR_SCHEME_STORAGE_KEY = "doxtr-color-scheme";

  const OPPOSITE = {
    down: "up",
    left: "right",
    right: "left",
    up: "down",
  };

  const DELTA = {
    down: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 },
    right: { dx: 1, dy: 0 },
    up: { dx: 0, dy: -1 },
  };

  const ALL_DIRECTIONS = ["up", "down", "left", "right"];
  const PERSONALITY_ORDER = ["hunter", "waller", "survivor", "cutoff"];

  const DIFFICULTIES = [
    { id: "easy", label: "EASY", description: "1 RIVAL / SLOW", rivals: 1, tickRate: 8, aiLevel: 0 },
    { id: "medium", label: "MEDIUM", description: "2 RIVALS / NORMAL", rivals: 2, tickRate: 10, aiLevel: 1 },
    { id: "hard", label: "HARD", description: "3 RIVALS / FAST", rivals: 3, tickRate: 13, aiLevel: 2 },
    { id: "insane", label: "INSANE", description: "4 RIVALS / EXTREME", rivals: 4, tickRate: 16, aiLevel: 3 },
  ];

  const IDENTITIES = [
    { id: "clu", name: "CLU", color: "#FF8300" },
    { id: "tron", name: "TRON", color: "#00D8FF" },
    { id: "ares", name: "ARES", color: "#FF4D5A" },
    { id: "athena", name: "ATHENA", color: "#FFB81C" },
    { id: "poseidon", name: "POSEIDON", color: "#0081F1" },
    { id: "aphrodite", name: "APHRODITE", color: "#FF4D9E" },
  ];

  const AI_SPAWNS = [
    { direction: "right", x: 15, y: 15 },
    { direction: "down", x: 65, y: 15 },
    { direction: "left", x: 65, y: 65 },
    { direction: "up", x: 15, y: 65 },
  ];

  const BIKE_SPRITE = [
    [0, 0, 0, 0, 0, 0, 2, 0, 0],
    [0, 0, 0, 1, 1, 2, 2, 2, 0],
    [0, 3, 1, 1, 1, 1, 1, 1, 2],
    [3, 1, 1, 2, 1, 1, 1, 1, 1],
    [0, 3, 1, 1, 1, 1, 1, 1, 2],
    [0, 0, 0, 1, 1, 2, 2, 2, 0],
    [0, 0, 0, 0, 0, 0, 2, 0, 0],
  ];

  const DIR_ANGLE = {
    down: Math.PI / 2,
    left: Math.PI,
    right: 0,
    up: -Math.PI / 2,
  };

  function cellKey(x, y) {
    return `${x},${y}`;
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || "#FF8300").replace("#", "");
    const r = Number.parseInt(clean.slice(0, 2), 16) || 0;
    const g = Number.parseInt(clean.slice(2, 4), 16) || 0;
    const b = Number.parseInt(clean.slice(4, 6), 16) || 0;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function buildAIProfile(personality, aiLevel) {
    const s = Math.min(aiLevel / 3, 1);
    switch (personality) {
      case "hunter":
        return {
          personality,
          continuityBonus: 1.05 + 0.05 * s,
          floodLimit: 60 + Math.round(90 * s),
          frontalBlockBonus: 1.05 + 0.15 * s,
          parallelWallBonus: 1.1 + 0.2 * s,
          randomSkipChance: aiLevel < 1 ? 0.3 : 0,
          rivalAvoidRange: 6 + Math.round(4 * s),
          rivalAvoidStrength: 0.85,
          stickThreshold: 0.5 + 0.15 * s,
          targetRange: 15 + Math.round(25 * s),
          targetStrength: 1.2 + 0.3 * s,
          territoryCutBonus: 1.3 + 0.4 * s,
          trailLookahead: 2 + Math.round(s),
          wallHugBonus: 1.0,
        };
      case "waller":
        return {
          personality,
          continuityBonus: 1.2 + 0.1 * s,
          floodLimit: 50 + Math.round(100 * s),
          frontalBlockBonus: 1.2 + 0.25 * s,
          parallelWallBonus: 1.3 + 0.3 * s,
          randomSkipChance: aiLevel < 1 ? 0.35 : 0,
          rivalAvoidRange: 8 + Math.round(4 * s),
          rivalAvoidStrength: 0.8,
          stickThreshold: 0.6 + 0.15 * s,
          targetRange: 15 + Math.round(20 * s),
          targetStrength: 1.1 + 0.2 * s,
          territoryCutBonus: 1.3 + 0.35 * s,
          trailLookahead: 2 + Math.round(s),
          wallHugBonus: 1.15 + 0.15 * s,
        };
      case "survivor":
        return {
          personality,
          continuityBonus: 1.1 + 0.1 * s,
          floodLimit: 80 + Math.round(70 * s),
          frontalBlockBonus: 1.1 + 0.15 * s,
          parallelWallBonus: 1.1 + 0.15 * s,
          randomSkipChance: aiLevel < 1 ? 0.25 : 0,
          rivalAvoidRange: 10 + Math.round(6 * s),
          rivalAvoidStrength: 0.75 - 0.05 * s,
          stickThreshold: 0.55 + 0.2 * s,
          targetRange: 12 + Math.round(18 * s),
          targetStrength: 1.1 + 0.15 * s,
          territoryCutBonus: 1.25 + 0.35 * s,
          trailLookahead: 3 + Math.round(s),
          wallHugBonus: 1.05 + 0.1 * s,
        };
      case "cutoff":
        return {
          personality,
          continuityBonus: 1.08 + 0.07 * s,
          floodLimit: 70 + Math.round(80 * s),
          frontalBlockBonus: 1.3 + 0.3 * s,
          parallelWallBonus: 1.15 + 0.2 * s,
          randomSkipChance: aiLevel < 1 ? 0.3 : 0,
          rivalAvoidRange: 5 + Math.round(5 * s),
          rivalAvoidStrength: 0.9,
          stickThreshold: 0.45 + 0.2 * s,
          targetRange: 20 + Math.round(20 * s),
          targetStrength: 1.25 + 0.35 * s,
          territoryCutBonus: 1.35 + 0.4 * s,
          trailLookahead: 2 + Math.round(s * 2),
          wallHugBonus: 1.05 + 0.08 * s,
        };
      default:
        throw new Error(`Unknown AI personality: ${personality}`);
    }
  }

  class LightCycleEngine {
    constructor(gridSize, configs, aiLevel = 1) {
      this.gridSize = gridSize;
      this.initialConfigs = configs.map((c) => ({ ...c }));
      this.bikes = [];
      this.phase = "ready";
      this.winner = null;
      this.occupied = new Set();
      this.aiProfiles = [];
      this.playerReachable = new Set();
      for (let i = 1; i < configs.length; i++) {
        const personality = PERSONALITY_ORDER[(i - 1) % PERSONALITY_ORDER.length];
        this.aiProfiles.push(buildAIProfile(personality, aiLevel));
      }
      this.initBikes();
    }

    initBikes() {
      this.occupied.clear();
      this.bikes = this.initialConfigs.map((cfg) => {
        this.occupied.add(cellKey(cfg.x, cfg.y));
        return {
          alive: true,
          color: cfg.color,
          direction: cfg.direction,
          nextDirection: cfg.direction,
          trail: [{ x: cfg.x, y: cfg.y }],
          x: cfg.x,
          y: cfg.y,
        };
      });
    }

    reset() {
      this.phase = "ready";
      this.winner = null;
      this.initBikes();
    }

    start() {
      this.phase = "playing";
    }

    setBikeDirection(bikeIndex, dir) {
      const bike = this.bikes[bikeIndex];
      if (!bike || !bike.alive) return;
      if (OPPOSITE[bike.direction] === dir) return;
      bike.nextDirection = dir;
    }

    updateBikeColor(bikeIndex, color) {
      const bike = this.bikes[bikeIndex];
      if (bike) bike.color = color;
    }

    tick() {
      if (this.phase !== "playing") return;

      for (const bike of this.bikes) {
        if (bike.alive) bike.direction = bike.nextDirection;
      }

      this.computePlayerTerritory();

      for (let i = 1; i < this.bikes.length; i++) {
        if (this.bikes[i].alive) this.runAI(i);
      }

      const nextPositions = this.bikes.map((bike) => {
        if (!bike.alive) return { x: bike.x, y: bike.y };
        const d = DELTA[bike.direction];
        return { x: bike.x + d.dx, y: bike.y + d.dy };
      });

      const wasAlive = this.bikes.map((b) => b.alive);
      for (let i = 0; i < this.bikes.length; i++) {
        const bike = this.bikes[i];
        if (!wasAlive[i]) continue;
        const next = nextPositions[i];

        if (next.x < 0 || next.x >= this.gridSize || next.y < 0 || next.y >= this.gridSize) {
          bike.alive = false;
          continue;
        }
        if (this.occupied.has(cellKey(next.x, next.y))) {
          bike.alive = false;
          continue;
        }
        for (let j = 0; j < this.bikes.length; j++) {
          if (i === j || !wasAlive[j]) continue;
          if (next.x === nextPositions[j].x && next.y === nextPositions[j].y) {
            bike.alive = false;
            break;
          }
        }
      }

      for (let i = 0; i < this.bikes.length; i++) {
        const bike = this.bikes[i];
        if (!bike.alive) continue;
        const next = nextPositions[i];
        bike.x = next.x;
        bike.y = next.y;
        bike.trail.push({ x: next.x, y: next.y });
        this.occupied.add(cellKey(next.x, next.y));
      }

      const playerDead = !this.bikes[0].alive;
      const aliveBikes = this.bikes.filter((b) => b.alive);
      if (playerDead || aliveBikes.length <= 1) {
        this.phase = "gameover";
        if (playerDead) {
          this.winner = aliveBikes.length === 0 ? -1 : -2;
        } else if (aliveBikes.length === 1) {
          this.winner = this.bikes.indexOf(aliveBikes[0]);
        } else {
          this.winner = -1;
        }
      }
    }

    computePlayerTerritory() {
      this.playerReachable = new Set();
      const player = this.bikes[0];
      if (!player || !player.alive) return;

      const limit = 200;
      const queue = [[player.x, player.y]];
      this.playerReachable.add(cellKey(player.x, player.y));

      while (queue.length > 0 && this.playerReachable.size < limit) {
        const [cx, cy] = queue.shift();
        for (const d of ALL_DIRECTIONS) {
          const delta = DELTA[d];
          const nx = cx + delta.dx;
          const ny = cy + delta.dy;
          if (nx < 0 || nx >= this.gridSize || ny < 0 || ny >= this.gridSize) continue;
          const key = cellKey(nx, ny);
          if (this.playerReachable.has(key) || this.occupied.has(key)) continue;
          this.playerReachable.add(key);
          if (this.playerReachable.size >= limit) break;
          queue.push([nx, ny]);
        }
      }
    }

    isAheadOfPlayer(bx, by, player) {
      switch (player.direction) {
        case "up": return by < player.y;
        case "down": return by > player.y;
        case "left": return bx < player.x;
        case "right": return bx > player.x;
        default: return false;
      }
    }

    isDirectionSafe(bike, dir) {
      const delta = DELTA[dir];
      const nx = bike.x + delta.dx;
      const ny = bike.y + delta.dy;
      if (nx < 0 || nx >= this.gridSize || ny < 0 || ny >= this.gridSize) return false;
      if (this.occupied.has(cellKey(nx, ny))) return false;

      for (const other of this.bikes) {
        if (other !== bike && other.alive && other.x === nx && other.y === ny) return false;
      }
      for (const other of this.bikes) {
        if (other !== bike && other.alive) {
          const od = DELTA[other.direction];
          if (other.x + od.dx === nx && other.y + od.dy === ny) return false;
        }
      }

      for (const d of ALL_DIRECTIONS) {
        if (d === OPPOSITE[dir]) continue;
        const dd = DELTA[d];
        const ex = nx + dd.dx;
        const ey = ny + dd.dy;
        if (ex < 0 || ex >= this.gridSize || ey < 0 || ey >= this.gridSize) continue;
        if (!this.occupied.has(cellKey(ex, ey))) return true;
      }
      return false;
    }

    countReachable(startX, startY, limit) {
      const visited = new Set();
      const startKey = cellKey(startX, startY);
      if (this.occupied.has(startKey)) return 0;
      const queue = [[startX, startY]];
      visited.add(startKey);

      while (queue.length > 0 && visited.size < limit) {
        const [cx, cy] = queue.shift();
        for (const d of ALL_DIRECTIONS) {
          const delta = DELTA[d];
          const nx = cx + delta.dx;
          const ny = cy + delta.dy;
          if (nx < 0 || nx >= this.gridSize || ny < 0 || ny >= this.gridSize) continue;
          const key = cellKey(nx, ny);
          if (visited.has(key) || this.occupied.has(key)) continue;
          visited.add(key);
          if (visited.size >= limit) break;
          queue.push([nx, ny]);
        }
      }
      return visited.size;
    }

    runAI(bikeIndex) {
      const bike = this.bikes[bikeIndex];
      const profile = this.aiProfiles[bikeIndex - 1];
      const currentDir = bike.direction;

      if (
        profile.randomSkipChance > 0 &&
        Math.random() < profile.randomSkipChance &&
        this.isDirectionSafe(bike, currentDir)
      ) {
        return;
      }

      const safeDirs = ALL_DIRECTIONS.filter(
        (d) => d !== OPPOSITE[currentDir] && this.isDirectionSafe(bike, d)
      );
      if (safeDirs.length === 0) return;

      const player = this.bikes[0];
      const playerDist = Math.abs(bike.x - player.x) + Math.abs(bike.y - player.y);
      const playerDelta = DELTA[player.direction];

      let bestDir = safeDirs[0];
      let bestScore = -1;

      for (const d of safeDirs) {
        const delta = DELTA[d];
        const nx = bike.x + delta.dx;
        const ny = bike.y + delta.dy;
        let score = this.countReachable(nx, ny, profile.floodLimit);

        if (d === currentDir) score *= profile.continuityBonus;

        if (
          profile.territoryCutBonus > 1.0 &&
          player.alive &&
          this.playerReachable.has(cellKey(nx, ny))
        ) {
          score *= profile.territoryCutBonus;
        }

        if (profile.targetRange > 0 && player.alive && playerDist <= profile.targetRange) {
          const lookAhead = profile.personality === "cutoff" ? 10 : 5;
          const targetX = player.x + playerDelta.dx * lookAhead;
          const targetY = player.y + playerDelta.dy * lookAhead;
          const distBefore = Math.abs(bike.x - targetX) + Math.abs(bike.y - targetY);
          const distAfter = Math.abs(nx - targetX) + Math.abs(ny - targetY);
          if (distAfter < distBefore) score *= profile.targetStrength;
          if (profile.personality === "hunter") {
            const directAfter = Math.abs(nx - player.x) + Math.abs(ny - player.y);
            if (directAfter < playerDist) score *= 1.0 + (profile.targetStrength - 1.0) * 0.5;
          }
        }

        if (profile.parallelWallBonus > 1.0 && player.alive && playerDist <= 15) {
          const isParallel = d === player.direction || d === OPPOSITE[player.direction];
          const perpDist =
            player.direction === "up" || player.direction === "down"
              ? Math.abs(bike.x - player.x)
              : Math.abs(bike.y - player.y);
          if (isParallel && perpDist <= 5 && perpDist >= 1) score *= profile.parallelWallBonus;
        }

        if (profile.frontalBlockBonus > 1.0 && player.alive && playerDist <= 20) {
          const isAhead = this.isAheadOfPlayer(bike.x, bike.y, player);
          const isPerp =
            ((player.direction === "up" || player.direction === "down") && (d === "left" || d === "right")) ||
            ((player.direction === "left" || player.direction === "right") && (d === "up" || d === "down"));
          if (isAhead && isPerp) score *= profile.frontalBlockBonus;
        }

        if (profile.wallHugBonus > 1.0) {
          const perpDirs = d === "up" || d === "down" ? ["left", "right"] : ["up", "down"];
          let adjacentWalls = 0;
          for (const pd of perpDirs) {
            const pdDelta = DELTA[pd];
            const ax = nx + pdDelta.dx;
            const ay = ny + pdDelta.dy;
            if (
              ax < 0 ||
              ax >= this.gridSize ||
              ay < 0 ||
              ay >= this.gridSize ||
              this.occupied.has(cellKey(ax, ay))
            ) {
              adjacentWalls++;
            }
          }
          if (adjacentWalls === 1) score *= profile.wallHugBonus;
          else if (adjacentWalls === 2) {
            score *= profile.personality === "waller" ? profile.wallHugBonus * 0.95 : 0.85;
          }
        }

        if (profile.rivalAvoidRange > 0) {
          for (let r = 1; r < this.bikes.length; r++) {
            if (r === bikeIndex || !this.bikes[r].alive) continue;
            const rival = this.bikes[r];
            const rivalDist = Math.abs(bike.x - rival.x) + Math.abs(bike.y - rival.y);
            if (rivalDist <= profile.rivalAvoidRange) {
              const distAfter = Math.abs(nx - rival.x) + Math.abs(ny - rival.y);
              if (distAfter < rivalDist) score *= profile.rivalAvoidStrength;
            }
          }
        }

        if (profile.trailLookahead > 1) {
          let lookX = nx;
          let lookY = ny;
          let clearAhead = 0;
          for (let step = 0; step < profile.trailLookahead; step++) {
            lookX += delta.dx;
            lookY += delta.dy;
            if (lookX < 0 || lookX >= this.gridSize || lookY < 0 || lookY >= this.gridSize) break;
            if (this.occupied.has(cellKey(lookX, lookY))) break;
            clearAhead++;
          }
          if (clearAhead < profile.trailLookahead) {
            score *= 0.5 + 0.5 * (clearAhead / profile.trailLookahead);
          }
        }

        if (score > bestScore) {
          bestScore = score;
          bestDir = d;
        }
      }

      if (safeDirs.includes(currentDir)) {
        const currentDelta = DELTA[currentDir];
        const cnx = bike.x + currentDelta.dx;
        const cny = bike.y + currentDelta.dy;
        let currentScore = this.countReachable(cnx, cny, profile.floodLimit) * profile.continuityBonus;
        if (
          profile.territoryCutBonus > 1.0 &&
          player.alive &&
          this.playerReachable.has(cellKey(cnx, cny))
        ) {
          currentScore *= profile.territoryCutBonus;
        }
        if (currentScore >= bestScore * profile.stickThreshold) return;
      }

      bike.nextDirection = bestDir;
      bike.direction = bestDir;
    }

    getState() {
      return {
        bikes: this.bikes,
        phase: this.phase,
        winner: this.winner,
      };
    }
  }

  function isEditableTarget(target) {
    if (!target) return false;
    if (target.isContentEditable) return true;
    const tag = String(target.tagName || "").toUpperCase();
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }

  function createTronSequenceDetector(options = {}) {
    const targetWord = String(options.word || "tron").toLowerCase();
    const timeoutMs = Number(options.timeoutMs || 1500);
    const nowFn = typeof options.now === "function" ? options.now : () => Date.now();
    let buffer = "";
    let lastTs = 0;

    function reset() {
      buffer = "";
      lastTs = 0;
    }

    function feedKey(key, ctx = {}) {
      if (ctx.ctrlKey || ctx.metaKey || ctx.altKey || ctx.disabled) {
        return { matched: false, started: false, continuedAfterStart: false, buffer };
      }
      const ch = String(key || "").toLowerCase();
      if (ch.length !== 1 || ch < "a" || ch > "z") {
        reset();
        return { matched: false, started: false, continuedAfterStart: false, buffer };
      }

      const now = nowFn();
      if (lastTs && now - lastTs > timeoutMs) {
        buffer = "";
      }
      lastTs = now;

      const prevBuffer = buffer;
      const candidate = prevBuffer + ch;
      if (targetWord.startsWith(candidate)) {
        buffer = candidate;
      } else if (targetWord.startsWith(ch)) {
        buffer = ch;
      } else {
        buffer = "";
        return { matched: false, started: false, continuedAfterStart: false, buffer };
      }

      const started = buffer === targetWord[0];
      const continuedAfterStart =
        prevBuffer === targetWord[0] && buffer === targetWord.slice(0, 2);

      if (buffer === targetWord) {
        reset();
        return { matched: true, started, continuedAfterStart, buffer: "" };
      }
      return { matched: false, started, continuedAfterStart, buffer };
    }

    return {
      feedKey,
      reset,
      getBuffer: () => buffer,
    };
  }

  function getAiColorsForPlayer(identityId, rivalCount) {
    const chosen = IDENTITIES.find((i) => i.id === identityId) || IDENTITIES[0];
    const others = IDENTITIES.filter((i) => i.id !== chosen.id);
    const aiColors = [];
    for (let i = 0; i < rivalCount; i++) {
      aiColors.push(others[i % others.length].color);
    }
    return { playerColor: chosen.color, aiColors };
  }

  function createEngineForSelection(identityId, difficulty) {
    const { playerColor, aiColors } = getAiColorsForPlayer(identityId, difficulty.rivals);
    const configs = [
      { color: playerColor, direction: "up", x: 40, y: 65 },
      ...aiColors.map((color, idx) => ({
        ...AI_SPAWNS[idx % AI_SPAWNS.length],
        color,
      })),
    ];
    return new LightCycleEngine(GRID_SIZE, configs, difficulty.aiLevel);
  }

  function drawBikeSprite(ctx, gx, gy, direction, color, cellW, cellH) {
    const spriteW = BIKE_SPRITE[0].length;
    const spriteH = BIKE_SPRITE.length;
    const scale = (cellW * 2.4) / spriteW;
    const cx = gx * cellW + cellW / 2;
    const cy = gy * cellH + cellH / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(DIR_ANGLE[direction] || 0);
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;

    const ox = -(spriteW * scale) / 2;
    const oy = -(spriteH * scale) / 2;
    for (let row = 0; row < spriteH; row++) {
      for (let col = 0; col < spriteW; col++) {
        const v = BIKE_SPRITE[row][col];
        if (v === 0) continue;
        if (v === 1) ctx.fillStyle = color;
        else if (v === 2) ctx.fillStyle = "#ffffff";
        else ctx.fillStyle = hexToRgba(color, 0.5);
        ctx.fillRect(ox + col * scale, oy + row * scale, scale + 0.5, scale + 0.5);
      }
    }
    ctx.restore();
  }

  function drawCountdownOverlay(ctx, w, h, color, num) {
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 20;
    ctx.fillStyle = color;
    ctx.font = `bold ${Math.floor(w / 10)}px Orbitron, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(num), w / 2, h / 2);
    ctx.restore();
  }

  function isDialogOpen(el) {
    return Boolean(
      el && (el.open === true || (typeof el.hasAttribute === "function" && el.hasAttribute("open")))
    );
  }

  function snapshotColorScheme(doc, win) {
    const root = doc.documentElement;
    const meta = doc.getElementById("doxtr-color-scheme-meta");
    const toggle = doc.querySelector("[data-doxtr-theme-toggle]");
    const themeIcon = doc.querySelector("[data-doxtr-theme-icon]");
    let prevStored = null;
    try {
      prevStored = win.localStorage ? win.localStorage.getItem(COLOR_SCHEME_STORAGE_KEY) : null;
    } catch (_) {}
    const logoStates = typeof doc.querySelectorAll === "function"
      ? Array.from(doc.querySelectorAll("[data-doxtr-light-src]")).map((el) => ({
          el,
          src: el.getAttribute("src"),
        }))
      : [];
    return {
      hadAttr: root && root.dataset ? Object.prototype.hasOwnProperty.call(root.dataset, "colorScheme") : false,
      prevDataset: root && root.dataset ? root.dataset.colorScheme : undefined,
      prevStored,
      prevMeta: meta ? meta.getAttribute("content") : null,
      togglePressed: toggle ? toggle.getAttribute("aria-pressed") : null,
      themeIconText: themeIcon ? themeIcon.textContent : null,
      logoStates,
      ts: Date.now(),
    };
  }

  function restoreColorSchemeSnapshot(doc, win, snap) {
    if (!snap) return;
    const root = doc.documentElement;
    const meta = doc.getElementById("doxtr-color-scheme-meta");
    const toggle = doc.querySelector("[data-doxtr-theme-toggle]");
    const themeIcon = doc.querySelector("[data-doxtr-theme-icon]");

    try {
      if (win.localStorage) {
        if (snap.prevStored === null) {
          win.localStorage.removeItem(COLOR_SCHEME_STORAGE_KEY);
        } else {
          win.localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, snap.prevStored);
        }
      }
    } catch (_) {}

    if (root && root.dataset) {
      if (snap.hadAttr && snap.prevDataset) {
        root.dataset.colorScheme = snap.prevDataset;
      } else {
        delete root.dataset.colorScheme;
      }
    }

    if (meta && snap.prevMeta !== null) {
      meta.setAttribute("content", snap.prevMeta);
    }
    if (toggle && snap.togglePressed !== null) {
      toggle.setAttribute("aria-pressed", snap.togglePressed);
    }
    if (themeIcon && snap.themeIconText !== null) {
      themeIcon.textContent = snap.themeIconText;
    }
    if (Array.isArray(snap.logoStates)) {
      for (const item of snap.logoStates) {
        if (item.el && item.src !== null) item.el.setAttribute("src", item.src);
      }
    }

    if (root && typeof win.CustomEvent === "function" && typeof root.dispatchEvent === "function") {
      root.dispatchEvent(
        new win.CustomEvent("doxtr:themechange", {
          bubbles: true,
          detail: { scheme: snap.prevDataset || snap.prevStored || "auto" },
        })
      );
    }
  }

  function isAnyBlockingModalOpen(doc, gameModal) {
    const searchModal = doc.getElementById("doxtr-search-modal");
    const lightbox = doc.getElementById("doxtr-lightbox");
    const drawer = doc.getElementById("doxtr-mobile-drawer");
    const xlink = typeof doc.querySelector === "function"
      ? doc.querySelector(".xlink-is-overlay, #xlink-search-overlay:not([hidden])")
      : null;
    return Boolean(
      isDialogOpen(searchModal) ||
      isDialogOpen(lightbox) ||
      isDialogOpen(drawer) ||
      xlink ||
      isDialogOpen(gameModal)
    );
  }

  function attachTronEasterEgg(doc, win) {
    const modal = doc.querySelector("[data-doxtr-tron-modal]");
    if (!modal || modal.__doxtrTronAttached) return null;
    modal.__doxtrTronAttached = true;

    const canvas = modal.querySelector("[data-doxtr-tron-canvas]");
    const winsEl = modal.querySelector("[data-doxtr-tron-wins]");
    const timerEl = modal.querySelector("[data-doxtr-tron-timer]");
    const readyOverlay = modal.querySelector('[data-doxtr-tron-overlay="ready"]');
    const gameoverOverlay = modal.querySelector('[data-doxtr-tron-overlay="gameover"]');
    const resultTitleEl = modal.querySelector("[data-doxtr-tron-result-title]");
    const resultSubEl = modal.querySelector("[data-doxtr-tron-result-sub]");
    const diffDescEl = modal.querySelector("[data-doxtr-tron-diff-desc]");
    const startBtn = modal.querySelector("[data-doxtr-tron-start]");
    const restartBtn = modal.querySelector("[data-doxtr-tron-restart]");
    const closeBtns = modal.querySelectorAll("[data-doxtr-tron-close]");
    const diffBtns = modal.querySelectorAll("[data-doxtr-tron-diff]");
    const idBtns = modal.querySelectorAll("[data-doxtr-tron-identity]");
    const dirBtns = modal.querySelectorAll("[data-doxtr-tron-dir]");

    let selectedDiff = DIFFICULTIES[1];
    let selectedIdentity = "clu";
    let engine = createEngineForSelection(selectedIdentity, selectedDiff);
    let particles = [];
    let wins = 0;
    let rafId = 0;
    let timerInterval = null;
    let startTimeMs = 0;
    let lastTickMs = 0;
    let countdownStartMs = 0;
    let countdownRemaining = COUNTDOWN_SECONDS;
    let lastOpenedFocus = null;
    let pendingThemeSnapshot = null;

    const detector = createTronSequenceDetector({ word: "tron", timeoutMs: 1500 });

    function formatTime(secs) {
      const m = Math.floor(secs / 60);
      const s = secs % 60;
      return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }

    function stopTimers() {
      if (rafId) {
        (win.cancelAnimationFrame || clearTimeout)(rafId);
        rafId = 0;
      }
      if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
      }
    }

    function syncOverlays(phase, winner) {
      if (readyOverlay) readyOverlay.hidden = phase !== "ready";
      if (gameoverOverlay) {
        gameoverOverlay.hidden = phase !== "gameover";
        if (phase === "gameover") {
          if (resultTitleEl) {
            resultTitleEl.textContent =
              winner === 0 ? "VICTORY" : winner === -1 ? "DRAW" : "DEREZZED";
          }
          if (resultSubEl) {
            resultSubEl.textContent =
              winner === 0
                ? `SURVIVED ${timerEl ? timerEl.textContent : "00:00"}`
                : winner === -1
                  ? "MUTUAL DEREZ"
                  : "PROGRAM TERMINATED";
          }
        }
      }
    }

    function spawnDerezParticles(gx, gy, color, cellW, cellH) {
      for (let i = 0; i < 20; i++) {
        const angle = (Math.PI * 2 * i) / 20;
        const speed = 1 + Math.random() * 3;
        particles.push({
          color,
          life: 30 + Math.floor(Math.random() * 15),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          x: gx * cellW + cellW / 2,
          y: gy * cellH + cellH / 2,
        });
      }
    }

    function renderFrame(now) {
      if (!isDialogOpen(modal) || !canvas) return;
      const ctx = typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
      if (!ctx) return;

      const width = 600;
      const height = 600;
      const dpr = Math.min(win.devicePixelRatio || 1, 2);
      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cellW = width / GRID_SIZE;
      const cellH = height / GRID_SIZE;

      if (engine.phase === "countdown") {
        const elapsed = now - countdownStartMs;
        countdownRemaining = COUNTDOWN_SECONDS - Math.floor(elapsed / 1000);
        if (countdownRemaining <= 0) {
          engine.start();
          lastTickMs = now;
          startTimeMs = now;
          if (timerEl) timerEl.textContent = "00:00";
          if (timerInterval) clearInterval(timerInterval);
          timerInterval = setInterval(() => {
            const elapsedSec = Math.floor((Date.now() - startTimeMs) / 1000);
            if (timerEl) timerEl.textContent = formatTime(Math.max(0, elapsedSec));
          }, 250);
          syncOverlays(engine.phase, engine.winner);
        }
      } else if (engine.phase === "playing") {
        const interval = 1000 / selectedDiff.tickRate;
        if (now - lastTickMs >= interval) {
          const prevAlive = engine.bikes.map((b) => b.alive);
          engine.tick();
          for (let i = 0; i < engine.bikes.length; i++) {
            if (prevAlive[i] && !engine.bikes[i].alive) {
              spawnDerezParticles(engine.bikes[i].x, engine.bikes[i].y, engine.bikes[i].color, cellW, cellH);
            }
          }
          if (engine.phase === "gameover") {
            if (timerInterval) {
              clearInterval(timerInterval);
              timerInterval = null;
            }
            if (engine.winner === 0) {
              wins++;
              if (winsEl) winsEl.textContent = String(wins);
            }
            syncOverlays("gameover", engine.winner);
          }
          lastTickMs = now;
        }
      }

      // Draw Arena Background & Coordinate Grid
      ctx.fillStyle = "#08080c";
      ctx.fillRect(0, 0, width, height);

      const primaryColor = (engine.bikes[0] && engine.bikes[0].color) || "#FF8300";
      ctx.strokeStyle = hexToRgba(primaryColor, 0.07);
      ctx.lineWidth = 0.5;
      for (let i = 0; i <= GRID_SIZE; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cellW, 0);
        ctx.lineTo(i * cellW, height);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * cellH);
        ctx.lineTo(width, i * cellH);
        ctx.stroke();
      }

      ctx.strokeStyle = hexToRgba(primaryColor, 0.14);
      ctx.lineWidth = 0.8;
      for (let i = 0; i <= GRID_SIZE; i += 10) {
        ctx.beginPath();
        ctx.moveTo(i * cellW, 0);
        ctx.lineTo(i * cellW, height);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * cellH);
        ctx.lineTo(width, i * cellH);
        ctx.stroke();
      }

      ctx.strokeStyle = hexToRgba(primaryColor, 0.38);
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, width, height);

      // Trails
      ctx.save();
      for (const bike of engine.bikes) {
        if (!bike.trail.length) continue;
        ctx.shadowColor = bike.color;
        ctx.shadowBlur = 8;
        ctx.fillStyle = bike.alive ? bike.color : hexToRgba(bike.color, 0.3);
        for (const cell of bike.trail) {
          ctx.fillRect(cell.x * cellW, cell.y * cellH, cellW, cellH);
        }
      }
      ctx.restore();

      // Bikes
      for (const bike of engine.bikes) {
        if (bike.alive) {
          drawBikeSprite(ctx, bike.x, bike.y, bike.direction, bike.color, cellW, cellH);
        }
      }

      // Derez Particles
      ctx.save();
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life--;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 6;
        ctx.fillStyle = hexToRgba(p.color, p.life / 45);
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      }
      ctx.restore();

      if (engine.phase === "countdown") {
        drawCountdownOverlay(ctx, width, height, primaryColor, Math.max(1, countdownRemaining));
      }

      if (isDialogOpen(modal) && typeof win.requestAnimationFrame === "function") {
        rafId = win.requestAnimationFrame(renderFrame);
      }
    }

    function startLoop() {
      stopTimers();
      if (typeof win.requestAnimationFrame === "function") {
        rafId = win.requestAnimationFrame(renderFrame);
      }
    }

    function beginCountdown(rebuild) {
      if (rebuild) {
        engine = createEngineForSelection(selectedIdentity, selectedDiff);
        particles = [];
      }
      engine.phase = "countdown";
      countdownRemaining = COUNTDOWN_SECONDS;
      countdownStartMs = typeof win.performance !== "undefined" ? win.performance.now() : Date.now();
      syncOverlays("countdown", null);
    }

    function openModal() {
      if (isDialogOpen(modal)) return;
      lastOpenedFocus = doc.activeElement;
      engine = createEngineForSelection(selectedIdentity, selectedDiff);
      particles = [];
      if (timerEl) timerEl.textContent = "00:00";
      syncOverlays("ready", null);
      if (typeof modal.showModal === "function") {
        try {
          modal.showModal();
        } catch (_) {
          modal.setAttribute("open", "");
        }
      } else {
        modal.setAttribute("open", "");
      }
      startLoop();
      if (startBtn && typeof startBtn.focus === "function") startBtn.focus();
    }

    function closeModal() {
      stopTimers();
      engine.reset();
      particles = [];
      syncOverlays("ready", null);
      if (typeof modal.close === "function" && isDialogOpen(modal)) {
        try {
          modal.close();
        } catch (_) {
          modal.removeAttribute("open");
        }
      } else {
        modal.removeAttribute("open");
      }
      if (lastOpenedFocus && typeof lastOpenedFocus.focus === "function") {
        lastOpenedFocus.focus();
      }
      lastOpenedFocus = null;
    }

    diffBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const diff = DIFFICULTIES.find((d) => d.id === btn.getAttribute("data-doxtr-tron-diff"));
        if (!diff) return;
        selectedDiff = diff;
        diffBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-selected", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        });
        if (diffDescEl) diffDescEl.textContent = diff.description;
        if (engine.phase === "ready" || engine.phase === "gameover") {
          engine = createEngineForSelection(selectedIdentity, selectedDiff);
          particles = [];
        }
      });
    });

    idBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-doxtr-tron-identity") || "clu";
        selectedIdentity = id;
        idBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-selected", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        });
        const chosen = IDENTITIES.find((i) => i.id === id);
        if (chosen) engine.updateBikeColor(0, chosen.color);
      });
    });

    dirBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const dir = btn.getAttribute("data-doxtr-tron-dir");
        if (dir && engine.phase === "playing") engine.setBikeDirection(0, dir);
      });
    });

    if (startBtn) startBtn.addEventListener("click", () => beginCountdown(false));
    if (restartBtn) restartBtn.addEventListener("click", () => beginCountdown(true));
    closeBtns.forEach((btn) => btn.addEventListener("click", closeModal));

    modal.addEventListener("cancel", (e) => {
      e.preventDefault();
      closeModal();
    });

    const STEER_KEYS = {
      ArrowUp: "up", w: "up", W: "up",
      ArrowDown: "down", s: "down", S: "down",
      ArrowLeft: "left", a: "left", A: "left",
      ArrowRight: "right", d: "right", D: "right",
    };

    // Capture phase listener handles active game controls and coordinates 'tron' vs single-key 't' toggle.
    win.addEventListener(
      "keydown",
      (e) => {
        if (isDialogOpen(modal)) {
          // Never hijack Cmd+/ or Ctrl+/ (reserved for XLink global bookmark search)
          if (e.metaKey || e.ctrlKey) return;
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            closeModal();
            return;
          }
          if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            if (engine.phase === "ready") beginCountdown(false);
            else if (engine.phase === "gameover") beginCountdown(true);
            return;
          }
          const dir = STEER_KEYS[e.key];
          if (dir) {
            e.preventDefault();
            e.stopPropagation();
            if (engine.phase === "playing") engine.setBikeDirection(0, dir);
            return;
          }
          // Prevent single-key shortcuts ('/', 't') from leaking outside the open game modal
          if (e.key === "/" || e.key.toLowerCase() === "t") {
            e.stopPropagation();
          }
          return;
        }

        if (isEditableTarget(e.target) || isAnyBlockingModalOpen(doc, modal)) {
          detector.reset();
          pendingThemeSnapshot = null;
          return;
        }

        const res = detector.feedKey(e.key, {
          ctrlKey: e.ctrlKey,
          metaKey: e.metaKey,
          altKey: e.altKey,
        });

        const toggleBtn = doc.querySelector("[data-doxtr-theme-toggle]");
        const shortcutKey = String(
          (toggleBtn && toggleBtn.getAttribute("data-doxtr-theme-shortcut")) || "t"
        ).toLowerCase();

        if (res.started && shortcutKey === "t") {
          pendingThemeSnapshot = snapshotColorScheme(doc, win);
        } else if (res.continuedAfterStart && pendingThemeSnapshot) {
          if (Date.now() - pendingThemeSnapshot.ts <= 1500) {
            restoreColorSchemeSnapshot(doc, win, pendingThemeSnapshot);
          }
          pendingThemeSnapshot = null;
        } else if (!res.buffer) {
          pendingThemeSnapshot = null;
        }

        if (res.matched) {
          e.preventDefault();
          openModal();
        }
      },
      true
    );

    return {
      openModal,
      closeModal,
      getEngine: () => engine,
      getWins: () => wins,
    };
  }

  return {
    GRID_SIZE,
    COUNTDOWN_SECONDS,
    DIFFICULTIES,
    IDENTITIES,
    AI_SPAWNS,
    BIKE_SPRITE,
    DIR_ANGLE,
    LightCycleEngine,
    createTronSequenceDetector,
    attachTronEasterEgg,
    hexToRgba,
  };
});
