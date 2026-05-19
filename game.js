const ui = {
  sparks: document.getElementById("sparks"),
  fans: document.getElementById("fans"),
  energy: document.getElementById("energy"),
  rank: document.getElementById("rank"),
  trend: document.getElementById("trend"),
  palette: document.getElementById("palette"),
  challengeList: document.getElementById("challengeList"),
  buildTool: document.getElementById("buildTool"),
  eraseTool: document.getElementById("eraseTool"),
  cameraTool: document.getElementById("cameraTool"),
  shareButton: document.getElementById("shareButton"),
  shareCode: document.getElementById("shareCode"),
  copyButton: document.getElementById("copyButton"),
  loadButton: document.getElementById("loadButton")
};

const SIZE = 18;
const TILE_W = 62;
const TILE_H = 32;
const BLOCK_H = 18;
const BUILD_COST = 3;

const tileDefs = {
  grass: { label: "Meadow", top: 0x62c86c, left: 0x3b8d51, right: 0x49a45a, edge: 0x244d36, walk: true, buildable: true, score: 1 },
  clay: { label: "Clay", top: 0xff9d6c, left: 0xa95545, right: 0xc76c52, edge: 0x5d342f, walk: true, buildable: true, score: 2 },
  prism: { label: "Prism", top: 0x9fe7ff, left: 0x558fb3, right: 0x76b8d8, edge: 0x284b64, walk: true, buildable: true, score: 4 },
  bloom: { label: "Bloom", top: 0xffd166, left: 0xad7f2d, right: 0xd89f3c, edge: 0x61451d, walk: true, buildable: true, score: 3 },
  spring: { label: "Spring", top: 0xc4f86f, left: 0x73983e, right: 0x8fc44c, edge: 0x405526, walk: true, buildable: true, score: 5 },
  water: { label: "Water", top: 0x4aa6da, left: 0x226b94, right: 0x3388b5, edge: 0x163d55, walk: false, buildable: true, score: 1 },
  portal: { label: "Gate", top: 0xb78cff, left: 0x6a4ca2, right: 0x8a63c8, edge: 0x3a2c63, walk: true, buildable: false, score: 0 },
  void: { label: "Open", top: 0x24303c, left: 0x151b22, right: 0x1a222b, edge: 0x0f141a, walk: false, buildable: true, score: 0 }
};

const palette = ["grass", "clay", "prism", "bloom", "spring", "water"];
const trends = [
  "Prism paths are hot",
  "Bloom courtyards are rising",
  "Spring chains are pulling crowds",
  "Clay towers are trending",
  "Meadow mazes are fresh"
];

const state = {
  tiles: [],
  player: { x: 5, y: 5, tx: 5, ty: 5, facing: "down", view: null },
  visitors: [],
  selected: "grass",
  tool: "build",
  hover: null,
  sparks: 0,
  totalSparks: 0,
  fans: 12,
  energy: 34,
  built: 0,
  removed: 0,
  reachedPortal: false,
  camera: { x: 0, y: 0 },
  pointerDown: false,
  lastMove: 0,
  lastFanTick: 0,
  lastSave: 0,
  trendIndex: 0,
  message: "",
  messageUntil: 0
};

const challenges = [
  { label: "Spark sweep", goal: () => state.totalSparks, value: () => state.sparks },
  { label: "Fresh build", goal: () => 18, value: () => state.built },
  { label: "Crowd pull", goal: () => 80, value: () => state.fans },
  { label: "Gate run", goal: () => 1, value: () => (state.reachedPortal ? 1 : 0) }
];

let activeScene = null;
let lastUiSignature = "";

function colorCss(value) {
  return `#${value.toString(16).padStart(6, "0")}`;
}

function makeTile(type = "void", spark = false, placed = false) {
  return { type, spark, placed, pulse: Math.random() * Math.PI * 2 };
}

function index(x, y) {
  return y * SIZE + x;
}

function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < SIZE && y < SIZE;
}

function tileAt(x, y) {
  if (!inBounds(x, y)) return null;
  return state.tiles[index(x, y)];
}

function setTile(x, y, tile) {
  if (inBounds(x, y)) state.tiles[index(x, y)] = tile;
}

