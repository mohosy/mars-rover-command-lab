import { createTerrainGrid, TERRAIN, cloneGrid } from "./grid.js";
import { findPathAStar } from "./planner.js";
import { RoverController } from "./rover.js";

const refs = {
  rows: document.getElementById("rows"),
  cols: document.getElementById("cols"),
  seed: document.getElementById("seed"),
  regenBtn: document.getElementById("regen-btn"),
  setGoalBtn: document.getElementById("set-goal-btn"),
  planBtn: document.getElementById("plan-btn"),
  stepBtn: document.getElementById("step-btn"),
  runBtn: document.getElementById("run-btn"),
  stopBtn: document.getElementById("stop-btn"),
  clearQueueBtn: document.getElementById("clear-queue-btn"),
  recoverBtn: document.getElementById("recover-btn"),
  leftBtn: document.getElementById("left-btn"),
  forwardBtn: document.getElementById("forward-btn"),
  rightBtn: document.getElementById("right-btn"),
  status: document.getElementById("status"),
  map: document.getElementById("map"),
  summary: document.getElementById("summary"),
  telemetry: document.getElementById("telemetry"),
  queue: document.getElementById("queue"),
  log: document.getElementById("log")
};

const terrainColor = {
  [TERRAIN.FLAT]: "#8a6e4d",
  [TERRAIN.SAND]: "#caa16b",
  [TERRAIN.ROCK]: "#6b7280",
  [TERRAIN.HAZARD]: "#b91c1c"
};

let grid = [];
let rover = null;
let goal = null;
let pathOverlay = [];
let clickMode = "none";
let runTimer = null;

function setStatus(msg, error = false) {
  refs.status.textContent = msg;
  refs.status.style.color = error ? "#fca5a5" : "#9ef2c5";
}

function cellSize() {
  if (!grid.length) {
    return { w: 20, h: 20 };
  }
  return {
    w: refs.map.width / grid[0].length,
    h: refs.map.height / grid.length
  };
}

function drawMap() {
  const ctx = refs.map.getContext("2d");
  ctx.clearRect(0, 0, refs.map.width, refs.map.height);

  if (!grid.length) {
    return;
  }

  const { w, h } = cellSize();

  for (let r = 0; r < grid.length; r += 1) {
    for (let c = 0; c < grid[0].length; c += 1) {
      const cell = grid[r][c];
      ctx.fillStyle = terrainColor[cell.terrain] || "#444";
      ctx.fillRect(c * w, r * h, w, h);

      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.strokeRect(c * w, r * h, w, h);
    }
  }

  if (pathOverlay.length > 1) {
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    const p0 = pathOverlay[0];
    ctx.moveTo((p0.c + 0.5) * w, (p0.r + 0.5) * h);
    for (let i = 1; i < pathOverlay.length; i += 1) {
      const p = pathOverlay[i];
      ctx.lineTo((p.c + 0.5) * w, (p.r + 0.5) * h);
    }
    ctx.stroke();
  }

  if (goal) {
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc((goal.c + 0.5) * w, (goal.r + 0.5) * h, Math.min(w, h) * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  if (rover) {
    const { r, c, heading } = rover.state;
    const cx = (c + 0.5) * w;
    const cy = (r + 0.5) * h;

    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(w, h) * 0.28, 0, Math.PI * 2);
    ctx.fill();

    const dir = {
      N: [0, -1],
      E: [1, 0],
      S: [0, 1],
      W: [-1, 0]
    }[heading] || [1, 0];

    ctx.strokeStyle = "#052e16";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dir[0] * w * 0.28, cy + dir[1] * h * 0.28);
    ctx.stroke();
  }
}

function renderSummary() {
  refs.summary.innerHTML = "";
  if (!rover) {
    return;
  }

  const s = rover.state;
  const badges = [
    `Mode: ${s.mode}`,
    `Pos: (${s.r}, ${s.c})`,
    `Heading: ${s.heading}`,
    `Battery: ${s.battery.toFixed(1)}%`,
    `Temp: ${s.temperature.toFixed(1)}C`,
    `Signal: ${s.signal.toFixed(1)}%`,
    `Distance: ${s.distance}`,
    `Hazard Trips: ${s.hazardTrips}`,
    `Queue: ${rover.commandQueue.length}`
  ];

  for (const b of badges) {
    const node = document.createElement("div");
    node.className = "badge";
    node.textContent = b;
    refs.summary.appendChild(node);
  }
}

function renderQueue() {
  refs.queue.innerHTML = "";
  if (!rover) {
    return;
  }
  if (!rover.commandQueue.length) {
    const li = document.createElement("li");
    li.textContent = "Queue empty";
    refs.queue.appendChild(li);
    return;
  }

  rover.commandQueue.slice(0, 80).forEach((cmd, idx) => {
    const li = document.createElement("li");
    li.textContent = `${idx + 1}. ${cmd.type}${cmd.type === "MOVE_TO" ? ` -> (${cmd.r},${cmd.c})` : ""}`;
    refs.queue.appendChild(li);
  });
}

function renderLog() {
  refs.log.innerHTML = "";
  if (!rover) {
    return;
  }
  rover.log.slice(0, 120).forEach((entry) => {
    const li = document.createElement("li");
    li.textContent = `[sol ${entry.t}] ${entry.message}`;
    refs.log.appendChild(li);
  });
}

