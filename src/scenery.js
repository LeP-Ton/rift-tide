'use strict';

(() => {
  const { tau, line, poly, disc, surface } = Paint;
  const { sin, cos, PI } = Math;
  const W = 440, H = 530;
  // 固定种子只用于石板、海浪等装饰。相邻分块独立绘制时纹样保持连续。
  function texture(seed) {
    return () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
  }
  function box(c,x,y,w,h,color) {
    c.fillStyle = color;
    c.fillRect(x,y,w,h);
  }
  function border(c,x,y,w,h,color,width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.strokeRect(x,y,w,h);
  }
  function stone(c,x,y,w,h,tone) {
    box(c,x,y,w,h,tone);
    line(c,x,y,x+w,y,'#fffbe994',1.5);
    line(c,x,y,x,y+h,'#fffbe962');
    line(c,x+w,y,x+w,y+h,'#665f7737',1.4);
    line(c,x,y+h,x+w,y+h,'#655f7957',1.5);
  }
  function sea(c,x,y,w,h) {
    const blue = c.createLinearGradient(-264,0,1470,0);
    blue.addColorStop(0,'#2b6588');
    blue.addColorStop(.14,'#4bbcc1');
    blue.addColorStop(.86,'#48b7bb');
    blue.addColorStop(1,'#306789');
    box(c,x,y,w,h,blue);
  }
  function water(c) {
    sea(c,-280,-130,1760,1060);
    const rand = texture(375);
    for (let i=0; i<2400; i++) {
      const x = rand()*1760-280, y = rand()*1060-130, d = rand()*49+5;
      if (x>0 && x<1200 && y>0 && y<800) continue;
      poly(c,[[x,y],[x+d*.7,y-d*.16],[x+d,y-d*.06],[x+d*.35,y+d*.06]],
        i%4 ? '#9ef8dc32' : '#2e608d30');
    }
    for (const [x,y,w,h] of [[-74,-58,1348,916],[-53,-40,1306,880]]) {
      c.beginPath();
      c.roundRect(x,y,w,h,74);
      c.strokeStyle = '#c9ffff65';
      c.lineWidth = 8;
      c.stroke();
    }
    // 外沿防波堤和南侧栈桥
    for (const y of [-39,808]) {
      for (let x=-37;x<1240;x+=42) {
        c.beginPath();
        c.roundRect(x,y-10,52,43,11);
        c.fillStyle='#757776';
        c.fill();
        c.strokeStyle='#4b5964';
        c.lineWidth=3;
        c.stroke();
      }
    }
    box(c,-32,-32,1264,864,'#454e66');
    border(c,-33,-31,1266,862,'#213753',5);
    for (let i=-29;i<1220;i+=42) {
      for (const y of [-26,800]) stone(c,i,y,41,25,'#bdb6a6');
    }
    for (let i=0;i<800;i+=40) {
      for (const x of [-27,1200]) stone(c,x,i,26,39,'#b8b6b3');
    }
    for (const x of [-218,1195]) {
      box(c,x,190,226,54,'#374360');
      for (let i=0;i<22;i++) stone(c,x+i*10+3,190,10,48,i%3 ? '#b78564':'#d4a677');
      for (let i=0;i<5;i++) for (const y of [190,238]) disc(c,x+8+i*52,y,6,'#a07455','#3b435a',2);
    }
  }

  function pave(c, art, id, x0,y0,x1,y1,size,tint) {
    c.save();
    c.beginPath();
    c.rect(x0,y0,x1-x0,y1-y0);
    c.clip();
    for (let y=y0;y<y1;y+=size) for (let x=x0;x<x1;x+=size) {
      art.draw(c,'floors',id,x,y,size+.35);
    }
    box(c,x0,y0,x1-x0,y1-y0,tint);
    c.restore();
  }
  function ornament(c,x,y,r,n) {
    c.save();
    c.translate(x,y);
    disc(c,0,0,r,'#d5cbb9','#867f79',1.2);
    for (const [radius,w,color] of [[r-4,6,'#f4e1bf'],[r-11,7,'#769da4'],[r-16,2,'#956c4e'],[r-22,5,'#e2c193']]) {
      disc(c,0,0,radius,null,color,w);
    }
    for (let i=0;i<n;i++) {
      c.rotate(tau/n);
      const a=PI/n;
      poly(c,[[r-11,-4],[r-7,0],[r-11,4],[r-15,0]],'#fcddac');
      poly(c,[[r*.23,0],[(r-28)*cos(a),-(r-28)*sin(a)],[r-22,0],[(r-28)*cos(a),(r-28)*sin(a)]],
        i%2===0?'#868ea571':'#efa56754','#fff8df94',1);
    }
    c.restore();
  }
  function stencil(c,site) {
    const market = site.name==='A';
    c.save();
    c.translate(site.x,site.y);
    const shade = market ? '#b45f3d' : '#385a7a';
    box(c,-89,-79,178,158,market?'#ef9b4e2e':'#71a0cc45');
    border(c,-89,-79,178,158,shade,4);
    border(c,-89,-79,178,158,'#ffdd8c',2.3);
    border(c,-83,-73,166,146,'#fffae1a8',1.5);
    for (const i of [1,-1]) for (const j of [1,-1]) {
      for (const [color,size] of [[shade,9],['#ffda70',5]]) {
        c.lineWidth = size;
        c.strokeStyle = color;
        c.beginPath();
        c.moveTo(i*60,j*79);
        c.lineTo(i*89,j*79);
        c.lineTo(i*89,j*50);
        c.stroke();
      }
    }
    for (let i=-4; i<=4; i++) {
      for (const y of [-79,79]) line(c,i*10-2,y+3,i*10+2,y-3,shade,3);
    }
    c.fillStyle = '#fff7dc';
    c.strokeStyle = shade;
    c.textAlign = 'center';
    c.font = '900 71px Bahnschrift,Arial,sans-serif';
    c.lineWidth = 5;
    c.strokeText(site.name,0,17);
    c.fillText(site.name,0,16);
    box(c,-38,24,76,19,market?'#914d39e6':'#31516be6');
    c.font = 'bold 13px "Microsoft YaHei UI",sans-serif';
    c.fillStyle = '#fff7e3';
    c.fillText(market?'滨海集市':'工业船坞',0,38);
    c.restore();
  }
  function ground(c,art) {
    water(c);
    pave(c,art,2,0,0,1200,800,198,'#b5b9bd86');
    pave(c,art,0,0,0,360,678,151,'#ddc7aa89');
    pave(c,art,1,840,0,1200,680,210,'#a5b7b767');
    pave(c,art,2,352,0,848,145,166,'#cfbb965d');
    pave(c,art,3,0,678,1200,800,176,'#aa978473');
    // 两个街区各有独立的路面和收边，在中路逐渐过渡。
    for (const x of [356,834]) {
      for (let i=0;i<18;i++) stone(c,x,35*i+48,10,34,x<600?'#ba9679':'#80909c');
    }
    for (const y of [138,677]) for (let i=0;i<30;i++) stone(c,40*i,y,39,10,'#c3b6a4');
    for (const x of [925,1101]) {
      for (const dx of [0,8]) {
        box(c,x+dx,84,3,590,'#64748a6b');
        box(c,x+dx+2,84,1.5,590,'#fdedc47a');
      }
    }
    for (const x of [97,325,876,1117]) for (const y of [166,478,643]) {
      box(c,x,y,32,10,'#777888');
      for (let i=1;i<10;i++) line(c,x+i*3,y,x+i*3,y+10,'#c2bcaf',1.7);
      line(c,x,y+10,x+32,y+10,'#f2efce');
    }
    for (const x of [326,870]) {
      for (let i=0;i<7;i++) {
        const y=697+i*15;
        disc(c,x,y,2.2,'#785c53','#ddbe94');
      }
    }
    for (const y of [183,514,634]) {
      for (let i=0;i<17;i++) line(c,965+i*8,y,970+i*8,y-9,i%2?'#ffce60c9':'#515c71a1',5);
    }
    for (const x of [383,816]) {
      for (const y of [296,544]) {
        disc(c,x,y,23,'#b09e88','#fdf2d6',2);
        art.draw(c,'props',9,x-21,y-21,42);
      }
    }
    for (const y of [169,496]) {
      for (const t of [0,3,19,22]) line(c,118,y+t,324,y+t,'#aa75595e',1.5);
      for (let i=0;i<14;i++) {
        const x=124+i*15;
        poly(c,[[x-5,y+11],[x,y+6],[x+5,y+11],[x,y+16]],i%2?'#d98051a1':'#63899bbb');
      }
    }
    // 中路指北星地雕与喷泉的中心对齐碰撞体。
    ornament(c,599.5,399,108,24);
    art.draw(c,'props',9,558,47,83);
    art.draw(c,'props',12,566,696,68);
    for (const x of [538,661]) for (const d of [-1,1]) {
      line(c,x,260,x,337,'#987f6f5e',3);
      line(c,x+d*3,260,x+d*3,337,'#fff5d6ad',1.4);
      line(c,x,467,x,568,'#987f6f5e',3);
      line(c,x+d*3,467,x+d*3,568,'#fff5d6ad',1.4);
    }
    const rand=texture(413);
    for (let i=0;i<1050;i++) {
      const x = rand()*1200, y = rand()*800;
      line(c,x,y,x+rand()*6,y-1, i%3?'#5c51651a':'#ffffe33d',1+rand()*2);
    }
    for (const site of Port.sites) stencil(c,site);
  }

  // 一个条目对应一块障碍。长条建筑允许组合多段，分段数不会改变碰撞和寻路。
  const buildings = [
    ['b0','r2'],['b1'],['r0','r1','r2','r5','r0'],['r2','r5'],['b0'],
    ['r6','b4'],['b5'],['r7','r6','r8','r6','r7'],['r6','r7'],['b6'],
    ['r3'],['r4'],['r5','r0'],['r2'],['r6','r7'],['p7','p6'],
    ['r1'],['b1'],['b4'],['r8'],['p5'],['p4'],['p5'],['p7'],['p6'],['p7'],
    ['p8'],['p6'],['b2'],['b7']
  ];
  // 北侧市政厅与南侧货运栈桥延伸到装饰区，朝向场内的一边仍落在原始坐标上。
  function bounds(i) {
    if (i===28) return [461,-94,276,129];
    if (i===29) return [511,778,178,82];
    return Port.walls[i];
  }
  function shadows(c) {
    for (const [length,opacity] of [[1,'#45467155'],[.58,'#3433581d'],[.28,'#312b4721'],[.12,'#312b4748']]) {
      c.beginPath();
      for (let i=0;i<Port.walls.length;i++) {
        const [x,y,w,h,crate] = bounds(i);
        const d = (crate ? 10 : 25)*length;
        c.moveTo(x,y);
        c.lineTo(x+w,y);
        c.lineTo(x+w+d,y+d*.76);
        c.lineTo(x+w+d,y+h+d*.76);
        c.lineTo(x+d,y+h+d*.76);
        c.lineTo(x,y+h);
        c.closePath();
      }
      c.fillStyle=opacity;
      c.fill();
    }
  }
  function structures(c,art) {
    shadows(c);
    for (let i=0;i<Port.walls.length;i++) {
      const [x,y,w,h,crate] = bounds(i);
      const port = x>667 && i!==11;
      const facade = port ? '#4c637c':'#c59574';
      const trim = port ? '#a9c3d2':'#ffe6bd';
      box(c,x,y,w,h,crate?'#685d5d':facade);
      border(c,x+.7,y+.7,w-1.4,h-1.4,'#34304b',2.6);
      if (!crate) {
        border(c,x+3,y+3,w-6,h-6,trim,3);
        for (let t=x+12;t<x+w-8;t+=22) {
          box(c,t-5,y+h-12,10,10,'#473951');
          line(c,t-5,y+h-1,t+5,y+h-1,trim,1.4);
        }
      }
      const parts = buildings[i], vertical = h>w;
      const weight = key => key[0]==='b'?2.2:1;
      const total = parts.reduce((sum,key)=>sum+weight(key),0);
      let offset=0;
      for (const key of parts) {
        const a = weight(key)/total;
        const sprite = {r:'roofs',p:'props',b:'blocks'}[key[0]];
        const l = vertical?x:x+offset*w, t = vertical?y+offset*h:y;
        const width = vertical?w:w*a, height = vertical?h*a:h;
        // 图集留白在地基之上外扩，地基的深色边始终可辨。
        const pad = crate ? 2.2:2;
        art.draw(c,sprite,Number(key.slice(1)),l-pad,t-pad*2,width+2*pad,height+pad*2);
        offset+=a;
      }
      if (i===26) {
        for (const d of [-1,1]) for (const f of [-1,1]) {
          disc(c,x+w/2+d*31,y+h/2+f*27,4.6,'#f3dfbc','#ad8967',1.8);
        }
      }
    }
  }

  const palms = [[42,153,108],[54,561,121],[138,716,100],[334,20,92],[163,525,75],
    [39,390,106],[340,479,58],[844,24,88],[1172,197,88],[1134,675,127],[933,754,68],
    [1212,492,81],[-13,712,86],[-7,22,110],[1225,739,100]];
  const boats = [[-123,331,66,.22],[-166,631,76,-.36],[1330,365,75,-.18],[1398,606,56,.35],[97,880,54,1.5],[1049,883,53,-1.55]];
  const fans = [[757,449,13],[1144,719,18],[1169,223,9],[1169,492,9]];
  function garden(c,art) {
    const rand = texture(882);
    const prop = (key,x,y,size,angle=0) => art.draw(c,'props',key,x-size/2,y-size/2,size,size,angle);
    for (const x of [-49,1246]) {
      for (let i=0;i<16;i++) {
        if (i===4) continue;
        const y=i*55+rand()*23;
        prop(15,x,y,69+rand()*57,rand()*6);
        if (i%2) prop(1,x+(x<0?23:-27),y,72+rand()*42);
        if (i%3) prop(3,x,y+18,52,rand()*5);
      }
    }
    for (const y of [-25,820]) for (let i=0;i<19;i++) {
      const x=rand()*1200;
      if (x>430 && x<764) continue;
      prop(1,x,y,rand()*65+42,rand()*6);
      prop(3,x+16,y-7,rand()*36+25);
      if (i%2) prop(2,x-11,y+14,rand()*42+32,rand()*5);
    }
    for (const [x,y,size] of palms) {
      disc(c,x,y,size*.23,'#52436369');
      prop(3,x+1,y+5,size*.48);
    }
    for (const [x,y,r] of [[117,182,46],[41,229,40],[178,25,50],[307,88,48],[237,519,30],[179,598,45],
      [32,661,47],[269,722,46],[504,610,40],[412,391,37],[471,492,35],[523,235,26],[672,162,31],[1090,172,26]]) {
      prop(1,x,y,r,rand()*6);
      prop(2,x+8,y+6,r*.85,rand()*6);
      for (let i=0;i<12;i++) {
        const t=rand()*6.28, dx=cos(t)*r*rand(),dy=sin(t)*r*rand();
        line(c,x+dx,y+dy,x+dx+2,y+dy-2,i%3?'#c83576b8':'#f9a7ac',2);
      }
    }
    for (const [x,y] of [[95,72],[110,163],[281,756],[36,303]]) prop(10,x,y,49);
    prop(4,55,638,43);
    prop(5,59,681,42);
    prop(6,1107,65,38);
    prop(7,1147,65,39);
    prop(14,970,52,102);
    prop(13,815,604,32);
    prop(13,700,605,31);
  }

  function decorate(c,art) {
    ground(c,art);
    structures(c,art);
    garden(c,art);
    // 统一日照色温，降低布景与队伍高亮色的竞争。
    const light = c.createLinearGradient(180,0,1080,800);
    light.addColorStop(0,'#fff0c217');
    light.addColorStop(.45,'#79729810');
    light.addColorStop(1,'#393e711e');
    box(c,-280,-130,1760,1060,light);
  }

  function shore(c,art,t) {
    c.save();
    for (const [x,y,d,a] of boats) {
      const bob = sin(t*1.4+y)*2.6;
      const theta = a + sin(t*.71+x)*.042;
      c.save();
      c.translate(x+bob,y+cos(t+y)*2);
      c.rotate(theta);
      c.beginPath();
      c.ellipse(6,9,d*.42,d*.87,0,0,tau);
      c.fillStyle='#16537496';
      c.fill();
      c.strokeStyle='#c2fff3a6';
      c.lineWidth=1.7;
      c.stroke();
      art.draw(c,'props',11,-d*.74,-d*.73,d*1.5,d*1.5);
      c.restore();
    }
    for (let i=0;i<116;i++) {
      const d = (i*6.31+t*.63)%1;
      const x = i%2 ? 1297+i*79%171 : -265+i*61%173;
      const y = i*241%1060-130 + d*7;
      c.globalAlpha=sin(d*PI)*.68;
      line(c,x,y,x+22*d,y-d*4,'#edffff',1.6);
    }
    c.restore();
  }
  function pennants(c,x1,y1,x2,y2,t) {
    const flag = ['#df804e','#f9d278','#5287ae','#fff2dc'];
    const point = v => [x1+(x2-x1)*v,y1+(y2-y1)*v+sin(v*PI)*11];
    let [a,b] = point(0);
    for (let i=1; i<=13; i++) {
      const [x,y]=point(i/13);
      line(c,a,b,x,y,'#46415caf',1.5);
      poly(c,[[a+1,b],[(x+a)/2+sin(t*2.4+i*.57)*4,(y+b)/2+10+cos(t*2.4+i*.57)*2],[x-1,y]],
        flag[i%4],'#50476683',.8);
      a=x; b=y;
    }
  }
  function animate(c,art,t) {
    shore(c,art,t);
    for (const [x,y,d] of palms) {
      const twist = sin(x+t*1.5)*.046 + .015*sin(y+t*3);
      c.save();
      c.translate(x,y);
      c.rotate(x+twist);
      art.draw(c,'props',0,-d/2,-d/2,d);
      c.restore();
    }
    for (const [x,y,r] of fans) {
      disc(c,x,y,r,'#2c3146','#edbb69',1.2);
      c.save();
      c.translate(x,y);
      c.rotate(t*1.78+x);
      for (let i=0;i<5;i++) {
        c.rotate(tau/5);
        poly(c,[[0,0],[r*.65,-r*.57],[r*.94,-r*.16],[r*.65,r*.12]],'#dba145','#645164',.65);
      }
      disc(c,0,0,r*.23,'#ffe196','#635269');
      c.restore();
    }
    pennants(c,106,146,306,93,t);
    pennants(c,201,595,361,606,t+1);
    const fx=599.5,fy=397;
    c.save();
    for (let i=0;i<3;i++) {
      const v = (t*.66+i/3)%1;
      c.globalAlpha=.84*(1-v);
      disc(c,fx,fy,10+v*16,null,'#eaffff',1.8);
    }
    for (let i=0;i<18;i++) {
      const a=i*2.4, v=(t*1.26+i*.73)%1, r=4+v*17;
      c.globalAlpha=sin(PI*v);
      disc(c,fx+cos(a)*r,fy+sin(a)*r-v*(1-v)*22,1.45,'#ebffff');
    }
    c.restore();
    for (let i=0;i<19;i++) {
      const v=(t*.15+i*.4521)%1, a=i*6.6+v*14;
      const x=42+i*89%397+v*66, y=164+i*67%513+v*48+sin(a)*6;
      line(c,x,y,x+cos(a)*3,y+sin(a)*2.2,i%3?'#c852859e':'#98694599',2);
    }
    // 漫射云影掠过场景，但不会改变队员、特效或姓名条的明暗。
    for (let i=0;i<3;i++) {
      const x=(t*14+i*673)%2050-430, y=230+sin(i*8+t*.084)*251+i*169;
      const g=c.createRadialGradient(x,y,24,x,y,344);
      g.addColorStop(0,'#34357725');
      g.addColorStop(1,'#34357700');
      box(c,x-344,y-344,688,688,g);
    }
  }

  class Scenery {
    constructor(art) {
      this.art = art;
      this.tiles = [];
    }
    // 4×2 块高分辨率底图。单块四周各留一像素，避免滚轮缩放时发生相邻纹理渗色。
    build(ratio) {
      if (this.ratio===ratio) return;
      this.ratio=ratio;
      this.tiles.length=0;
      for (let row=0;row<2;row++) for (let col=0;col<4;col++) {
        const x=col*W-Port.marginX, y=row*H-Port.marginY;
        const tile=surface(W*ratio+2,H*ratio+2);
        const c=tile.getContext('2d',{alpha:false});
        c.setTransform(ratio,0,0,ratio,1-x*ratio,1-y*ratio);
        c.lineJoin='round';
        decorate(c,this.art);
        this.tiles.push({x,y,tile});
      }
    }
    paint(c,scale,ox,oy) {
      const pixelX = x=>Math.round(ox+x*scale), pixelY = y=>Math.round(oy+y*scale);
      // 竖屏、超宽屏或镜头靠边时沿用同一片海水，避免场景边界露出黑条。
      const w=c.canvas.width, h=c.canvas.height;
      if (pixelX(-280)>0 || pixelX(1480)<w || pixelY(-130)>0 || pixelY(930)<h) {
        c.save();
        c.setTransform(scale,0,0,scale,ox,oy);
        sea(c,-ox/scale,-oy/scale,w/scale,h/scale);
        const rand=texture(468);
        for (let i=0;i<420;i++) {
          const x=(rand()*w-ox)/scale, y=(rand()*h-oy)/scale;
          if (x>=-280 && x<=1480 && y>=-130 && y<=930) continue;
          const d=rand()*54+4;
          poly(c,[[x,y],[x+d*.7,y-d*.16],[x+d,y-d*.06],[x+d*.35,y+d*.06]],'#befffc2c');
        }
        c.restore();
      }
      for (const {x,y,tile} of this.tiles) {
        const left=pixelX(x), top=pixelY(y), right=pixelX(x+W), bottom=pixelY(y+H);
        if (left>=c.canvas.width || top>=c.canvas.height || right<0 || bottom<0) continue;
        c.drawImage(tile,1,1,tile.width-2,tile.height-2,left,top,right-left,bottom-top);
      }
    }
    animate(c,t) { animate(c,this.art,t); }
  }
  globalThis.Scenery = Scenery;
})();
