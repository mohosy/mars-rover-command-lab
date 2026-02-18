export const TERRAIN = {
  FLAT: "flat",
  SAND: "sand",
  ROCK: "rock",
  HAZARD: "hazard"
};

export const TERRAIN_COST = {
  [TERRAIN.FLAT]: 1,
  [TERRAIN.SAND]: 2,
  [TERRAIN.ROCK]: 4,
  [TERRAIN.HAZARD]: Infinity
};

export function key(r, c) {
  return `${r}:${c}`;
}

export function parseKey(raw) {
  const [r, c] = raw.split(":").map(Number);
  return { r, c };
}

export function seededRandom(seed = 7) {
  let state = (Number(seed) >>> 0) || 1;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function createTerrainGrid(rows, cols, seed = 11) {
  const rng = seededRandom(seed);
  const grid = [];

  for (let r = 0; r < rows; r += 1) {
    const row = [];
    for (let c = 0; c < cols; c += 1) {
      const u = rng();
      let terrain = TERRAIN.FLAT;
      if (u < 0.12) {
        terrain = TERRAIN.HAZARD;
      } else if (u < 0.28) {
        terrain = TERRAIN.ROCK;
      } else if (u < 0.52) {
        terrain = TERRAIN.SAND;
      }
      row.push({ r, c, terrain });
    }
    grid.push(row);
  }

  return grid;
}

export function cloneGrid(grid) {
  return grid.map((row) => row.map((cell) => ({ ...cell })));
}

export function inBounds(grid, r, c) {
  return r >= 0 && r < grid.length && c >= 0 && c < grid[0].length;
}

export function neighbors4(grid, r, c) {
  const out = [];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];

  for (const [dr, dc] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (!inBounds(grid, nr, nc)) {
      continue;
    }
    out.push(grid[nr][nc]);
  }
  return out;
}

export function setTerrain(grid, r, c, terrain) {
  if (!inBounds(grid, r, c)) {
    return false;
  }
  grid[r][c].terrain = terrain;
  return true;
}

export function terrainCost(terrain) {
  return TERRAIN_COST[terrain] ?? 1;
}