function diamond(x, y, cx, cy, radius) {
  return Math.abs(x - cx) + Math.abs(y - cy) <= radius;
}

function setupWorld() {
  state.tiles = [];
  state.sparks = 0;
  state.totalSparks = 0;
  state.fans = 12;
  state.energy = 34;
  state.built = 0;
  state.removed = 0;
  state.reachedPortal = false;
  state.player = { x: 5, y: 5, tx: 5, ty: 5, facing: "down", view: null };

  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const land = diamond(x, y, 5, 5, 5) || diamond(x, y, 12, 6, 4) || diamond(x, y, 10, 13, 5);
      const shore = diamond(x, y, 5, 5, 6) || diamond(x, y, 12, 6, 5) || diamond(x, y, 10, 13, 6);
      const base = land ? "grass" : shore ? "water" : "void";
      state.tiles.push(makeTile(base));
    }
  }

  [
    [7, 7, "clay"], [8, 8, "void"], [9, 9, "void"], [10, 10, "void"],
    [11, 11, "clay"], [12, 12, "clay"], [6, 4, "bloom"], [4, 7, "prism"],
    [13, 5, "spring"], [12, 8, "prism"], [9, 13, "bloom"], [11, 14, "spring"],
    [3, 5, "clay"], [14, 7, "clay"]
  ].forEach(([x, y, type]) => {
    const tile = tileAt(x, y);
    if (tile) tile.type = type;
  });

  [
    [4, 3], [7, 5], [12, 4], [14, 6], [4, 8], [8, 12],
    [12, 13], [7, 15], [15, 13], [10, 5], [6, 10], [13, 10]
  ].forEach(([x, y]) => {
    const tile = tileAt(x, y);
    if (tile && tileDefs[tile.type].walk) {
      tile.spark = true;
      state.totalSparks += 1;
    }
  });

  setTile(5, 5, makeTile("bloom"));
  setTile(15, 14, makeTile("portal"));
  spawnVisitors();
}

function spawnVisitors() {
  state.visitors = [
    { x: 4, y: 5, tx: 4, ty: 5, color: 0xff6b6b, mood: 0, wait: 0, view: null },
    { x: 6, y: 6, tx: 6, ty: 6, color: 0x76c7ff, mood: 0, wait: 0, view: null },
    { x: 11, y: 13, tx: 11, ty: 13, color: 0xffd166, mood: 0, wait: 0, view: null },
    { x: 12, y: 6, tx: 12, ty: 6, color: 0xb78cff, mood: 0, wait: 0, view: null }
  ];
}

function setupPalette() {
  ui.palette.innerHTML = "";
  palette.forEach((type, slot) => {
    const def = tileDefs[type];
    const button = document.createElement("button");
    button.type = "button";
    button.className = `swatch${type === state.selected ? " active" : ""}`;
    button.style.background = `linear-gradient(135deg, ${colorCss(def.top)}, ${colorCss(def.right)})`;
    button.title = `${slot + 1}: ${def.label}`;
    button.setAttribute("aria-label", def.label);
    button.addEventListener("click", () => {
      state.selected = type;
      updatePalette();
    });
    ui.palette.appendChild(button);
  });
}

function updatePalette() {
  [...ui.palette.children].forEach((button, i) => {
    button.classList.toggle("active", palette[i] === state.selected);
  });
}

function project(x, y, z = 0) {
  return {
    x: state.camera.x + (x - y) * (TILE_W / 2),
    y: state.camera.y + (x + y) * (TILE_H / 2) - z * BLOCK_H
  };
}

function screenToTile(px, py) {
  const localX = px - state.camera.x;
  const localY = py - state.camera.y;
  const rawX = (localY / (TILE_H / 2) + localX / (TILE_W / 2)) / 2;
  const rawY = (localY / (TILE_H / 2) - localX / (TILE_W / 2)) / 2;
  const x = Math.floor(rawX + 0.5);
  const y = Math.floor(rawY + 0.5);
  return inBounds(x, y) ? { x, y } : null;
}

