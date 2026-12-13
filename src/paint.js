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
  // 用各自的髋部对齐上身，沿衣摆、手指和披风取轮廓。腿由关节动画单独绘制。
  // 每行依次为髋中心、头顶高度和从左手到右臂的下缘，均为图集像素坐标。
  const torso=[
    [147,239,19,[[0,288],[70,288],[85,248],[121,259],[142,252],[170,266],[203,239],[210,311],[253,327],[264,293]]],
    [406,236,11,[[264,300],[317,300],[330,262],[362,247],[405,254],[438,257],[475,241],[482,219],[531,184]]],
    [659,235,19,[[507,292],[564,292],[590,244],[611,240],[639,256],[661,251],[683,262],[714,253],[748,226]]],
    [900,240,10,[[750,308],[812,308],[835,245],[861,237],[882,251],[902,249],[938,260],[962,247],[1011,178]]],
    [1144,239,1,[[984,292],[1020,292],[1025,375],[1054,375],[1085,280],[1116,267],[1136,248],[1158,250],[1190,267],[1226,288],[1226,345],[1254,356]]],
    [145,864,640,[[0,925],[62,925],[84,853],[111,867],[137,885],[160,895],[193,888],[206,862],[249,824]]],
    [386,865,613,[[235,941],[300,941],[309,885],[335,879],[369,902],[385,881],[416,877],[453,860],[470,933],[519,922]]],
    [641,865,652,[[492,940],[540,940],[577,844],[620,871],[643,881],[680,896],[708,870],[715,851],[752,849]]],
    [888,866,630,[[739,940],[792,940],[813,868],[849,884],[883,877],[914,886],[952,870],[974,802]]],
    [1147,862,639,[[984,932],[1046,932],[1080,846],[1114,876],[1142,882],[1165,887],[1193,877],[1210,849],[1254,838]]]
  ];
  // 邻格的手肘可能伸入同一个包围框，额外限定轮廓两侧。
  const borders=[
    [[0,0],[0,380]],[[264,0],[264,380]],[[539,0],[539,151],[495,238],[495,380]],
    [[774,0],[774,150],[736,233],[736,380]],[[1028,0],[1028,157],[976,242],[976,380]],[[1254,0],[1254,380]],
    [[0,608],[0,946]],[[259,608],[259,750],[227,837],[227,946]],[[531,608],[531,786],[487,882],[487,946]],
    [[769,608],[769,800],[725,867],[725,946]],[[1027,608],[1027,789],[977,874],[977,946]],[[1254,608],[1254,946]]
  ];
  // 每条腿以髋、膝、踝、靴尖为锚点。两侧分开取样，适应原画里不同的朝向。
  const limbs=[
    [[116,239,104,346,64,498,34,589]],
    [[371,236,343,332,315,476,284,576], [435,236,435,367,432,510,416,600]],
    [[626,235,615,344,573,492,542,580]],
    [[870,240,849,352,814,483,792,580], [927,240,923,361,936,511,932,596]],
    [[1118,239,1101,348,1068,497,1047,592]],
    [[117,864,105,985,60,1123,28,1228]],
    [[357,865,341,973,303,1115,270,1222], [415,865,428,997,431,1150,423,1240]],
    [[610,865,600,977,561,1138,531,1235]],
    [[856,866,835,994,810,1112,781,1220], [917,866,923,1005,936,1151,936,1238]],
    [[1123,862,1097,969,1064,1122,1035,1227]]
  ];
  // 两腿在图集中的分界线。原画中明显侧向的右腿不适合重新弯曲，这些角色只记录一组骨点，另一侧镜像取样。
  const divides=[[146,134],[403,379],[657,649],[902,888],[1146,1134],
    [148,134],[397,388],[644,630],[895,882],[1141,1129]];
  // 关节交接处保留少许衣料重叠，避免弯腿时膝盖中间露出底色。
  function segment(c,img,points,i,x,y,angle,length,width,band,side,mirror,split) {
    const a=points[i],b=points[i+1],m=points[i+2],n=points[i+3];
    const len=Math.hypot(m-a,n-b);
    c.save();
    c.translate(x,y);
    c.rotate(-angle);
    c.scale(mirror?-width:width,length/len);
    const pad=i===2?18:13;
    c.beginPath();
    c.roundRect(-band,-pad,2*band,len+pad+(i===4?9:17),band*.75);
    c.clip();

    c.rotate(Math.atan2(m-a,n-b));
    c.translate(-a,-b);
    if (i<4) {
      const [start,end]=split;
      const y0=points[1],y1=points[3];
      c.beginPath();
      c.moveTo(start+side*180,y0-55);
      c.lineTo(start,y0-55);
      c.lineTo(start,y0);
      c.lineTo(end,y1);
      c.lineTo(end,y1+200);
      c.lineTo(end+side*180,y1+200);
      c.closePath();
      c.clip();
    }
    c.drawImage(img,a-127,b-69,254,len+135,a-127,b-69,254,len+135);
    c.restore();
  }
  class Art {
    constructor(keys=Object.keys(atlas)) {
      this.images = {};
      this.pending = keys.length;
      this.failed = false;
      for (const key of keys) {
        const [url]=atlas[key];
        const img = this.images[key] = new Image();
        img.onload = () => this.pending--;
        img.onerror = () => { this.pending--; this.failed = true; };
        img.src = url;
      }
    }
    drawLeg(c,id,l) {
      const mirror=l.side>0 && limbs[id].length===1;
      const side=mirror?-1:l.side;
      const piece=(i,x,y,angle,distance,width,band)=>{
        segment(c,this.images.prone,limbs[id][side<0?0:1],i,x,y,angle,distance,width,band,side,mirror,divides[id]);
      };
      piece(0,l.x,l.hip,l.spread,l.upper,.198,40);
      piece(2,l.kneeX,l.kneeY,l.turn,l.lower,.18,id===4?31:39);
      piece(4,l.ankleX,l.ankleY,l.foot,l.sole,.16,42);
    }
    drawTorso(c,id,size) {
      const [x,y,head,hem]=torso[id];
      const i=id+Math.floor(id/5), top=id<5?0:608;
      const s=size/(y-head);
      c.save();
      c.scale(s,s);
      c.translate(-x,-y);
      c.beginPath();
      for (const [a,b] of borders[i]) c.lineTo(a,b);
      for (let j=borders[i+1].length-1;j>=0;j--) c.lineTo(...borders[i+1][j]);
      c.closePath();
      c.clip();
      c.beginPath();
      c.moveTo(x-180,top);
      for (const [a,b] of hem) c.lineTo(a,b);
      c.lineTo(x+180,top);
      c.closePath();
      c.clip();
      const left=x-180,w=360;
      c.drawImage(this.images.prone,left,top,w,380,left,top,w,380);
      c.restore();
    }
    draw(c, key, id, x, y, w, h = w, angle = 0) {
      const img = this.images[key];
      if (!img.naturalWidth) return;
      const [,xs,ys,sw,heights]=atlas[key];
      const row=Math.floor(id/xs.length);
      const sh=Array.isArray(heights)?heights[row]:heights;
      c.save();
      c.translate(x+w/2,y+h/2);
      if (angle) c.rotate(angle);
      // 物件的矩形是可用位置。图集中非正方形的单格也保留原始宽高比。
      if (key==='props' || key==='interiors' || key==='canopies') {
        const k=Math.min(w/sw,h/sh);
        w=sw*k;
        h=sh*k;
      }
      c.drawImage(img,xs[id%xs.length],ys[row],sw,sh,-w/2,-h/2,w,h);
      c.restore();
    }
  }
  globalThis.Paint = { tau,colors,dark,ink,disc,line,poly,relay,surface,Art };
})();
