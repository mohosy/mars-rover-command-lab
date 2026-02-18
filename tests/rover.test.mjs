import test from "node:test";
import assert from "node:assert/strict";

import { createTerrainGrid, setTerrain, TERRAIN } from "../src/grid.js";
import { RoverController, turnLeft, turnRight } from "../src/rover.js";

test("heading turns cycle correctly", () => {
  assert.equal(turnLeft("N"), "W");
  assert.equal(turnRight("N"), "E");
  assert.equal(turnRight("W"), "N");
});

test("move forward updates rover position", () => {
  const g = createTerrainGrid(6, 6, 4);
  for (let r = 0; r < g.length; r += 1) {
    for (let c = 0; c < g[0].length; c += 1) {
      setTerrain(g, r, c, TERRAIN.FLAT);
    }
  }

  const rover = new RoverController(g, { r: 2, c: 2, heading: "E" });
  rover.enqueue({ type: "MOVE_FORWARD" });
  const out = rover.executeOne();

  assert.equal(out.ok, true);
  assert.equal(rover.state.r, 2);
  assert.equal(rover.state.c, 3);
});

test("hazard triggers safe mode", () => {
  const g = createTerrainGrid(6, 6, 5);
  for (let r = 0; r < g.length; r += 1) {
    for (let c = 0; c < g[0].length; c += 1) {
      setTerrain(g, r, c, TERRAIN.FLAT);
    }
  }

  setTerrain(g, 2, 3, TERRAIN.HAZARD);

  const rover = new RoverController(g, { r: 2, c: 2, heading: "E" });
  rover.enqueue({ type: "MOVE_FORWARD" });
  const out = rover.executeOne();

  assert.equal(out.ok, false);
  assert.equal(out.reason, "hazard");
  assert.equal(rover.state.mode, "SAFE_MODE");
});

test("enqueuePath creates move commands", () => {
  const g = createTerrainGrid(5, 5, 6);
  for (let r = 0; r < g.length; r += 1) {
    for (let c = 0; c < g[0].length; c += 1) {
      setTerrain(g, r, c, TERRAIN.FLAT);
    }
  }

  const rover = new RoverController(g, { r: 0, c: 0, heading: "E" });
  rover.enqueuePath([
    { r: 0, c: 0 },
    { r: 0, c: 1 },
    { r: 1, c: 1 }
  ]);
  assert.equal(rover.commandQueue.length, 2);
  assert.equal(rover.state.mode, "AUTONOMOUS");
});
