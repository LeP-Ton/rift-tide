'use strict';

(() => {
  const { tau, line, poly, disc, surface, texture } = Paint;
  const { sin, cos, PI } = Math;
  const span=Port.width/Port.scale, seaW=span+2*Port.marginX/Port.scale;
  const depth=Port.height/Port.scale, seaH=depth+2*Port.marginY/Port.scale;
  const W=seaW/4, H=seaH/2;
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
      if (x>0 && x<span && y>0 && y<depth) continue;
      poly(c,[[x,y],[x+d*.7,y-d*.16],[x+d,y-d*.06],[x+d*.35,y+d*.06]],
        i%4 ? '#9ef8dc32' : '#2e608d30');
    }
    for (const [x,y,w,h] of [[-74,-58,span+148,depth+116],[-53,-40,span+106,depth+80]]) {
      c.beginPath();
      c.roundRect(x,y,w,h,74);
      c.strokeStyle = '#c9ffff65';
      c.lineWidth = 8;
      c.stroke();
    }
    // 外沿防波堤和南侧栈桥
    for (const y of [-39,depth+8]) {
      for (let x=-37;x<span+40;x+=42) {
        c.beginPath();
        c.roundRect(x,y-10,52,43,11);
        c.fillStyle='#757776';
        c.fill();
        c.strokeStyle='#4b5964';
        c.lineWidth=3;
        c.stroke();
      }
    }
    box(c,-32,-32,span+64,depth+64,'#454e66');
    border(c,-33,-31,span+66,depth+62,'#213753',5);
    for (let i=-29;i<span+20;i+=42) {
      for (const y of [-26,depth]) stone(c,i,y,41,25,'#bdb6a6');
    }
    for (let i=0;i<depth;i+=40) {
      for (const x of [-27,span]) stone(c,x,i,26,39,'#b8b6b3');
    }
    for (const x of [-218,span-5]) {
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
    c.translate(site.x/Port.scale,site.y/Port.scale);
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
    for (const [x,y,n] of [[1533,375,'03'],[1502,840,'04']]) {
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
    water(c);
    pave(c,art,2,0,0,span,depth,198,'#b5b9bd86');
    pave(c,art,0,0,0,535,Port.dockY,151,'#ddc7aa89');
    pave(c,art,1,1065,0,span,Port.dockY,210,'#a5b7b767');
    pave(c,art,2,500,0,1100,248,166,'#cfbb965d');
    pave(c,art,3,0,Port.dockY,span,depth,176,'#aa978473');
    waterfront(c,art);
    for (const [x,y,w,h] of Port.quays) {
      box(c,x,y,w,h,'#47495e');
      for (let t=y;t<y+h;t+=31) stone(c,x+1,t,w-2,30,'#ad9c8c');
      for (const i of [4,w-4]) line(c,x+i,y,x+i,y+h,'#f2d5a9',1.6);
    }
    for (const x of [532,1046]) {
      for (let i=0;i<18;i++) stone(c,x,35*i+244,10,34,x<800?'#ba9679':'#80909c');
    }
    for (const y of [236,Port.dockY]) for (let i=0;i<span/40;i++) stone(c,40*i,y,39,10,'#c3b6a4');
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
    for (const room of Port.rooms) {
      if (room.id==='garden' || room.id==='tower') court(c,art,room);
      if (room.yard) yard(c,art,room);
    }
    ornament(c,766,331,44,12);
    ornament(c,...Port.fountain,77,24);
    const rand=texture(413);
    for (let i=0;i<1220;i++) {
      const x = rand()*span, y = rand()*depth;
      line(c,x,y,x+rand()*6,y-1, i%3?'#5c51651a':'#ffffe33d',1+rand()*2);
    }
    for (const site of Port.sites) stencil(c,site);
  }

  const palms = [[35,127,97],[115,27,77],[73,453,80],[19,524,82],
    [25,957,104],[112,1094,78],[1574,88,75],[1547,1050,92],[1608,769,74],
    [1617,282,85],[-26,605,75],[-7,22,110],[1625,1039,100]];
  const boats = [[-123,331,66,.22],[-166,709,76,-.36],[span+130,365,75,-.18],[span+198,686,56,.35],
    [237,depth+80,54,1.5],[1350,depth+83,53,-1.55]];
  const fans = [[1570,973,14],[1509,556,10],[1580,34,12]];
  function garden(c,left,top) {
    const rand = texture(882);
    const visible=(x,y,d)=>x+d>left && x-d<left+W && y+d>top && y-d<top+H;
    const plant=(kind,x,y,size,angle=0)=>{
      if (visible(x,y,size)) Plants.draw(c,kind,x,y,size,angle,Math.round(x*71+y*137));
    };
    for (const x of [-49,span+46]) {
      for (let i=0;i<=Math.ceil(depth/55);i++) {
        if (i===4) continue;
        const y=i*55+rand()*23;
        const size=69+rand()*57, angle=rand()*6;
        if (visible(x,y,size)) Props.draw(c,'rock',x-size/2,y-size/2,size,size,angle);
        if (i%2) plant('oak',x+(x<0?13:-12),y,72+rand()*42);
        if (i%3) plant('leaves',x,y+18,52,rand()*5);
      }
    }
    for (const y of [-25,depth+20]) for (let i=0;i<19;i++) {
      const x=rand()*span;
      if (x>118 && x<span-112) continue;
      plant('oak',x,y,rand()*65+42,rand()*6);
      plant('leaves',x+16,y-7,rand()*36+25);
      if (i%2) plant('flowers',x-11,y+14,rand()*42+32,rand()*5);
    }
    for (const [x,y,size] of palms) {
      disc(c,x,y,size*.23,'#52436369');
      plant('leaves',x+1,y+5,size*.48);
    }
    for (const [x,y,r] of [[45,30,37],[14,113,40],[68,447,33],[30,536,32],[86,1082,32],
      [39,955,37],[563,361,41],[693,341,35],[648,266,29],[1566,33,28],
      [563,808,26],[748,808,24],[850,680,24],[1023,680,22]]) {
      plant('oak',x,y,r,rand()*6);
      plant('flowers',x+8,y+6,r*.85,rand()*6);
      for (let i=0;i<12;i++) {
        const t=rand()*6.28, dx=cos(t)*r*rand(),dy=sin(t)*r*rand();
        line(c,x+dx,y+dy,x+dx+2,y+dy-2,i%3?'#c83576b8':'#f9a7ac',2);
      }
    }
    for (const [x,y] of [[95,30],[28,138],[23,1008]]) Props.draw(c,'sunshade',x-24.5,y-24.5,49);
    Fixtures.draw(c,[15,903,34,34,'produce']);
    Props.draw(c,'crate',75,1068,34);
    Props.draw(c,'steelCrate',1501,20,32);
    Props.draw(c,'cargo',1531,19,32);
    Props.draw(c,'crane',1496,479,86,62);
  }

  function decorate(c,art,x,y) {
    ground(c,art);
    Architecture.paint(c,art,pave);
    garden(c,x,y);
    // 统一日照色温，降低布景与队伍高亮色的竞争。
    const light = c.createLinearGradient(180,0,span-120,depth);
    light.addColorStop(0,'#fff0c217');
    light.addColorStop(.45,'#79729810');
    light.addColorStop(1,'#393e711e');
    box(c,-280,-130,seaW,seaH,light);
  }

  // 会随时间转动的图案先缓存，动画只在平面中平移和旋转。
  function movingProps() {
    const palm=surface(384,384), boat=surface(192,384);
    Plants.draw(palm.getContext('2d'),'palm',192,192,356,0,289);
    Props.draw(boat.getContext('2d'),'boat',0,0,192,384);
    return {palm,boat};
  }

  function shore(c,boat,t) {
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
      c.drawImage(boat,-d*.37,-d*.74,d*.74,d*1.48);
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
      const angle=Math.atan2(y-b,x-a)+PI/2;
      const d=8+cos(t*2.4+i*.57)*1.5;
      poly(c,[[a+1,b],[(x+a)/2+cos(angle)*d,(y+b)/2+sin(angle)*d],[x-1,y]],
        flag[i%4],'#50476683',.8);
      a=x; b=y;
    }
  }
  function animate(c,{palm,boat},t) {
    shore(c,boat,t);
    for (const [x,y,d] of palms) {
      const twist = sin(x+t*1.5)*.046 + .015*sin(y+t*3);
      c.save();
      c.translate(x,y);
      c.rotate(x+twist);
      c.drawImage(palm,-d/2,-d/2,d,d);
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
    pennants(c,38,132,144,77,t);
    pennants(c,37,928,124,990,t+1);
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
      disc(c,fx+cos(a)*r,fy+sin(a)*r,1.45,'#ebffff');
    }
    c.restore();
    for (let i=0;i<19;i++) {
      const v=(t*.15+i*.4521)%1, a=i*6.6+v*14;
      const x=42+i*89%397+v*66, y=164+i*67%513+v*48+sin(a)*6;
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
      this.moving=movingProps();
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
        decorate(c,this.art,x,y);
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
    animate(c,m,poses,t,open,follow) {
      c.save();
      c.scale(Port.scale,Port.scale);
      this.roofs.draw(c,m,poses,t,open,follow);
      animate(c,this.moving,t);
      c.restore();
    }
  }
  globalThis.Scenery = Scenery;
})();