function canBuild(x, y) {
  const tile = tileAt(x, y);
  if (!tile || tile.type === "portal") return false;
  if (x === state.player.tx && y === state.player.ty) return false;
  if (state.energy < BUILD_COST) return false;
  return tileDefs[tile.type].buildable || tile.type === "water";
}

function canErase(x, y) {
  const tile = tileAt(x, y);
  if (!tile || tile.type === "void" || tile.type === "portal") return false;
  if (x === state.player.tx && y === state.player.ty) return false;
  return tile.placed || tile.type !== "grass";
}

function buildAt(x, y) {
  if (!canBuild(x, y)) {
    ping("Needs energy or a valid tile");
    return;
  }

  const previous = tileAt(x, y);
  if (previous.type === state.selected && previous.placed) return;

  const keepSpark = previous.spark && tileDefs[state.selected].walk;
  if (previous.spark && !keepSpark) {
    state.totalSparks = Math.max(state.sparks, state.totalSparks - 1);
  }

  setTile(x, y, makeTile(state.selected, keepSpark, true));
  state.energy -= BUILD_COST;
  state.built += 1;
  state.fans += 1 + tileDefs[state.selected].score;
  comboCheck(x, y);
  activeScene?.burstAtTile(x, y, tileDefs[state.selected].top);
  saveWorldSoon();
}

function eraseAt(x, y) {
  if (!canErase(x, y)) {
    ping("Locked tile");
    return;
  }

  const tile = tileAt(x, y);
  if (tile.spark) state.totalSparks = Math.max(state.sparks, state.totalSparks - 1);
  setTile(x, y, makeTile("void"));
  state.energy += 2;
  state.removed += 1;
  activeScene?.burstAtTile(x, y, 0xff6b6b);
  saveWorldSoon();
}

function comboCheck(x, y) {
  const tile = tileAt(x, y);
  const type = tile.type;
  const neighbors = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]
    .map(([nx, ny]) => tileAt(nx, ny))
    .filter(Boolean);
  const same = neighbors.filter((neighbor) => neighbor.type === type).length;
  const springNearPrism = type === "spring" && neighbors.some((neighbor) => neighbor.type === "prism");
  const bloomNearGrass = type === "bloom" && neighbors.some((neighbor) => neighbor.type === "grass");

  if (same >= 2) {
    state.fans += 8;
    ping(`${tileDefs[type].label} combo`);
  } else if (springNearPrism) {
    state.fans += 12;
    ping("Launch lane");
  } else if (bloomNearGrass) {
    state.fans += 9;
    ping("Garden pop");
  }
}

function movePlayer(dx, dy) {
  const now = performance.now();
  if (now - state.lastMove < 115) return;
  state.lastMove = now;

  const fromTile = tileAt(state.player.tx, state.player.ty);
  const leap = fromTile && fromTile.type === "spring" ? 2 : 1;
  const nx = state.player.tx + dx * leap;
  const ny = state.player.ty + dy * leap;
  const tile = tileAt(nx, ny);

  if (!tile || !tileDefs[tile.type].walk) {
    state.energy = Math.max(0, state.energy - 1);
    activeScene?.shakeBlocked();
    ping("Path blocked");
    return;
  }

  state.player.tx = nx;
  state.player.ty = ny;
  state.player.facing = dx > 0 ? "right" : dx < 0 ? "left" : dy > 0 ? "down" : "up";
  state.energy = Math.min(99, state.energy + (tile.type === "bloom" ? 2 : 1));

  if (tile.spark) {
    tile.spark = false;
    state.sparks += 1;
    state.energy = Math.min(99, state.energy + 9);
    state.fans += 7;
    activeScene?.burstAtTile(nx, ny, 0xffd166, 12);
    ping("Spark claimed");
  }

  if (tile.type === "portal") {
    state.reachedPortal = true;
    state.fans += 20;
    state.energy = Math.min(99, state.energy + 12);
    activeScene?.burstAtTile(nx, ny, 0xb78cff, 16);
    ping(state.sparks >= state.totalSparks ? "Showcase complete" : "Gate reached");
  }

  saveWorldSoon();
}

