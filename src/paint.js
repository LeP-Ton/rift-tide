'use strict';

(() => {
  const tau = 2 * Math.PI;
  const colors = ['#2bffea', '#ff5162'];
  const dark = ['#004654', '#771631'];
  const ink = '#151c32';

  function disc(c, x, y, r, fill, stroke, width = 1) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
  }
  function line(c, x1, y1, x2, y2, color, width = 1) {
    c.beginPath();
    c.moveTo(x1,y1);
    c.lineTo(x2,y2);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function poly(c, points, fill, stroke, width = 1) {
    c.beginPath();
    for (const [x,y] of points) c.lineTo(x,y);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
  }
  function relay(c,x,y,k) {
    c.save();
    c.translate(x,y);
    c.scale(k,k);
    poly(c, [[0,-9],[8,0],[0,9],[-8,0]], '#ffc74e','#442910',1.6);
    poly(c, [[0,-5],[3,0],[0,5],[-3,0]], '#593127');
    c.restore();
  }
  function surface(width,height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  // 仅记录图集中每格的采样边界。屋顶、道具和队员的留白各不相同。
  const atlas = {
    mist: ['assets/mist.webp', [0], [0], 1254,1254],
    floors: ['assets/floors.webp', [0,628], [0,628], 626,626],
    roofs: ['assets/roofs.webp', [15,431,850], [10,416,846], 390,396],
    blocks: ['assets/blocks.webp', [11,636], [30,319,657,955], 608, [283,304,264,268]],
    props: ['assets/props.webp', [3,317,630,943], [7,324,626,945], 308, [307,288,313,306]],
    crew: ['assets/crew.webp', [6,397,797,1182,1589], [12,397], 394,370]
  };
  class Art {
    constructor() {
      this.images = {};
      this.pending = Object.keys(atlas).length;
      this.failed = false;
      for (const [key,[url]] of Object.entries(atlas)) {
        const img = this.images[key] = new Image();
        img.onload = () => this.pending--;
        img.onerror = () => { this.pending--; this.failed = true; };
        img.src = url;
      }
    }
    draw(c, key, id, x, y, w, h = w, angle = 0) {
      const img = this.images[key];
      if (!img.naturalWidth) return;
      const [,xs,ys,sw,heights] = atlas[key];
      const row = Math.floor(id/xs.length);
      const sh = Array.isArray(heights) ? heights[row] : heights;
      c.save();
      c.translate(x+w/2,y+h/2);
      if (angle) c.rotate(angle);
      c.drawImage(img,xs[id%xs.length],ys[row],sw,sh,-w/2,-h/2,w,h);
      c.restore();
    }
  }
  globalThis.Paint = { tau,colors,dark,ink,disc,line,poly,relay,surface,Art };
})();
