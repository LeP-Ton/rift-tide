'use strict';

(() => {
  const {disc,line,poly,tau}=Paint;
  const {rect,rounded,shade,bolts,panel,wood}=Props;
  const gold='#edbd71', ink='#263142';
  const fabrics=[
    ['#226882','#7fc1c4','#e9caa0'],
    ['#a64643','#db7255','#ffdba5'],
    ['#94714b','#d6a355','#f8e6c3'],
    ['#326b57','#9bb880','#f4d193']
  ];
  const fruitColors=[
    ['#fff49a','#f3bc42','#9b5d21'],
    ['#ffcf83','#ed9733','#a5502e'],
    ['#ffac79','#d5503a','#85382b'],
    ['#bfd973','#71934d','#335d3e']
  ];

  function fabric(c,x,y,w,h,colors,rand,pattern) {
    const [base,stripe,thread]=colors;
    rounded(c,x,y,w,h,1.8,shade(c,x,y,w,h,[stripe,base,base]),'#402e37',.85);
    for (const t of (pattern%2?[.22,.64,.87]:[.14,.40,.85])) {
      const u=x+t*w;
      rect(c,u,y+.8,t===.40?w*.17:1.4,h-1.6,stripe);
      line(c,u+1.1,y+1,u+1.1,y+h-1,thread,.9);
    }
    for (let i=0;i<Math.round(w*h*.26);i++) {
      const u=x+1+rand()*(w-2),v=y+1+rand()*(h-2);
      line(c,u,v,Math.min(x+w-1,u+.4+rand()),v+rand()*.46,i%3?'#fff4d933':'#33284049',.48);
    }
    for (const d of [h*.27,h*.72]) {
      line(c,x+1.6,y+d,x+w-1.6,y+d+.65,'#3725374f',1.35);
      line(c,x+1.6,y+d+.95,x+w-1.6,y+d+1.4,'#ffeece73',.62);
    }
    for (const v of [y+2.4,y+h-2.4]) {
      line(c,x+1.8,v,x+w-1.8,v,'#402e375c',.6);
      for (let u=x+2;u<x+w-2;u+=3) line(c,u,v,u+1.3,v,thread,.65);
    }
  }

  function basket(c,x,y,r,skein=false) {
    disc(c,x,y,r,'#c48949','#634730',1);
    disc(c,x,y,r-2,'#9b683b','#F7D695',1.05);
    for (let a=.40;a<.9;a+=.17) disc(c,x,y,r*a,null,'#e0ad6c',.75);
    for (let i=0;i<20;i++) {
      const a=i*tau/20, u=Math.cos(a),v=Math.sin(a);
      line(c,x+(r-2)*u,y+(r-2)*v,x+(r-.5)*u,y+(r-.5)*v,'#7f563b',.85);
    }
    if (skein) {
      for (const [u,v,col] of [[-.28,.13,'#749f98'],[.22,-.27,'#f3d49a'],[.29,.26,'#b7575a']]) {
        const s=r*.32,a=x+u*r,b=y+v*r;
        disc(c,a,b,s,col,'#4d3935',.8);
        disc(c,a,b,s*.64,null,'#fff2c0a3',.62);
        disc(c,a,b,s*.35,null,'#fff2c0a3',.55);
      }
    }
  }

  function textiles(c,w,h,rand) {
    wood(c,0,0,w,h,rand);
    const length=w*.66-7;
    const n=Math.max(2,Math.round(length/24));
    const start=Math.floor(rand()*4);
    for (let i=0;i<n;i++) {
      const a=5+i*length/n, b=7+rand()*5;
      fabric(c,a,b,length/n-2,h-b-(i%2?12:7),fabrics[(i+start)%4],rand,i+start);
    }
    const x=w*.825,r=Math.min(h*.22,w*.135);
    basket(c,x,h*.27,r);
    basket(c,x,h*.73,r,true);
  }

  function fruit(c,x,y,r,palette,type,rand) {
    const [light,mid,dark]=palette;
    const angle=rand()*tau;
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    const g=c.createRadialGradient(-r*.29,-r*.38,0,0,0,r*1.12);
    g.addColorStop(0,light);
    g.addColorStop(.51,mid);
    g.addColorStop(1,dark);
    if (type===0) {
      c.beginPath();
      c.moveTo(0,-1.16*r);
      c.bezierCurveTo(-r,-r*.84,-r,.60*r,0,1.12*r);
      c.bezierCurveTo(r,.60*r,r,-r*.84,0,-1.16*r);
      c.fillStyle=g;
      c.fill();
      c.lineWidth=.45;
      c.strokeStyle=dark;
      c.stroke();
    } else disc(c,0,0,r,g,dark,.65);
    for (let i=0;i<10;i++) {
      const a=rand()*tau, p=r*Math.sqrt(rand())*.72;
      disc(c,Math.cos(a)*p,Math.sin(a)*p,.18+rand()*.34,i%3?'#ffedb14f':'#6b452a66');
    }
    if (type===2) {
      for (let i=0;i<5;i++) {
        const a=i*tau/5;
        line(c,0,0,r*.39*Math.cos(a),r*.39*Math.sin(a),'#50783e',.94);
      }
      disc(c,0,0,r*.12,'#b0ac51');
    } else {
      disc(c,0,-r*.54,r*.105,dark);
      if (rand()<.24) Plants.leaf(c,0,-r*.64,r*.81,r*.22,.9,'#396840','#76964f');
    }
    c.restore();
  }

  function tray(c,x,y,w,h,type,rand) {
    const dark=type===3?'#243c33':'#553931';
    rounded(c,x,y,w,h,2,dark,'#e2b879',1.3);
    const n=Math.max(2,Math.round((w-4)/11)), m=Math.max(2,Math.round((h-4)/11));
    const a=(w-4)/n,b=(h-4)/m;
    for (let row=0;row<m;row++) {
      for (let col=0;col<n;col++) {
        const u=x+2+(col+.5+(rand()-.5)*.54)*a;
        const v=y+2+(row+.5+(rand()-.5)*.46)*b;
        if (type===3) {
          const d=Math.min(a,b);
          Plants.leaf(c,u,v+d*.47,d*.95,d*.31,(rand()-.5)*.9,'#3b713b','#96b951');
          Plants.leaf(c,u,v+d*.37,d*.78,d*.29,(rand()-.5)*1.4,'#326c47','#7aa653');
        } else {
          fruit(c,u,v,Math.min(a,b)*(.31+rand()*.22),fruitColors[type],type,rand);
        }
      }
    }
  }

  function produce(c,w,h,rand) {
    wood(c,0,0,w,h,rand);
    tray(c,4,4,w-8,h*.44,rand()<.6?0:1,rand);
    const y=h*.44+7;
    tray(c,4,y,w*.49-4,h-y-4,2,rand);
    tray(c,w*.49+2,y,w*.51-6,h-y-4,3,rand);
  }

  function soil(c,x,y,w,h,rand) {
    rounded(c,x,y,w,h,2,'#44362c','#8f6144',1);
    for (let i=0;i<90;i++) {
      const a=x+2+rand()*(w-4), b=y+2+rand()*(h-4);
      disc(c,a,b,.32+rand()*.44,i%3?'#ac7c533a':'#d49b657f');
    }
  }

  function planter(c,w,h,rand,flowers) {
    const rim=flowers?['#d79d71','#ba6f49','#e4a780']:['#e9e3c2','#b0a38c','#e9d8b3'];
    rounded(c,.8,.8,w-1.6,h-1.6,4,shade(c,0,0,w,h,rim),'#523d3c',1.45);
    rounded(c,3.2,3.2,w-6.4,h-6.4,2.3,null,'#ffe0b5',1.15);
    soil(c,7,7,w-14,h-14,rand);
    const n=Math.max(1,Math.round(w/h)), d=w/n;
    for (let i=0;i<n;i++) {
      Plants.foliage(c,d*(i+.5),h/2,Math.min(d*.53,h*.53),flowers?'flowers':'leaves',rand);
    }
    for (const u of [5,w-5]) for (const v of [5,h-5]) disc(c,u,v,1.4,'#fff1c1ab');
  }

  function citrus(c,w,h,rand) {
    rounded(c,1,1,w-2,h-2,3,'#dad0ad','#786752',1.2);
    for (const y of [3,h-3]) line(c,2,y,w-2,y,'#fce8b8',.8);
    for (const i of [1,3]) for (const j of [1,3]) {
      const x=w*i/4,y=h*j/4,r=Math.min(w,h)*.206;
      // 四只花盆是同心圆，盆沿在一圈内的厚度一致。
      disc(c,x,y,r,'#be7853','#563b36',1.5);
      disc(c,x,y,r-2.4,'#54402f','#efba84',.9);
      Plants.foliage(c,x,y,r*.98,'citrus',rand);
    }
  }

  function water(c,w,h,rand,round) {
    const x=w/2,y=h/2,r=Math.min(w,h)/2-1.8;
    if (round) {
      disc(c,x,y,r,'#ddd7bc','#64574c',1.5);
      for (let i=0;i<16;i++) {
        const a=i*tau/16, u=Math.cos(a),v=Math.sin(a);
        line(c,x+(r-7)*u,y+(r-7)*v,x+r*u,y+r*v,'#9e8a76',.85);
      }
      disc(c,x,y,r-4,null,'#fff0d2',.95);
    } else {
      rounded(c,1,1,w-2,h-2,3.5,'#e1d1ae','#64574c',1.45);
      rounded(c,3,3,w-6,h-6,2,null,'#f7e5c3',1.05);
      for (let u=14;u<w-10;u+=17) {
        for (const v of [1.7,h-8.3]) line(c,u,v,u+.9,v+6.6,'#8e7e64',.72);
      }
      for (let v=14;v<h-10;v+=17) {
        for (const u of [1.7,w-8.3]) line(c,u,v,u+6.6,v+.9,'#8e7e64',.72);
      }
      for (const a of [3,w-10]) for (const b of [3,h-10]) {
        rounded(c,a,b,7,7,1,'#f6e7ba','#987b64',.9);
        poly(c,[[a+1,b+3.5],[a+3.5,b+1],[a+6,b+3.5],[a+3.5,b+6]],'#427787');
      }
    }
    c.save();
    c.beginPath();
    if (round) c.arc(x,y,r-7,0,tau);
    else c.rect(8,8,w-16,h-16);
    c.clip();
    rect(c,0,0,w,h,shade(c,0,0,w,h,['#247484','#79b5a6','#1f8897','#25596d']));
    for (let i=0;i<65;i++) {
      const u=rand()*w,v=rand()*h,l=2+rand()*6;
      c.beginPath();
      c.moveTo(u,v);
      c.quadraticCurveTo(u+l*.44,v+(rand()-.5)*4,u+l,v-2);
      c.strokeStyle=i%3?'#deffcf45':'#fffbd079';
      c.lineWidth=.68;
      c.stroke();
    }
    // 水波只扩散在水面上，亮纹与花朵都按俯视投影落在池内。
    for (let i=0;i<14;i++) {
      const u=rand()*w,v=rand()*h,d=h*(.08+rand()*.16);
      c.beginPath();
      c.arc(u,v,d,rand()*tau,rand()*tau);
      c.strokeStyle=i%2?'#e8ffd54c':'#64d6d76a';
      c.lineWidth=.55+rand()*.58;
      c.stroke();
    }
    if (!round) {
      for (const [u,v,a,bloom] of [[.25,.26,1,true],[.23,.67,5,false],[.71,.30,2,false],[.75,.73,3,true]]) {
        const s=r*.14,p=w*u,q=h*v;
        disc(c,p,q,s,'#80ab56','#335d53',.65);
        poly(c,[[p,q],[p+s*Math.cos(a),q+s*Math.sin(a)],[p+s*Math.cos(a+.4),q+s*Math.sin(a+.4)]],'#378c8b');
        if (bloom) Plants.blossom(c,p+s*.68,q-s*.72,s*.82,a,'#ca708d','#fbd4c6');
      }
    }
    for (const f of [.36,.52,.7]) disc(c,x,y,r*f,null,'#d2ffe875',.74);
    disc(c,x,y,r*.24,'#d0c6a5','#396977',1.1);
    disc(c,x,y,r*.17,'#eee2bd','#8f9377',.9);
    disc(c,x,y,r*.065,'#4dbebf','#ece4bd',.85);
    c.restore();
  }
  function chart(c,x,y,w,h,rand) {
    rounded(c,x,y,w,h,1.2,'#e8d5a5','#7a634a',.92);
    for (let i=1;i<5;i++) {
      line(c,x+w*i/5,y+1,x+w*i/5,y+h-1,'#af91736b',.45);
      line(c,x+1,y+h*i/5,x+w-1,y+h*i/5,'#af91736b',.45);
    }
    const coast=Array.from({length:10},(_,i)=>{
      const a=i*tau/10,d=.56+rand()*.39;
      return [x+w*(.43+d*.32*Math.cos(a)),y+h*(.49+d*.36*Math.sin(a))];
    });
    poly(c,coast,'#9fb49a','#65837b',.95);
    for (let i=0;i<7;i++) {
      const a=x+(rand()*.65+.11)*w,b=y+(rand()*.71+.12)*h;
      disc(c,a,b,.6,'#596e67');
    }
    const u=x+w*.84,v=y+h*.22;
    for (const [a,b] of [[u+4,v],[u-4,v],[u,v+4],[u,v-4]]) line(c,u,v,a,b,'#537887',.95);
  }

  function book(c,x,y,w,h,col) {
    rounded(c,x,y,w,h,1.15,col,'#2c3a40',1);
    rounded(c,x+2.1,y+2.1,w-4.2,h-4.2,.6,null,'#efd09a',.65);
    line(c,x+1.9,y+.5,x+1.9,y+h-.5,'#fff0b077',.85);
    poly(c,[[x+w*.5,y+h*.3],[x+w*.68,y+h*.48],[x+w*.5,y+h*.66],[x+w*.32,y+h*.48]],'#dcc297a9');
  }

  function desk(c,w,h,rand) {
    wood(c,0,0,w,h,rand);
    book(c,5,7,16,24,'#366872');
    chart(c,w*.28,h*.22,w*.48,h*.67,rand);
    const x=w*.87,y=h*.25;
    disc(c,x,y,8,'#bb8d55','#524b42',1);
    disc(c,x,y,6,'#458799','#f8db9f',.9);
    disc(c,x,y,1.85,'#ffcc70','#795a44',.8);
    line(c,x-4,y+13,x-4,y+29,'#e6c498',2.6);
  }

  function archive(c,w,h,rand) {
    wood(c,0,0,w,h,rand);
    const n=Math.max(3,Math.round(w/18));
    const colors=['#397481','#ae694c','#5c8066','#904b55'];
    for (let i=0;i<n;i++) {
      const d=(w-10)/n,v=17+(i%3)*4;
      book(c,5+d*i,5,d-2,v,colors[i%colors.length]);
    }
    line(c,4,32,w-4,32,'#e4bc83',1.3);
    chart(c,6,38,w*.61-5,20,rand);
    basket(c,w*.80,47,8);
  }

  function tools(c,w,h,rand) {
    wood(c,0,0,w,h,rand);
    rounded(c,5,6,w-10,h-12,2,'#294c6d','#a48665',1.35);
    const n=Math.max(3,Math.floor((w-12)/17));
    for (let i=0;i<n;i++) {
      const x=7+(i+.5)*(w-14)/n, y=12+(i%2)*2.2;
      if (i%3===0) {
        line(c,x,y+4,x,h-13,'#c2cbd1',3.4);
        disc(c,x,y,4.8,'#d0cdd0',ink,.9);
        disc(c,x,y,2.7,'#294c6d');
        disc(c,x,h-12,3.5,'#aec0c8',ink,.7);
        disc(c,x,h-12,1.65,'#294c6d');
      } else {
        rounded(c,x-2.5,y,5.2,19,2.3,i%2?'#cea06a':'#bd7651',ink,.9);
        line(c,x,y+19,x,h-12,'#c4d0d8',1.65);
      }
    }
  }

  function consolePanel(c,w,h) {
    panel(c,0,0,w,h,'cobalt');
    rounded(c,5,5,w-10,29,2.4,shade(c,3,5,w-10,28,['#286877','#378e86','#1a4f64']),'#80b4ab',1.3);
    const x=w*.5,y=20;
    for (const r of [5,9,12]) disc(c,x,y,r,null,'#b1ebbb91',.75);
    line(c,x-12,y,x+12,y,'#c4f8b17a');
    line(c,x,y-12,x,y+12,'#c4f8b17a');
    for (const [a,b] of [[x+4,y+7],[x-6,y-3],[x+9,y-2]]) disc(c,a,b,1.6,'#bcfabb');
    rounded(c,8,39,w-16,18,2,'#26364b','#8e9dab',1);
    const n=Math.round((w-20)/6);
    for (let j=0;j<3;j++) for (let i=0;i<n;i++) {
      const a=10+i*(w-20)/n;
      rounded(c,a,40+5*j,(w-20)/n-1,3.95,.7,j===2?'#e8c597':'#aab8c2');
    }
    bolts(c,5,5,w-10,h-10,1.3);
  }

  function pallet(c,w,h,rand) {
    wood(c,0,0,w,h,rand);
    const side=(w-15)*.43;
    wood(c,5,8,side,h-16,rand);
    line(c,7,h-10,5+side-2,10,'#633e2f',2.8);
    line(c,7,h-10,5+side-2,10,'#f0bd7b',1.35);
    const x=(5+side+w-6)/2,r=Math.min((w-12-side)*.46,h*.235);
    rounded(c,x-r,8,2*r,h*.35,3.6,'#b99b71','#6f5947',1);
    for (const y of [11,14]) line(c,x-r+3,y,x+r-3,y,'#f8ddaa82',.65);
    for (let p=2;p<r;p+=2.6) {
      disc(c,x,h*.72,p,null,'#4e362c',2.5);
      disc(c,x,h*.72,p,null,'#dcb777',1.6);
    }
    for (const u of [5+side*.51,x]) {
      line(c,u,4,u,h-4,'#4b3d33',4);
      line(c,u,4,u,h-4,'#d5ac6f',2.4);
      for (let v=5;v<h-4;v+=3) line(c,u-1,v,u+1,v-.8,'#f6d79c',.6);
    }
  }

  function gear(c,x,y,r,n) {
    const teeth=[];
    for (let i=0;i<4*n;i++) {
      const a=i*tau/(4*n), l=r-(i%4<2?0:2);
      teeth.push([x+Math.cos(a)*l,y+Math.sin(a)*l]);
    }
    poly(c,teeth,gold,ink,1.15);
    disc(c,x,y,r-4,'#3c4350','#794f3a',.95);
    for (let i=0;i<5;i++) {
      const a=i*tau/5,x1=x+Math.cos(a)*(r-3),y1=y+Math.sin(a)*(r-3);
      line(c,x,y,x1,y1,'#9e6f3d',3.6);
      line(c,x,y,x1,y1,'#deb269',2.8);
    }
    disc(c,x,y,r*.22,gold,'#a97845',1.5);
    disc(c,x,y,r*.085,'#835b36');
  }

  function clock(c,w,h) {
    panel(c,0,0,w,h);
    gear(c,w*.35,h*.47,16,14);
    gear(c,w*.42,h*.78,11.5,11);
    const x=w*.70,y=h*.32,r=14;
    disc(c,x,y,r,gold,ink,1.45);
    disc(c,x,y,r-2,'#fff0c5','#a2784d',.85);
    for (let i=0;i<12;i++) {
      const a=i*tau/12,u=Math.cos(a),v=Math.sin(a);
      line(c,x+u*(r-3),y+v*(r-3),x+u*(r-(i%3?4.4:6)),y+v*(r-(i%3?4.4:6)),ink,.85);
    }
    line(c,x,y,x-3,y+5,ink,1.35);
    line(c,x,y,x+6,y-5,ink,1);
    disc(c,x,y,1.3,'#916946');
    bolts(c,4.3,4.3,w-8.6,h-8.6,1.2);
  }

  function column(c,w,h) {
    const x=w/2,y=h/2,r=Math.min(w,h)/2-1.5;
    disc(c,x,y,r,'#d4a973','#644f42',1.3);
    disc(c,x,y,r-3.5,'#e4d8b9','#fcf0cb',1.05);
    for (let i=0;i<20;i++) {
      const a=i*tau/20,u=Math.cos(a),v=Math.sin(a);
      line(c,x+u*(r-10),y+v*(r-10),x+u*(r-4),y+v*(r-4),'#a28f76',.9);
    }
    disc(c,x,y,r*.68,shade(c,x-r,y-r,r*2,r*2,['#fceccc','#d3c3ab','#e3d8bc']),'#ac9376',1.3);
    line(c,x-r*.42,y+r*.38,x+r*.29,y-r*.46,'#b3a28d85',1.4);
    line(c,x-r*.31,y+r*.4,x-r*.16,y+r*.12,'#f9efd4',.9);
  }

  function mosaic(c,x,y,r,flower) {
    disc(c,x,y,r,'#ead6ae','#314f70',1.4);
    for (const a of [r-3,r-6]) disc(c,x,y,a,null,'#a67e51',1.05);
    c.save();
    c.translate(x,y);
    for (let i=0;i<36;i++) {
      rect(c,-1.1,-r+3.7,2.2,2.5,i%3?'#256b85':'#675d43');
      c.rotate(tau/36);
    }
    for (let i=0;i<12;i++) {
      const a=r*(flower?.68:.79);
      c.beginPath();
      c.moveTo(0,-r*.19);
      c.bezierCurveTo(-a*.37,-r*.38,-a*.08,-a*.79,0,-a);
      c.bezierCurveTo(a*.13,-a*.63,a*.48,-a*.36,0,-r*.19);
      c.fillStyle=shade(c,-a*.35,-a,a*.65,a,[i%2?'#70c0d5':'#448fad','#12375d']);
      c.fill();
      c.strokeStyle='#ba955e';
      c.lineWidth=.9;
      c.stroke();
      c.rotate(tau/12);
    }
    for (let r0=r*.27;r0<r*.83;r0+=2.8) disc(c,0,0,r0,null,'#d8c29b66',.46);
    disc(c,0,0,r*.22,gold,'#775d4b',1);
    disc(c,0,0,r*.14,null,'#ffebaf',1);
    c.restore();
  }

  const horizontal={textiles,produce,desk,archive,tools,console:consolePanel,pallet};
  const fixed={
    leafPlanter:(c,w,h,rand)=>planter(c,w,h,rand,false),
    flowerBox:(c,w,h,rand)=>planter(c,w,h,rand,true),
    citrus,pond:(c,w,h,rand)=>water(c,w,h,rand,false),
    fountain:(c,w,h,rand)=>water(c,w,h,rand,true),
    clock,column
  };

  function draw(c,[x,y,w,h,kind]) {
    const render=horizontal[kind] || fixed[kind];
    if (render) Props.place(c,x,y,w,h,render,0,Boolean(horizontal[kind]));
    else Props.draw(c,kind,x,y,w,h);
  }

  globalThis.Fixtures={draw,mosaic};
})();