function updateVisitors(now) {
  state.visitors.forEach((visitor) => {
    visitor.wait -= 1;
    if (visitor.wait <= 0 && Math.abs(visitor.x - visitor.tx) < 0.05 && Math.abs(visitor.y - visitor.ty) < 0.05) {
      const options = [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]]
        .map(([dx, dy]) => ({ x: visitor.tx + dx, y: visitor.ty + dy }))
        .filter(({ x, y }) => {
          const tile = tileAt(x, y);
          return tile && tileDefs[tile.type].walk;
        });
      const next = options[Math.floor(Math.random() * options.length)];
      visitor.tx = next.x;
      visitor.ty = next.y;
      visitor.wait = 18 + Math.random() * 42;
    }

    const nearPlayer = Math.abs(visitor.tx - state.player.tx) + Math.abs(visitor.ty - state.player.ty) <= 2;
    if (nearPlayer && now - visitor.mood > 2400) {
      visitor.mood = now;
      state.fans += 2;
    }
  });

  if (now - state.lastFanTick > 5000) {
    state.lastFanTick = now;
    const placed = state.tiles.filter((tile) => tile.placed).length;
    state.fans += Math.floor(Math.sqrt(placed));
  }
}

function updateUi() {
  const signature = [
    state.sparks,
    state.totalSparks,
    state.fans,
    state.energy,
    getRank(),
    state.trendIndex,
    state.built,
    state.reachedPortal
  ].join("|");
  if (signature === lastUiSignature) return;
  lastUiSignature = signature;

  ui.sparks.textContent = `${state.sparks}/${state.totalSparks}`;
  ui.fans.textContent = state.fans;
  ui.energy.textContent = state.energy;
  ui.rank.textContent = getRank();
  ui.trend.textContent = trends[state.trendIndex];
  ui.challengeList.innerHTML = "";

  challenges.forEach((challenge) => {
    const goal = challenge.goal();
    const value = Math.min(goal, challenge.value());
    const done = value >= goal;
    const item = document.createElement("div");
    item.className = `challenge${done ? " done" : ""}`;
    const label = document.createElement("span");
    label.textContent = challenge.label;
    const progress = document.createElement("strong");
    progress.textContent = `${value}/${goal}`;
    item.append(label, progress);
    ui.challengeList.appendChild(item);
  });
}

function getRank() {
  if (state.reachedPortal && state.fans >= 160 && state.sparks >= state.totalSparks) return "Headliner";
  if (state.fans >= 110) return "Trendmaker";
  if (state.fans >= 60) return "Builder";
  return "Rookie";
}

function ping(message) {
  state.message = message;
  state.messageUntil = performance.now() + 1300;
}

function applyToolAt(pointer) {
  const tile = screenToTile(pointer.x, pointer.y);
  state.hover = tile;
  if (!tile) return;
  if (state.tool === "erase") eraseAt(tile.x, tile.y);
  else buildAt(tile.x, tile.y);
}

function exportWorld() {
  const payload = {
    v: 1,
    tiles: state.tiles.map((tile) => `${tile.type[0]}${tile.spark ? "1" : "0"}${tile.placed ? "1" : "0"}`).join(""),
    stats: {
      sparks: state.sparks,
      totalSparks: state.totalSparks,
      fans: state.fans,
      energy: state.energy,
      built: state.built,
      removed: state.removed,
      reachedPortal: state.reachedPortal
    },
    player: { x: state.player.tx, y: state.player.ty }
  };
  return btoa(JSON.stringify(payload));
}

