'use strict';

(() => {
  const { walls, width, height } = Port;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clearance = 12;
  function free(x, y, r = clearance) {
    return x >= r && x <= width - r && y >= r && y <= height - r &&
      !walls.some(([a, b, w, h]) => x >= a - r && x <= a + w + r && y >= b - r && y <= b + h + r);
  }

  // 同一份墙体数据用于视线和移动。移动线段要为队员半径留出空间。
  function clear(a, b, pad = 0) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const loX = Math.min(a.x, b.x), hiX = Math.max(a.x, b.x);
    const loY = Math.min(a.y, b.y), hiY = Math.max(a.y, b.y);
    for (let i = 0; i < walls.length; i++) {
      const r = walls[i];
      const x = r[0] - pad, y = r[1] - pad;
      const x2 = r[0] + r[2] + pad, y2 = r[1] + r[3] + pad;
      if (hiX < x || loX > x2 || hiY < y || loY > y2) continue;
      if (!dx || !dy) return false;
      const tx = (x - a.x) / dx, tx2 = (x2 - a.x) / dx;
      const ty = (y - a.y) / dy, ty2 = (y2 - a.y) / dy;
      if (Math.max(Math.min(tx, tx2), Math.min(ty, ty2)) <= Math.min(Math.max(tx, tx2), Math.max(ty, ty2))) return false;
    }
    return true;
  }

  const nodes = [];
  for (const [x, y, w, h] of walls) {
    for (const cx of [x - 14, x + w + 14]) for (const cy of [y - 14, y + h + 14]) {
      if (free(cx, cy)) nodes.push({ x: cx, y: cy });
    }
  }
  // 墙体静止，只在启动时求一次全部拐角之间的最短路。运行时只需连接起终点。
  const costs = nodes.map(a => nodes.map(b => clear(a, b, clearance) ? dist(a, b) : Infinity));
  const next = costs.map(row => row.map((_, i) => i));
  for (let k = 0; k < nodes.length; k++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = 0; j < nodes.length; j++) {
        const via = costs[i][k] + costs[k][j];
        if (via < costs[i][j]) {
          costs[i][j] = via;
          next[i][j] = next[i][k];
        }
      }
    }
  }
  const anchors = p => {
    const near = [];
    for (let i = 0; i < nodes.length; i++) {
      if (clear(p, nodes[i], clearance)) near.push([i, dist(p, nodes[i])]);
    }
    return near;
  };

  function path(a, b) {
    if (clear(a, b, clearance)) return [b];
    const to = anchors(b);
    let best = Infinity, from, end;
    for (const [i, first] of anchors(a)) for (const [j, last] of to) {
      const cost = first + costs[i][j] + last;
      if (cost < best) {
        best = cost;
        from = i;
        end = j;
      }
    }
    if (best === Infinity) throw Error('目标不可达 ' + JSON.stringify({ x: b.x, y: b.y }));
    const route = [nodes[from]];
    while (from !== end) {
      from = next[from][end];
      route.push(nodes[from]);
    }
    return [...route, b];
  }

  globalThis.Nav = { clear, free, path, dist };
})();