function drawTelemetry() {
  const ctx = refs.telemetry.getContext("2d");
  const w = refs.telemetry.width;
  const h = refs.telemetry.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "rgba(6,17,31,0.72)";
  ctx.fillRect(0, 0, w, h);

  if (!rover || rover.telemetry.length < 2) {
    return;
  }

  const series = [
    { key: "battery", color: "#22c55e" },
    { key: "temperature", color: "#f97316" },
    { key: "signal", color: "#38bdf8" }
  ];

  const minX = rover.telemetry[0].t;
  const maxX = rover.telemetry[rover.telemetry.length - 1].t;
  const dx = Math.max(1, maxX - minX);

  for (const s of series) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2;
    ctx.beginPath();

    rover.telemetry.forEach((point, i) => {
      const x = ((point.t - minX) / dx) * (w - 20) + 10;
      const y = h - 14 - (point[s.key] / 100) * (h - 24);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    ctx.stroke();
  }

  ctx.fillStyle = "#9db7d2";
  ctx.font = "12px IBM Plex Mono";
  ctx.fillText("battery", 10, 14);
  ctx.fillStyle = "#f97316";
  ctx.fillText("temperature", 80, 14);
  ctx.fillStyle = "#38bdf8";
  ctx.fillText("signal", 190, 14);
}

function renderAll() {
  drawMap();
  renderSummary();
  renderQueue();
  renderLog();
  drawTelemetry();
}

function buildScenario() {
  const rows = Math.max(8, Number(refs.rows.value) || 24);
  const cols = Math.max(8, Number(refs.cols.value) || 36);
  const seed = Number(refs.seed.value) || 11;

  grid = createTerrainGrid(rows, cols, seed);
  const start = { r: Math.floor(rows / 2), c: 2, heading: "E" };

  grid[start.r][start.c].terrain = TERRAIN.FLAT;
  rover = new RoverController(grid, start);
  goal = null;
  pathOverlay = [];
  stopRunning();
  setStatus("Terrain generated");
  renderAll();
}

function stepOnce() {
  if (!rover) return;
  rover.executeOne();
  renderAll();
}

function runQueue() {
  if (!rover) return;
  stopRunning();
  runTimer = setInterval(() => {
    const outcome = rover.executeOne();
    renderAll();
    if (!outcome.ok && outcome.reason === "queue_empty") {
      stopRunning();
    }
    if (rover.state.mode === "SAFE_MODE") {
      stopRunning();
    }
  }, 130);
  setStatus("Queue execution started");
}

function stopRunning() {
  if (runTimer) {
    clearInterval(runTimer);
    runTimer = null;
  }
}

function planRoute() {
  if (!rover || !goal) {
    setStatus("Set a goal first", true);
    return;
  }

  const start = { r: rover.state.r, c: rover.state.c };
  const result = findPathAStar(cloneGrid(grid), start, goal);
  if (!result.found) {
    setStatus("No feasible path to goal", true);
    pathOverlay = result.visited;
    renderAll();
    return;
  }

  pathOverlay = result.path;
  rover.enqueuePath(result.path);
  setStatus(`Planned path with ${result.path.length} waypoints`);
  renderAll();
}

function manual(type) {
  if (!rover) return;
  rover.enqueue({ type });
  rover.state.mode = "MANUAL";
  renderAll();
}

refs.map.addEventListener("click", (event) => {
  if (!rover || clickMode !== "goal") {
    return;
  }

  const rect = refs.map.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const { w, h } = cellSize();

  const c = Math.floor((x / rect.width) * refs.map.width / w);
  const r = Math.floor((y / rect.height) * refs.map.height / h);

  if (!grid[r] || !grid[r][c]) {
    return;
  }
  if (grid[r][c].terrain === TERRAIN.HAZARD) {
    setStatus("Goal cannot be in hazard cell", true);
    return;
  }

  goal = { r, c };
  clickMode = "none";
  setStatus(`Goal set to (${r}, ${c})`);
  renderAll();
});

refs.regenBtn.addEventListener("click", buildScenario);
refs.setGoalBtn.addEventListener("click", () => {
  clickMode = "goal";
  setStatus("Click on map to place goal");
});
refs.planBtn.addEventListener("click", planRoute);
refs.stepBtn.addEventListener("click", stepOnce);
refs.runBtn.addEventListener("click", runQueue);
refs.stopBtn.addEventListener("click", () => {
  stopRunning();
  setStatus("Execution stopped");
});
refs.clearQueueBtn.addEventListener("click", () => {
  if (!rover) return;
  rover.clearQueue();
  setStatus("Command queue cleared");
  renderAll();
});
refs.recoverBtn.addEventListener("click", () => {
  if (!rover) return;
  const ok = rover.recoverSafeMode();
  setStatus(ok ? "Recovered SAFE_MODE" : "Recovery conditions not met", !ok);
  renderAll();
});
refs.leftBtn.addEventListener("click", () => manual("TURN_LEFT"));
refs.forwardBtn.addEventListener("click", () => manual("MOVE_FORWARD"));
refs.rightBtn.addEventListener("click", () => manual("TURN_RIGHT"));

buildScenario();
