import { key, neighbors4, parseKey, terrainCost, TERRAIN } from "./grid.js";

function heuristic(a, b) {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
}

function popBest(open, score) {
  let bestIdx = 0;
  for (let i = 1; i < open.length; i += 1) {
    if ((score.get(open[i]) ?? Infinity) < (score.get(open[bestIdx]) ?? Infinity)) {
      bestIdx = i;
    }
  }
  const [id] = open.splice(bestIdx, 1);
  return id;
}

function reconstruct(prev, endKey) {
  const path = [];
  let cur = endKey;
  while (cur) {
    path.push(parseKey(cur));
    cur = prev.get(cur) || null;
  }
  path.reverse();
  return path;
}

export function findPathAStar(grid, start, goal) {
  const startKey = key(start.r, start.c);
  const goalKey = key(goal.r, goal.c);

  if (grid[start.r][start.c].terrain === TERRAIN.HAZARD || grid[goal.r][goal.c].terrain === TERRAIN.HAZARD) {
    return { found: false, path: [], visited: [] };
  }

  const open = [startKey];
  const closed = new Set();
  const prev = new Map();
  const g = new Map([[startKey, 0]]);
  const f = new Map([[startKey, heuristic(start, goal)]]);
  const visited = [];

  while (open.length) {
    const curKey = popBest(open, f);
    if (closed.has(curKey)) {
      continue;
    }
    closed.add(curKey);
    const cur = parseKey(curKey);
    visited.push(cur);

    if (curKey === goalKey) {
      return { found: true, path: reconstruct(prev, goalKey), visited };
    }

    for (const n of neighbors4(grid, cur.r, cur.c)) {
      if (n.terrain === TERRAIN.HAZARD) {
        continue;
      }

      const nk = key(n.r, n.c);
      if (closed.has(nk)) {
        continue;
      }

      const tentativeG = (g.get(curKey) ?? Infinity) + terrainCost(n.terrain);
      if (tentativeG < (g.get(nk) ?? Infinity)) {
        prev.set(nk, curKey);
        g.set(nk, tentativeG);
        f.set(nk, tentativeG + heuristic(n, goal));
        open.push(nk);
      }
    }
  }

  return { found: false, path: [], visited };
}