function importWorld(code, notify = true) {
  try {
    const payload = JSON.parse(atob(code.trim()));
    if (!payload || payload.v !== 1 || typeof payload.tiles !== "string") throw new Error("bad code");
    const byLetter = { g: "grass", c: "clay", p: "prism", b: "bloom", s: "spring", w: "water", v: "void" };
    if (payload.tiles.length !== SIZE * SIZE * 3) throw new Error("bad size");

    const imported = [];
    for (let i = 0; i < payload.tiles.length; i += 3) {
      const type = byLetter[payload.tiles[i]];
      if (!type) throw new Error("bad tile");
      imported.push(makeTile(type, payload.tiles[i + 1] === "1", payload.tiles[i + 2] === "1"));
    }

    state.tiles = imported;
    setTile(15, 14, makeTile("portal"));
    state.sparks = Math.max(0, payload.stats?.sparks || 0);
    state.totalSparks = Math.max(state.sparks, payload.stats?.totalSparks || state.tiles.filter((tile) => tile.spark).length + state.sparks);
    state.fans = Math.max(0, payload.stats?.fans || 12);
    state.energy = Math.max(0, payload.stats?.energy || 34);
    state.built = Math.max(0, payload.stats?.built || 0);
    state.removed = Math.max(0, payload.stats?.removed || 0);
    state.reachedPortal = Boolean(payload.stats?.reachedPortal);

    const px = Number(payload.player?.x || 5);
    const py = Number(payload.player?.y || 5);
    state.player.tx = inBounds(px, py) ? px : 5;
    state.player.ty = inBounds(px, py) ? py : 5;
    state.player.x = state.player.tx;
    state.player.y = state.player.ty;
    spawnVisitors();
    activeScene?.rebuildActors();
    saveWorld();
    if (notify) ping("World remixed");
  } catch (error) {
    if (notify) ping("Bad share code");
  }
}

function saveWorldSoon() {
  state.lastSave = performance.now();
}

function saveWorld() {
  try {
    localStorage.setItem("sparkyard-save", exportWorld());
    localStorage.setItem("sparkyard-best", String(Math.max(Number(localStorage.getItem("sparkyard-best") || 0), state.fans)));
  } catch (error) {
    state.lastSave = 0;
    return false;
  }
  state.lastSave = 0;
  return true;
}

function loadWorld() {
  try {
    const saved = localStorage.getItem("sparkyard-save");
    if (!saved) return false;
    importWorld(saved, false);
    return true;
  } catch (error) {
    return false;
  }
}

function setTool(tool) {
  state.tool = tool;
  ui.buildTool.classList.toggle("active", tool === "build");
  ui.eraseTool.classList.toggle("active", tool === "erase");
}

function bindDomEvents() {
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (key >= "1" && key <= String(palette.length)) {
      state.selected = palette[Number(key) - 1];
      updatePalette();
    }
    if (key === "e") setTool("erase");
    if (key === "b") setTool("build");
  });

  document.getElementById("game").addEventListener("contextmenu", (event) => event.preventDefault());
  ui.buildTool.addEventListener("click", () => setTool("build"));
  ui.eraseTool.addEventListener("click", () => setTool("erase"));
  ui.cameraTool.addEventListener("click", () => activeScene?.centerCamera());
  ui.shareButton.addEventListener("click", () => {
    ui.shareCode.closest(".share-box").classList.toggle("open");
    ui.shareCode.value = exportWorld();
    ui.shareCode.select();
  });
  ui.copyButton.addEventListener("click", async () => {
    ui.shareCode.value = exportWorld();
    try {
      await navigator.clipboard.writeText(ui.shareCode.value);
      ping("Code copied");
    } catch (error) {
      ui.shareCode.select();
      ping("Code selected");
    }
  });
  ui.loadButton.addEventListener("click", () => importWorld(ui.shareCode.value));

  document.querySelectorAll(".mobile-pad button").forEach((button) => {
    button.addEventListener("click", () => {
      const dir = button.dataset.dir;
      if (dir === "up") movePlayer(0, -1);
      if (dir === "down") movePlayer(0, 1);
      if (dir === "left") movePlayer(-1, 0);
      if (dir === "right") movePlayer(1, 0);
    });
  });
}

function drawDiamond(g, p, fill, stroke, alpha = 1) {
  g.fillStyle(fill, alpha);
  g.beginPath();
  g.moveTo(p.x, p.y - TILE_H / 2);
  g.lineTo(p.x + TILE_W / 2, p.y);
  g.lineTo(p.x, p.y + TILE_H / 2);
  g.lineTo(p.x - TILE_W / 2, p.y);
  g.closePath();
  g.fillPath();
  if (stroke !== undefined) {
    g.lineStyle(1, stroke, Math.min(1, alpha + 0.15));
    g.strokePath();
  }
}

