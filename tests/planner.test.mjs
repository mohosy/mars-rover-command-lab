import test from "node:test";
import assert from "node:assert/strict";

import { createTerrainGrid, setTerrain, TERRAIN } from "../src/grid.js";
import { findPathAStar } from "../src/planner.js";

test("A* finds path in open field", () => {
  const g = createTerrainGrid(8, 8, 1);
  for (let r = 0; r < g.length; r += 1) {
    for (let c = 0; c < g[0].length; c += 1) {
      setTerrain(g, r, c, TERRAIN.FLAT);
    }
  }

  const result = findPathAStar(g, { r: 0, c: 0 }, { r: 7, c: 7 });
  assert.equal(result.found, true);
  assert.ok(result.path.length > 0);
});

test("A* avoids hazard walls", () => {
  const g = createTerrainGrid(6, 6, 2);
  for (let r = 0; r < g.length; r += 1) {
    for (let c = 0; c < g[0].length; c += 1) {
      setTerrain(g, r, c, TERRAIN.FLAT);
    }
  }

  for (let c = 0; c < 5; c += 1) {
    setTerrain(g, 3, c, TERRAIN.HAZARD);
  }

  const result = findPathAStar(g, { r: 0, c: 0 }, { r: 5, c: 5 });
  assert.equal(result.found, true);
  for (const p of result.path) {
    assert.notEqual(g[p.r][p.c].terrain, TERRAIN.HAZARD);
  }
});

test("A* reports no path when goal enclosed by hazards", () => {
  const g = createTerrainGrid(5, 5, 3);
  for (let r = 0; r < g.length; r += 1) {
    for (let c = 0; c < g[0].length; c += 1) {
      setTerrain(g, r, c, TERRAIN.FLAT);
    }
  }

  setTerrain(g, 3, 4, TERRAIN.HAZARD);
  setTerrain(g, 4, 3, TERRAIN.HAZARD);
  setTerrain(g, 3, 3, TERRAIN.HAZARD);

  const result = findPathAStar(g, { r: 0, c: 0 }, { r: 4, c: 4 });
  assert.equal(result.found, false);
});
