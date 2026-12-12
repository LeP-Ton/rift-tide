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
    canopies: ['assets/canopies.webp', [2,420,838], [2,419,826], 414,[414,402,426]],
    interiors: ['assets/interiors.webp', [5,320,631,945], [5,317,631,947], 305,300],
    prone: ['assets/prone.webp'],
    props: ['assets/props.webp', [3,317,630,943], [7,324,626,945], 308, [307,288,313,306]],
    crew: ['assets/crew.webp', [6,397,797,1182,1589], [12,397], 394,370]
  };
  // 相邻队员的手臂交错。轮廓边界使用图集坐标，保留指尖和衣角，排除邻格。
  const fallen=[
    [0,0,263,601], [265,0,265,605], [508,9,255,580], [753,0,267,604], [984,0,270,603],
    [0,625,254,610], [241,608,278,639], [492,625,266,624], [739,621,278,627], [984,617,270,624]
  ];
  const edges=[
    [[0,0],[0,605]],
    [[264,0],[264,605]],
    [[539,0],[539,151],[495,238],[495,605]],
    [[774,0],[774,150],[736,233],[736,313],[765,388],[765,605]],
    [[1028,0],[1028,157],[976,242],[976,605]],
    [[1254,0],[1254,605]],
    [[0,608],[0,1254]],
    [[259,608],[259,750],[227,837],[227,953],[250,1026],[250,1254]],
    [[531,608],[531,786],[487,882],[487,1254]],
    [[769,608],[769,800],[725,867],[725,984],[757,1039],[757,1254]],
    [[1027,608],[1027,789],[977,874],[977,1254]],
    [[1254,608],[1254,1254]]
  ];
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
      c.save();
      c.translate(x+w/2,y+h/2);
      if (angle) c.rotate(angle);
      if (key==='prone') {
        const [sx,sy,sw,sh]=fallen[id];
        const i=id+Math.floor(id/5);
        c.translate(-w/2,-h/2);
        c.scale(w/sw,h/sh);
        c.translate(-sx,-sy);
        c.beginPath();
        for (const [a,b] of edges[i]) c.lineTo(a,b);
        for (let j=edges[i+1].length-1;j>=0;j--) c.lineTo(...edges[i+1][j]);
        c.closePath();
        c.clip();
        c.drawImage(img,sx,sy,sw,sh,sx,sy,sw,sh);
      } else {
        const [,xs,ys,sw,heights]=atlas[key];
        const row=Math.floor(id/xs.length);
        const sh=Array.isArray(heights)?heights[row]:heights;
        c.drawImage(img,xs[id%xs.length],ys[row],sw,sh,-w/2,-h/2,w,h);
      }
      c.restore();
    }
  }
  globalThis.Paint = { tau,colors,dark,ink,disc,line,poly,relay,surface,Art };
})();