class SparkyardScene extends Phaser.Scene {
  constructor() {
    super("SparkyardScene");
  }

  create() {
    activeScene = this;
    this.createTextures();
    this.sky = this.add.graphics().setDepth(0);
    this.terrain = this.add.graphics().setDepth(10);
    this.hoverLayer = this.add.graphics().setDepth(60);
    this.toastBg = this.add.graphics().setDepth(5000);
    this.toastText = this.add.text(0, 0, "", {
      color: "#f5f7fb",
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: "17px",
      fontStyle: "700"
    }).setOrigin(0.5).setDepth(5001).setVisible(false);

    setupWorld();
    setupPalette();
    bindDomEvents();
    this.centerCamera();
    loadWorld();
    this.rebuildActors();
    updatePalette();
    ping("Welcome to Sparkyard");

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys({
      w: Phaser.Input.Keyboard.KeyCodes.W,
      a: Phaser.Input.Keyboard.KeyCodes.A,
      s: Phaser.Input.Keyboard.KeyCodes.S,
      d: Phaser.Input.Keyboard.KeyCodes.D
    });

    this.scale.on("resize", () => {
      this.centerCamera();
      this.refreshActorPositions();
    });

    this.input.on("pointermove", (pointer) => {
      state.hover = screenToTile(pointer.x, pointer.y);
      if (state.pointerDown) applyToolAt(pointer);
    });
    this.input.on("pointerdown", (pointer) => {
      state.pointerDown = true;
      if (pointer.rightButtonDown()) setTool("erase");
      applyToolAt(pointer);
    });
    this.input.on("pointerup", () => {
      state.pointerDown = false;
    });
    this.input.on("pointerout", () => {
      state.hover = null;
      state.pointerDown = false;
    });
  }

