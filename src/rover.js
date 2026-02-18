import { inBounds, terrainCost, TERRAIN } from "./grid.js";

export const ORIENTATIONS = ["N", "E", "S", "W"];

const DELTA = {
  N: { dr: -1, dc: 0 },
  E: { dr: 0, dc: 1 },
  S: { dr: 1, dc: 0 },
  W: { dr: 0, dc: -1 }
};

export function turnLeft(heading) {
  const idx = ORIENTATIONS.indexOf(heading);
  return ORIENTATIONS[(idx + 3) % 4];
}

export function turnRight(heading) {
  const idx = ORIENTATIONS.indexOf(heading);
  return ORIENTATIONS[(idx + 1) % 4];
}

export class RoverController {
  constructor(grid, position = { r: 0, c: 0, heading: "E" }) {
    this.grid = grid;
    this.state = {
      mode: "IDLE",
      r: position.r,
      c: position.c,
      heading: position.heading,
      battery: 100,
      temperature: 20,
      signal: 100,
      solTime: 0,
      hazardTrips: 0,
      distance: 0
    };
    this.commandQueue = [];
    this.telemetry = [];
    this.log = [];
  }

  enqueue(command) {
    if (!command) {
      return;
    }
    this.commandQueue.push(command);
  }

  enqueuePath(path) {
    if (!Array.isArray(path) || path.length < 2) {
      return;
    }

    for (let i = 1; i < path.length; i += 1) {
      const from = path[i - 1];
      const to = path[i];
      this.commandQueue.push({ type: "MOVE_TO", r: to.r, c: to.c, from });
    }
    this.state.mode = "AUTONOMOUS";
  }

  clearQueue() {
    this.commandQueue = [];
  }

  addLog(message) {
    this.log.unshift({ t: this.state.solTime, message });
    if (this.log.length > 150) {
      this.log.length = 150;
    }
  }

  updateEnvironment(cost) {
    this.state.solTime += 1;
    this.state.battery = Math.max(0, this.state.battery - 0.16 * cost);
    this.state.temperature = Math.min(92, this.state.temperature + 0.08 * cost + (Math.random() - 0.45));
    this.state.signal = Math.max(12, this.state.signal - 0.015 * cost + (Math.random() - 0.5) * 0.7);

    if (this.state.temperature > 78 || this.state.battery < 8) {
      this.state.mode = "SAFE_MODE";
      this.commandQueue = [];
      this.addLog("SAFE_MODE engaged due to thermal/power threshold");
    }

    this.telemetry.push({
      t: this.state.solTime,
      battery: this.state.battery,
      temperature: this.state.temperature,
      signal: this.state.signal
    });

    if (this.telemetry.length > 300) {
      this.telemetry.shift();
    }
  }

  executeOne() {
    if (this.state.mode === "SAFE_MODE") {
      this.updateEnvironment(0.5);
      return { ok: false, reason: "safe_mode" };
    }

    if (!this.commandQueue.length) {
      this.state.mode = "IDLE";
      this.updateEnvironment(0.35);
      return { ok: false, reason: "queue_empty" };
    }

    const cmd = this.commandQueue.shift();

    if (cmd.type === "TURN_LEFT") {
      this.state.heading = turnLeft(this.state.heading);
      this.updateEnvironment(0.8);
      this.addLog("TURN_LEFT executed");
      return { ok: true };
    }

    if (cmd.type === "TURN_RIGHT") {
      this.state.heading = turnRight(this.state.heading);
      this.updateEnvironment(0.8);
      this.addLog("TURN_RIGHT executed");
      return { ok: true };
    }

    let nextR = this.state.r;
    let nextC = this.state.c;

    if (cmd.type === "MOVE_FORWARD") {
      const d = DELTA[this.state.heading];
      nextR += d.dr;
      nextC += d.dc;
    } else if (cmd.type === "MOVE_TO") {
      nextR = cmd.r;
      nextC = cmd.c;
    }

    if (!inBounds(this.grid, nextR, nextC)) {
      this.addLog("Move blocked: out of bounds");
      this.updateEnvironment(0.6);
      return { ok: false, reason: "oob" };
    }

    const cell = this.grid[nextR][nextC];
    if (cell.terrain === TERRAIN.HAZARD) {
      this.state.hazardTrips += 1;
      this.state.mode = "SAFE_MODE";
      this.commandQueue = [];
      this.addLog("Hazard detected. SAFE_MODE engaged.");
      this.updateEnvironment(1.5);
      return { ok: false, reason: "hazard" };
    }

    this.state.r = nextR;
    this.state.c = nextC;
    this.state.distance += 1;
    const cost = terrainCost(cell.terrain);
    this.updateEnvironment(cost);
    this.addLog(`Moved to (${nextR}, ${nextC}) terrain=${cell.terrain}`);
    return { ok: true };
  }

  recoverSafeMode() {
    if (this.state.mode !== "SAFE_MODE") {
      return false;
    }
    if (this.state.temperature < 72 && this.state.battery > 10) {
      this.state.mode = "IDLE";
      this.addLog("Recovered from SAFE_MODE");
      return true;
    }
    return false;
  }
}
