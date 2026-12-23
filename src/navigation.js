'use strict';

(() => {
  const { walls, circles, width, height } = Port;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clearance = 12;
  function free(x, y, r = clearance) {
    return x >= r && x <= width - r && y >= r && y <= height - r &&
      !circles.some(p => (x-p.x)**2 + (y-p.y)**2 <= (p.radius+r)**2) &&
      !walls.some(([a, b, w, h]) => x >= a - r && x <= a + w + r && y >= b - r && y <= b + h + r);
  }

  // 同一份墙体数据用于视线和移动。移动线段要为队员半径留出空间。
  function clear(a, b, pad = 0) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const loX = Math.min(a.x, b.x), hiX = Math.max(a.x, b.x);
    const loY = Math.min(a.y, b.y), hiY = Math.max(a.y, b.y);
    for (const p of circles) {
      const r=p.radius+pad;
      if (hiX<p.x-r || loX>p.x+r || hiY<p.y-r || loY>p.y+r) continue;
      const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy || 1)));
      if ((a.x+dx*t-p.x)**2+(a.y+dy*t-p.y)**2<=r*r) return false;
    }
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
  // 外切多边形的边也要留出移动半径，否则相邻节点之间的弦会切入池沿。
  for (const p of circles) {
    const n=16, radius=(p.radius+clearance+1)/Math.cos(Math.PI/n);
    for (let i=0;i<n;i++) {
      const angle=i*2*Math.PI/n;
      const x=p.x+radius*Math.cos(angle), y=p.y+radius*Math.sin(angle);
      if (free(x,y)) nodes.push({x,y});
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