  createTextures() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xffffff, 1);
    g.beginPath();
    g.moveTo(12, 0);
    g.lineTo(20, 12);
    g.lineTo(12, 24);
    g.lineTo(4, 12);
    g.closePath();
    g.fillPath();
    g.generateTexture("spark-piece", 24, 24);
    g.clear();
    g.fillStyle(0xffffff, 1);
    g.fillCircle(10, 10, 10);
    g.generateTexture("soft-dot", 20, 20);
    g.destroy();
  }

  centerCamera() {
    state.camera.x = this.scale.width / 2;
    state.camera.y = Math.max(145, this.scale.height * 0.19);
  }

  rebuildActors() {
    [state.player, ...state.visitors].forEach((actor) => {
      if (actor.view) actor.view.destroy();
      actor.view = null;
    });
    state.player.view = this.createActorView(state.player, true);
    state.visitors.forEach((visitor) => {
      visitor.view = this.createActorView(visitor, false);
    });
    this.refreshActorPositions();
  }

  createActorView(actor, isPlayer) {
    const body = isPlayer ? 0xf7f0dd : actor.color;
    const accent = isPlayer ? 0x36d7bf : 0xf5f7fb;
    const container = this.add.container(0, 0).setDepth(2000);
    const shadow = this.add.ellipse(0, 31, 36, 14, 0x000000, 0.22);
    const shape = this.add.graphics();

    shape.fillStyle(body, 1);
    shape.fillRoundedRect(-10, -16, 20, 27, 5);
    shape.fillStyle(accent, 1);
    shape.fillRoundedRect(-12, -4, 24, 15, 4);
    shape.fillStyle(0x1b2028, 1);
    shape.fillRect(-5, -9, 3, 3);
    shape.fillRect(3, -9, 3, 3);
    shape.fillStyle(body, 1);
    shape.fillRect(-12, 10, 8, 13);
    shape.fillRect(4, 10, 8, 13);

    container.add([shadow, shape]);
    return container;
  }

  refreshActorPositions() {
    [state.player, ...state.visitors].forEach((actor) => {
      if (!actor.view) return;
      const p = project(actor.x, actor.y, 1);
      actor.view.setPosition(p.x, p.y - 26);
      actor.view.setDepth(2000 + (actor.x + actor.y) * 20);
    });
  }

  update(time) {
    state.trendIndex = Math.floor(time / 14000) % trends.length;
    this.handleKeyboard();
    updateVisitors(time);
    this.updateActorViews(time);
    updateUi();
    this.renderWorld(time);
    this.renderToast(time);

    if (state.lastSave && time - state.lastSave > 600) saveWorld();
  }

  handleKeyboard() {
    if (this.cursors.up.isDown || this.keys.w.isDown) movePlayer(0, -1);
    else if (this.cursors.down.isDown || this.keys.s.isDown) movePlayer(0, 1);
    else if (this.cursors.left.isDown || this.keys.a.isDown) movePlayer(-1, 0);
    else if (this.cursors.right.isDown || this.keys.d.isDown) movePlayer(1, 0);
  }

  updateActorViews(time) {
    [state.player, ...state.visitors].forEach((actor) => {
      actor.x += (actor.tx - actor.x) * 0.18;
      actor.y += (actor.ty - actor.y) * 0.18;
      if (!actor.view) return;
      const p = project(actor.x, actor.y, 1);
      const bob = Math.sin(time / 170 + actor.x) * 2.5;
      actor.view.setPosition(p.x, p.y - 26 + bob);
      actor.view.setDepth(2000 + (actor.x + actor.y) * 20);
    });
  }

  renderWorld(time) {
    this.drawSky(time);
    this.terrain.clear();
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        this.drawBlock(x, y, tileAt(x, y), time);
      }
    }
    this.drawHover(time);
  }

  drawSky(time) {
    const w = this.scale.width;
    const h = this.scale.height;
    this.sky.clear();
    this.sky.fillStyle(0xffffff, 0.08);
    for (let i = 0; i < 54; i += 1) {
      const x = (i * 137 + time * 0.012) % (w + 120) - 60;
      const y = 90 + (i * 47) % Math.max(180, h - 80);
      const alpha = i % 3 === 0 ? 0.13 : 0.08;
      this.sky.fillStyle(i % 3 === 0 ? 0xffd166 : 0xffffff, alpha);
      this.sky.fillRect(x, y, 2 + (i % 4), 2 + (i % 3));
    }
  }

  drawBlock(x, y, tile, time) {
    const g = this.terrain;
    const def = tileDefs[tile.type];
    const solid = tile.type !== "void" && tile.type !== "water";
    const p = project(x, y, solid ? 1 : 0);
    const base = project(x, y, 0);

    if (tile.type === "void") {
      drawDiamond(g, base, 0xffffff, 0xffffff, 0.035);
      return;
    }

    if (solid) {
      g.fillStyle(def.left, 1);
      g.beginPath();
      g.moveTo(p.x - TILE_W / 2, p.y);
      g.lineTo(p.x, p.y + TILE_H / 2);
      g.lineTo(base.x, base.y + TILE_H / 2);
      g.lineTo(base.x - TILE_W / 2, base.y);
      g.closePath();
      g.fillPath();

      g.fillStyle(def.right, 1);
      g.beginPath();
      g.moveTo(p.x + TILE_W / 2, p.y);
      g.lineTo(p.x, p.y + TILE_H / 2);
      g.lineTo(base.x, base.y + TILE_H / 2);
      g.lineTo(base.x + TILE_W / 2, base.y);
      g.closePath();
      g.fillPath();
    }

    const bob = tile.type === "water" ? Math.sin(time / 450 + tile.pulse) * 1.8 : 0;
    drawDiamond(g, { x: p.x, y: p.y + bob }, def.top, def.edge);

    if (tile.type === "prism") {
      g.lineStyle(1, 0xffffff, 0.34);
      for (let i = -18; i <= 18; i += 9) {
        g.lineBetween(p.x - 19 + i, p.y - 5, p.x + 3 + i, p.y + 8);
      }
    }

    if (tile.type === "spring") {
      g.lineStyle(2, 0x253a20, 1);
      g.strokeEllipse(p.x, p.y + 1, 28, 10);
      g.strokeEllipse(p.x, p.y - 5, 20, 8);
    }

    if (tile.type === "bloom") {
      g.fillStyle(0xffffff, 0.45);
      for (let i = 0; i < 4; i += 1) {
        const angle = i * Math.PI / 2 + tile.pulse;
        g.fillCircle(p.x + Math.cos(angle) * 13, p.y + Math.sin(angle) * 6, 2.2);
      }
    }

    if (tile.type === "portal") this.drawPortal(p, time);
    if (tile.spark) this.drawSpark(p.x, p.y - 22, time + tile.pulse * 500);
  }

  drawPortal(p, time) {
    const spin = Math.sin(time / 330);
    const g = this.terrain;
    g.lineStyle(7, 0xb78cff, 0.62);
    g.strokeEllipse(p.x, p.y - 26, 44, 60);
    g.lineStyle(4, 0xf9f4ff, 1);
    g.strokeEllipse(p.x, p.y - 26, 34 + spin * 4, 50);
  }

  drawSpark(x, y, time) {
    const g = this.terrain;
    const pulse = 1 + Math.sin(time / 220) * 0.16;
    const rX = 7 * pulse;
    const rY = 12 * pulse;
    g.fillStyle(0xffffff, 1);
    g.lineStyle(2, 0xffd166, 1);
    g.beginPath();
    g.moveTo(x, y - rY);
    g.lineTo(x + rX, y);
    g.lineTo(x, y + rY);
    g.lineTo(x - rX, y);
    g.closePath();
    g.fillPath();
    g.strokePath();
  }

  drawHover(time) {
    this.hoverLayer.clear();
    if (!state.hover) return;
    const tile = tileAt(state.hover.x, state.hover.y);
    if (!tile) return;
    const top = tile.type === "void" || tile.type === "water" ? 0 : 1;
    const p = project(state.hover.x, state.hover.y, top);
    const ok = state.tool === "erase" ? canErase(state.hover.x, state.hover.y) : canBuild(state.hover.x, state.hover.y);
    const alpha = 0.78 + Math.sin(time / 170) * 0.12;
    drawDiamond(
      this.hoverLayer,
      p,
      ok ? 0x36d7bf : 0xff6b6b,
      ok ? 0xffffff : 0xff6b6b,
      0.22 * alpha
    );
  }

  renderToast(time) {
    this.toastBg.clear();
    if (!state.message || time > state.messageUntil) {
      this.toastText.setVisible(false);
      return;
    }

    const alpha = Math.min(1, (state.messageUntil - time) / 360);
    this.toastText.setText(state.message).setVisible(true).setAlpha(alpha);
    const width = Math.min(this.scale.width - 40, this.toastText.width + 38);
    const x = this.scale.width / 2;
    const y = 94;

    this.toastBg.fillStyle(0x11141a, 0.82 * alpha);
    this.toastBg.fillRoundedRect(x - width / 2, y - 24, width, 48, 8);
    this.toastBg.lineStyle(1, 0xffffff, 0.18 * alpha);
    this.toastBg.strokeRoundedRect(x - width / 2, y - 24, width, 48, 8);
    this.toastText.setPosition(x, y);
  }

  burstAtTile(x, y, color = 0xffffff, count = 7) {
    const p = project(x, y, 1);
    for (let i = 0; i < count; i += 1) {
      const particle = this.add.image(p.x, p.y - 20, "spark-piece")
        .setTint(color)
        .setScale(0.35 + Math.random() * 0.25)
        .setDepth(4500);
      this.tweens.add({
        targets: particle,
        x: p.x + Phaser.Math.Between(-42, 42),
        y: p.y - 22 + Phaser.Math.Between(-58, 12),
        alpha: 0,
        scale: 0,
        angle: Phaser.Math.Between(-160, 160),
        duration: 520 + Math.random() * 180,
        ease: "Cubic.Out",
        onComplete: () => particle.destroy()
      });
    }
  }

  shakeBlocked() {
    this.cameras.main.shake(110, 0.004);
  }
}

const config = {
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: "rgba(0,0,0,0)",
  transparent: true,
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.NO_CENTER,
    width: "100%",
    height: "100%"
  },
  render: {
    antialias: true,
    pixelArt: false
  },
  scene: SparkyardScene
};

if (!window.Phaser) {
  throw new Error("Phaser failed to load. Check lib/phaser.min.js.");
}

new Phaser.Game(config);
