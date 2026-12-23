'use strict';

(() => {
  const { tau, line, poly, disc, surface } = Paint;
  const { sin, cos, PI } = Math;
  const span=Port.width/Port.scale, seaW=span+2*Port.marginX/Port.scale;
  const depth=Port.height/Port.scale, seaH=depth+2*Port.marginY/Port.scale;
  const W=seaW/4, H=seaH/2;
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
    const blue = c.createLinearGradient(-264,0,span+270,0);
    blue.addColorStop(0,'#2b6588');
    blue.addColorStop(.14,'#4bbcc1');
    blue.addColorStop(.86,'#48b7bb');
    blue.addColorStop(1,'#306789');
    box(c,x,y,w,h,blue);
  }
  function water(c) {
    sea(c,-280,-130,seaW,seaH);
    const rand = texture(375);
    for (let i=0; i<2400; i++) {
      const x = rand()*seaW-280, y = rand()*seaH-130, d = rand()*49+5;

      poly(c,[[x,y],[x+d*.7,y-d*.16],[x+d,y-d*.06],[x+d*.35,y+d*.06]],
        i%4 ? '#9ef8dc32' : '#2e608d30');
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
    c.translate(site.x/Port.scale,site.y/Port.scale);
    c.scale(.82,.82);
    const shade = market ? '#a24d36' : '#284c67';
    if (market) {
      // 陶砖广场用同心八角拼花，留出中心字母和队员的轮廓。
      const plaza=(w,h,d)=>[[-w+d,-h],[w-d,-h],[w,-h+d],[w,h-d],
        [w-d,h],[-w+d,h],[-w,h-d],[-w,-h+d]];
      poly(c,plaza(89,79,30),'#bc604962',shade,5);
      poly(c,plaza(89,79,30),'#edb65f25','#ffdf99',2.5);
      poly(c,plaza(80,70,26),'#f7b26037','#fff1ce',2.2);
      for (const i of [-1,1]) {
        for (const j of [-1,1]) {
          const a=i*55,b=j*47;
          poly(c,[[a-10,b],[a,b-10],[a+10,b],[a,b+10]],'#427f86','#ffedbf',1.8);
          disc(c,a,b,4,'#ffeba2',shade,1);
        }
        for (let x=-40;x<=40;x+=10) disc(c,x,i*74,2.3,'#fff3af',shade,1);
      }
      disc(c,0,0,49,'#b55f494d','#fdd499',2);
      disc(c,0,0,44,null,'#fff2d5bb',1.4);
    } else {
      // 船坞的定位框与通向仓库的双轨对齐，接缝不加投影，保持铺地可读。
      box(c,-89,-79,178,158,'#31577473');
      border(c,-89,-79,178,158,shade,5);
      border(c,-89,-79,178,158,'#96def4',2.3);
      for (const i of [-1,1]) {
        for (const j of [-1,1]) {
          line(c,i*87,j*45,i*87,j*77,'#ffce61',7);
          line(c,i*87,j*77,i*58,j*77,'#ffce61',7);
          disc(c,i*76,j*66,3.5,'#95c8d4',shade,1.5);
        }
        for (let x=-46;x<=46;x+=9) line(c,x,i*71,x+5,i*78,'#ffdd81',4);
        for (let y=-28;y<=28;y+=28) {
          const a=i*64;
          poly(c,[[a-8,y+6],[a,y-1],[a+8,y+6],[a+8,y],[a,y-7],[a-8,y]],'#deeff690');
        }
      }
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
  // 南庭保留露天通路。两侧廊架只有顶梁、格栅和落在地砖上的影子，地面全宽可走。
  function court(c,art,room) {
    const [x,y,w,h]=room.box, top=y+h, bottom=top+56;
    const left=x+4, right=x+w-4, mid=x+w/2;
    const west=room.id==='garden';
    const tile=west?'#397b7a':'#425489', rim=west?'#4e827e':'#53639a';
    pave(c,art,2,left,top,right,bottom,72,west?'#91cab766':'#92a6ca66');
    border(c,left,top,right-left,bottom-top-5,rim,3);
    border(c,left+4,top+4,right-left-8,bottom-top-13,'#fff0c7',2);
    for (const cx of [mid-76,mid+76]) {
      box(c,cx-17,top+13,34,bottom-top-31,tile+'73');
      border(c,cx-14,top+16,28,bottom-top-37,'#ffe8b7',1.2);
      for (let j=0;j<2;j++) {
        const cy=top+20+j*15;
        poly(c,[[cx-9,cy],[cx,cy-8],[cx+9,cy],[cx,cy+8]],tile,'#ffedc3',1.1);
        disc(c,cx,cy,2.6,'#ffde88');
      }
    }
    for (const x0 of [left+1,right-46]) {
      for (let i=0;i<6;i++) {
        const l=x0+8*i;
        poly(c,[[l,top],[l+4,top],[l+15,top+38],[l+11,top+38]],'#282b533a');
        box(c,l,top,4,23,'#533944');
        box(c,l+.6,top,2.7,21,'#c7905e');
        box(c,l+.6,top,1,21,'#ffde96');
      }
      box(c,x0-1,top+17,47,6,'#473744');
      box(c,x0-1,top+17,47,3,'#f1c488');
    }
  }
  // 退台是可走的室外空间。只绘制嵌在地面上的材质和标记，门前不摆实体家具。
  function yard(c,art,room) {
    const [x,y,w,h]=room.yard;
    const center=x+w/2, middle=y+h/2;
    c.save();
    c.beginPath();
    c.rect(x,y,w,h);
    c.clip();
    if (room.id==='hall') {
      pave(c,art,2,x,y,x+w,y+h,64,'#e9ce9da3');
      for (const v of [y+6,y+h-7]) {
        line(c,x,v,x+w,v,'#65596c',3);
        line(c,x,v+2,x+w,v+2,'#fff4c9',1.3);
      }
      for (let u=x+10;u<x+w-6;u+=16) {
        const r=7;
        poly(c,[[u-r,middle],[u,middle-r],[u+r,middle],[u,middle+r]],'#658195','#f9e8ba',1.5);
        disc(c,u,middle,2.3,'#ffdf89');
      }
    } else if (room.id==='market') {
      pave(c,art,0,x,y,x+w,y+h,62,'#d992686b');
      for (const u of [x+6,x+w-6]) {
        for (let j=0;j<6;j++) {
          const v=y+9+j*12;
          poly(c,[[u-4,v],[u,v-4],[u+4,v],[u,v+4]],'#397977','#ffe2ba',1);
        }
      }
      for (const r of [19,16]) disc(c,center,middle,r,null,r===19?'#aa5a43':'#fff2b8',1.7);
      for (let i=0;i<6;i++) {
        disc(c,center+9*sin(i*PI/3),middle+9*cos(i*PI/3),4.3,'#bc5d51','#ffdfa3');
      }
      disc(c,center,middle,4,'#f5c562');
    } else {
      const loading=room.id==='freight';
      pave(c,art,1,x,y,x+w,y+h,82,loading?'#52637e85':'#3b547a75');
      for (const v of [y+3,y+h-9]) {
        for (let u=x+2;u<x+w;u+=10) line(c,u,v+6,u+5,v,(u-x)%20===2?'#fbca60':'#495266',4.8);
      }
      if (loading) {
        for (const u of [x+13,x+w-16]) {
          for (let j=0;j<3;j++) {
            const v=y+14+j*10;
            poly(c,[[u-7,v+6],[u,v],[u+7,v+6],[u+7,v+10],[u,v+4],[u-7,v+10]],'#b6e6e2');
          }
        }
        line(c,x+32,y+12,x+32,y+h-12,'#e4e8dc',1.5);
        line(c,x+w-35,y+12,x+w-35,y+h-12,'#e4e8dc',1.5);
      } else {
        for (let v=y+14;v<y+h-12;v+=7) {
          line(c,x+7,v,x+w-7,v,'#31405891',3);
          line(c,x+7,v+1.8,x+w-7,v+1.8,'#b2c7ce88',1);
        }
        for (const u of [x+12,x+w-12]) {
          line(c,u,y+11,u,y+h-12,'#415972',5);
          line(c,u-1,y+11,u-1,y+h-12,'#c1dada',1.7);
        }
      }
      c.textAlign='center';
      c.fillStyle=loading?'#fff2d3cf':'#ffeea8d9';
      c.font='900 25px Bahnschrift,Arial,sans-serif';
      c.fillText(loading?'01':'02',center,middle+8);
    }
    c.restore();
  }
  // 外街的铺地引向四座边厅的门洞，通行区域只加平面拼花和轨道。
  function waterfront(c,art) {
    pave(c,art,2,12,236,162,874,84,'#efc69290');
    pave(c,art,3,12,558,116,890,76,'#ac786071');
    pave(c,art,1,1370,228,1590,892,109,'#2d527876');
    for (const [x,y,w,h] of [[60,58,80,180],[432,0,68,239],[436,891,68,213],[68,889,67,177]]) {
      pave(c,art,0,x,y,x+w,y+h,70,'#9cb8aa85');
      for (const l of [x+6,x+w-6]) line(c,l,y,l,y+h,'#fff0c889',2);
    }
    for (const x of [24,144]) {
      for (let y=259;y<859;y+=20) {
        poly(c,[[x-6,y],[x,y-6],[x+6,y],[x,y+6]],y%40<20?'#44898cb0':'#be5d469d','#fff2bb',1.3);
      }
    }
    for (const y of [128,989]) {
      for (let i=0;i<5;i++) line(c,433,y+i*5,502,y+i*5,i%2?'#31635d64':'#fff1c49c',2);
    }
    for (const [x,y,r] of [[113,363,42],[121,636,34],[131,820,29]]) {
      ornament(c,x,y,r,10);
    }
    // 东岸以带编号的泊位区分三段栈道，通往仓库侧门的轨道横向接入。
    for (const [x,y,w,h] of [[1102,0,68,226],[1496,64,61,163],[1105,893,61,211],[1476,894,56,172]]) {
      pave(c,art,1,x,y,x+w,y+h,66,'#5e86a681');
    }
    for (const x of [1438,1465,1547,1574]) {
      for (let y=230;y<878;y+=12) box(c,x-4,y,10,3,'#26425f65');
      line(c,x,228,x,894,'#394460a1',3.5);
      line(c,x+1,228,x+1,894,'#f2e2c98c',1.3);
    }
    for (const y of [631,664]) {
      line(c,1368,y,1578,y,'#263c5e99',5);
      line(c,1368,y,1578,y,'#fae9ae96',1.4);
    }
    for (const [x,y,n] of [[1460,507,'03'],[1525,795,'04']]) {
      border(c,x-35,y-33,70,66,'#fff1b3aa',2);
      for (const dy of [-26,26]) for (let j=0;j<9;j++) {
        const l=x-29+j*7;
        line(c,l,y+dy+3,l+4,y+dy-3,'#ffcd5dc9',3);
      }
      c.fillStyle='#fff4bfb3';
      c.font='bold 36px Bahnschrift,Arial,sans-serif';
      c.textAlign='center';
      c.fillText(n,x,y+13);
    }
  }
  function ground(c,art) {
    pave(c,art,2,0,0,span,depth,198,'#b5b9bd86');
    pave(c,art,0,0,0,695,Port.dockY,151,'#ddc7aa89');
    pave(c,art,1,1225,0,span,Port.dockY,210,'#a5b7b767');
    pave(c,art,2,660,0,1260,248,166,'#cfbb965d');
    pave(c,art,3,0,Port.dockY,span,depth,176,'#aa978473');
    // 西岸装饰、轨道与中场以海图馆北墙为原点，出生区两条新街单独铺装。
    const north=Port.rooms.find(r=>r.id==='charts').box[1];
    c.save();
    c.translate(160,north);
    waterfront(c,art);
    for (const x of [532,1046]) {
      for (let i=0;i<18;i++) stone(c,x,35*i+244,10,34,x<800?'#ba9679':'#80909c');
    }
    for (const y of [236,Port.dockY-north]) for (let i=0;i<span/40;i++) stone(c,40*i,y,39,10,'#c3b6a4');
    for (const x of [1117,1170,1333,1363]) {
      for (const dx of [0,8]) {
        box(c,x+dx,230,3,642,'#64748a6b');
        box(c,x+dx+2,230,1.5,642,'#fdedc47a');
      }
    }
    for (const x of [76,505,1060,1339,1534]) for (const y of [344,615,836]) {
      box(c,x,y,28,10,'#777888');
      for (let i=1;i<9;i++) line(c,x+i*3,y,x+i*3,y+10,'#c2bcaf',1.7);
      line(c,x,y+10,x+28,y+10,'#f2efce');
    }
    for (const x of [461,1139]) {
      for (let y=891;y<depth;y+=15) disc(c,x,y,2.2,'#785c53','#ddbe94');
    }
    for (const y of [264,854]) {
      for (let i=0;i<22;i++) line(c,1104+i*9,y,1109+i*9,y-9,i%2?'#ffce60c9':'#515c71a1',5);
    }
    for (const y of [249,836]) {
      for (const t of [0,3,19,22]) line(c,253,y+t,449,y+t,'#aa75595e',1.5);
      for (let i=0;i<13;i++) {
        const x=261+i*15;
        poly(c,[[x-5,y+11],[x,y+6],[x+5,y+11],[x,y+16]],i%2?'#d98051a1':'#63899bbb');
      }
    }
    // 北段沿着连廊转向花园，南段让钟楼的石径汇入喷泉广场。
    for (const [x,y,w,h] of [[710,246,116,207],[540,397,170,58],[776,455,56,397]]) {
      pave(c,art,2,x,y,x+w,y+h,64,'#d6c1a653');
    }
    for (const x of [718,819]) {
      line(c,x,250,x,394,'#987f6f6e',3);
      line(c,x+3,250,x+3,394,'#fff5d6ad',1.4);
    }
    for (const y of [402,449]) {
      line(c,540,y,773,y,'#93694683',2);
      for (let x=552;x<766;x+=22) disc(c,x,y,2.5,'#ffefca','#987f6f');
    }
    for (const x of [781,827]) {
      line(c,x,451,x,850,'#64607980',2);
      line(c,x+2,451,x+2,850,'#fff5d6ad',1.4);
      for (let y=460;y<845;y+=24) disc(c,x+1,y,2.4,'#fff0b3','#936946');
    }
    ornament(c,766,331,44,12);
    c.restore();
    for (const [x,y,w,h,tint] of [[592,246,738,156,'#e6c78976'],[596,1038,730,130,'#417ba591']]) {
      pave(c,art,2,x,y,x+w,y+h,84,tint);
      for (const cy of [y+10,y+h-10]) {
        line(c,x,cy,x+w,cy,'#49435780',5);
        line(c,x,cy,x+w,cy,'#f2dfb4',1.5);
      }
    }
    // 西侧回廊与东侧装卸栈桥各自绕过一段实体货垛。
    for (const [x,y,w,h] of [[0,402,240,220],[1600,552,320,199]]) {
      pave(c,art,x?1:3,x,y,x+w,y+h,64,x?'#41698f77':'#be65495e');
      for (const v of [y+23,y+h-34]) {
        for (let u=x+7;u<x+w-10;u+=12) line(c,u,v+7,u+6,v,'#fff0a8af',3);
      }
    }
    for (const room of Port.rooms) {
      if (room.id==='garden' || room.id==='tower') court(c,art,room);
      if (room.yard) yard(c,art,room);
    }
    ornament(c,...Port.fountain,77,24);
    const rand=texture(413);
    for (let i=0;i<1220;i++) {
      const x = rand()*span, y = rand()*depth;
      line(c,x,y,x+rand()*6,y-1, i%3?'#5c51651a':'#ffffe33d',1+rand()*2);
    }
    for (const site of Port.sites) stencil(c,site);
  }

  // 尺寸使用平面图网格。第三项分别是树冠直径和整船图框长度。
  // 小岛与船都退到海堤之外，摇摆范围不盖住贴边行走的队员。
  const palms=[[475,78,107],[202,146,115],[166,337,92],[76,702,116],[149,804,94],
    [465,1348,132],[172,1236,116],[1450,127,132],[1752,474,103],[1810,846,114],[1408,1343,122]];
  const boats=[[335,66,136,.46],[107,962,139,-.32],[287,1362,144,.34],
    [1617,97,166,-.18],[1836,321,126,.75],[1847,1072,160,.35],
    [86,242,121,.4],[1591,1350,155,-1.55]];
  function garden(c,art) {
    const rand=texture(882);
    for (const [x,y,size] of palms) {
      disc(c,x,y,size*.53,'#488390','#b2f9db96',3);
      disc(c,x,y,size*.43,'#dfbd80','#f7daa1',4);
      for (let i=0;i<5;i++) {
        const d=size*(.4+rand()*.26),a=rand()*6.28;
        art.draw(c,'props',i<3?15:1,x+cos(a)*12-d/2,y+sin(a)*10-d/2,d,d,a);
      }
      disc(c,x,y,size*.23,'#52436369');
    }
    // 南庭花架跟随建筑边线，避免钟楼移动后旧花盆悬在巷道中。
    const pots=[[723,517],[853,497],[808,422]];
    for (const {id,box:[x,y,w,h]} of Port.rooms) {
      if (id==='tower' || id==='garden') pots.push([x+21,y+h+22],[x+w-21,y+h+22]);
    }
    for (const [x,y] of pots) {
      art.draw(c,'props',1,x-17,y-17,34);
      art.draw(c,'props',2,x-7,y-19,25);
    }
  }

  // 在同一条折线上铺设浪花、岸石、警戒带和系缆桩，避免显示边界偏离碰撞面。
  function breakwaters(c,art) {
    const rand=texture(213);
    const points=Port.shore.slice().reverse();
    for (let i=0;i<points.length;i++) {
      const [x,y]=points[i],[b,d]=points[(i+1)%points.length];
      const len=Math.hypot(b-x,d-y);
      c.save();
      c.translate(x,y);
      c.rotate(Math.atan2(d-y,b-x));
      line(c,0,14,len,14,'#16667b82',23);
      line(c,0,17,len,17,'#a1f8e99c',3);
      for (let t=3;t<len;t+=16) {
        const size=17+rand()*10;
        disc(c,t,11,8,'#14455572');
        art.draw(c,'props',15,t-size/2,7-size/2,size,size,rand()*6);
        line(c,t,21+rand()*5,t+9,20+rand()*6,'#efffffa5',1.6);
      }
      line(c,0,1,len,1,'#243850',12);
      for (let t=0;t<len;t+=23) stone(c,t,-4,Math.min(22,len-t),8,'#bdac96');
      line(c,0,-4,len,-4,'#efe5be',1.3);
      for (let t=14;t<len-4;t+=64) disc(c,t,0,3.5,'#edb454','#393245',1.6);
      c.restore();
    }
    for (const rect of Port.barriers) cargo(c,...rect);
  }

  // 沿长边铺箱顶，短小或接近方形的障碍按货箱画，避免把标准箱压成短方块。
  function cargo(c,x,y,w,h) {
    const warm=x<960;
    const length=Math.max(w,h),width=Math.min(w,h);
    const container=length>=74 && length>=1.6*width;
    box(c,x+4,y+5,w,h,'#13233a77');
    c.save();
    c.translate(x+w/2,y+h/2);
    if (h>w) c.rotate(Math.PI/2);
    c.translate(-length/2,-width/2);
    const edge=warm?'#693b32':'#17344c';
    box(c,0,0,length,width,edge);
    border(c,0,0,length,width,'#16263b',1.4);
    if (container) {
      box(c,3,3,length-6,width-6,warm?'#c46b43':'#357f9c');
      for (let i=8;i<length-6;i+=5) {
        line(c,i,5,i,width-5,'#10253b6b',2);
        line(c,i+1.5,5,i+1.5,width-5,'#ffffff56',1.3);
      }
      for (const y0 of [2,width-2]) line(c,2,y0,length-2,y0,'#e8c899',1.5);
      for (const x0 of [4,length-5]) line(c,x0,3,x0,width-3,'#132c42',2);
      box(c,8,7,9,5,'#f8eac2');
      box(c,9,8,7,1.4,edge);
      box(c,9,10,4,1,edge);
    } else {
      const n=length>1.65*width?2:1;
      for (let i=0;i<n;i++) {
        const x0=i*length/n+2,d=length/n-4;
        box(c,x0,2,d,width-4,warm?'#ac6649':'#47748c');
        for (let t=6;t<width-4;t+=5) line(c,x0,t,x0+d,t,edge,1);
        for (const dir of [1,-1]) {
          const a=dir>0?5:width-5, b=width-a;
          line(c,x0+3,a,x0+d-3,b,edge,4);
          line(c,x0+3,a,x0+d-3,b,warm?'#e8a26a':'#8bb9c6',2.4);
        }
        border(c,x0+1,3,d-2,width-6,warm?'#f5bf84':'#a1cbd5',1.8);
      }
    }
    for (const u of [1,length-5]) for (const v of [1,width-5]) box(c,u,v,4,4,'#ffcb70');
    c.restore();
  }

  function decorate(c,art) {
    water(c);
    c.save();
    poly(c,Port.shore);
    c.clip();
    ground(c,art);
    Architecture.paint(c,art,pave);
    c.restore();
    breakwaters(c,art);
    garden(c,art);
    // 统一日照色温，降低布景与队伍高亮色的竞争。
    const light = c.createLinearGradient(180,0,span-120,depth);
    light.addColorStop(0,'#fff0c217');
    light.addColorStop(.45,'#79729810');
    light.addColorStop(1,'#393e711e');
    box(c,-280,-130,seaW,seaH,light);
  }

  function shore(c,art,t) {
    c.save();
    for (const [x,y,length,a] of boats) {
      const bob = sin(t*1.4+y)*2.6;
      const theta = a + sin(t*.71+x)*.042;
      c.save();
      c.translate(x+bob,y+cos(t+y)*2);
      c.rotate(theta);
      c.beginPath();
      c.ellipse(5,7,length*.28,length*.56,0,0,tau);
      c.fillStyle='#16537496';
      c.fill();
      c.strokeStyle='#c2fff3a6';
      c.lineWidth=1.7;
      c.stroke();
      art.draw(c,'props',11,-length/2,-length/2,length);
      c.restore();
    }
    for (let i=0;i<116;i++) {
      const d = (i*6.31+t*.63)%1;
      const x = i%2 ? span+97+i*79%171 : -265+i*61%173;
      const y = i*241%seaH-130 + d*7;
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
    pennants(c,409,624,522,614,t);
    pennants(c,754,404,785,438,t+1);
    const [fx,fy]=Port.fountain;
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
      const x=42+i*89%397+v*66, y=320+i*67%513+v*48+sin(a)*6;
      line(c,x,y,x+cos(a)*3,y+sin(a)*2.2,i%3?'#c852859e':'#98694599',2);
    }
    // 漫射云影掠过场景，但不会改变队员、特效或姓名条的明暗。
    for (let i=0;i<3;i++) {
      const x=(t*14+i*811)%(span+850)-430, y=230+sin(i*8+t*.084)*251+i*169;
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
      this.roofs=new Architecture.Roofs(art);
    }
    // 4×2 块高分辨率底图。单块四周各留一像素，避免滚轮缩放时发生相邻纹理渗色。
    build(ratio) {
      if (this.ratio===ratio) return;
      this.ratio=ratio;
      this.tiles.length=0;
      this.roofs.build(ratio);
      for (let row=0;row<2;row++) for (let col=0;col<4;col++) {
        const x=col*W-Port.marginX/Port.scale, y=row*H-Port.marginY/Port.scale;
        const tile=surface(W*ratio+2,H*ratio+2);
        const c=tile.getContext('2d',{alpha:false});
        c.setTransform(ratio,0,0,ratio,1-x*ratio,1-y*ratio);
        c.lineJoin='round';
        decorate(c,this.art);
        this.tiles.push({x,y,tile});
      }
    }
    paint(c,scale,ox,oy) {
      scale*=Port.scale;
      const pixelX = x=>Math.round(ox+x*scale), pixelY = y=>Math.round(oy+y*scale);
      // 竖屏、超宽屏或镜头靠边时沿用同一片海水，避免场景边界露出黑条。
      const w=c.canvas.width, h=c.canvas.height;
      if (pixelX(-280)>0 || pixelX(span+280)<w || pixelY(-130)>0 || pixelY(depth+130)<h) {
        c.save();
        c.setTransform(scale,0,0,scale,ox,oy);
        sea(c,-ox/scale,-oy/scale,w/scale,h/scale);
        const rand=texture(468);
        for (let i=0;i<420;i++) {
          const x=(rand()*w-ox)/scale, y=(rand()*h-oy)/scale;
          if (x>=-280 && x<=span+280 && y>=-130 && y<=depth+130) continue;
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
    animate(c,m,poses,t,open,follow,cone) {
      c.save();
      c.scale(Port.scale,Port.scale);
      this.roofs.draw(c,m,poses,t,open,follow,cone);
      animate(c,this.art,t);
      c.restore();
    }
  }
  globalThis.Scenery = Scenery;
})();
