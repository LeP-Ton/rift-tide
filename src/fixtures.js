'use strict';

(() => {
  const {disc,line,poly,tau}=Paint;
  const ink='#263142',gold='#edbd71';
  const greens=['#154237','#286a3c','#468949','#8cae45','#b6d454'];
  const fabrics=[
    ['#226882','#7fc1c4','#e9caa0'],
    ['#a64643','#db7255','#ffdba5'],
    ['#94714b','#d6a355','#f8e6c3'],
    ['#326b57','#9bb880','#f4d193']
  ];
  const fruitColors=[
    ['#fff49a','#f3bc42','#9b5d21'],
    ['#ffcf83','#ed9733','#a5502e'],
    ['#ffac79','#d5503a','#85382b']
  ];

  const palettes={
    brown:['#eabb78','#a76b42','#794731','#ffe0a1'],
    iron:['#92a8bd','#566b85','#283952','#c4d6e3'],
    cobalt:['#527ca4','#314e77','#203354','#88bfdf']
  };

  function rounded(c,x,y,w,h,r,fill,stroke,width=1) {
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    if (fill) {
      c.fillStyle=fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle=stroke;
      c.lineWidth=width;
      c.stroke();
    }
  }

  function shade(c,x,y,w,h,stops) {
    const g=c.createLinearGradient(x,y,x+w,y+h);
    stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));
    return g;
  }

  function bolts(c,x,y,w,h,r=1.5,tint='#e2e6d9') {
    for (const u of [x,x+w]) for (const v of [y,y+h]) {
      disc(c,u,v,r,tint,ink,.65);
      line(c,u-r*.44,v+r*.34,u+r*.44,v-r*.34,'#34445b',.55);
    }
  }

  function panel(c,x,y,w,h,palette='iron') {
    const [light,mid,low,tint]=palettes[palette];
    rounded(c,x+.8,y+.8,w-1.6,h-1.6,3,low,ink,1.35);
    rounded(c,x+2,y+2,w-4,h-4,2,shade(c,x,y,w,h,[light,mid,low]),tint,.8);
    rounded(c,x+4,y+4,w-8,h-8,1,null,low,.65);
  }

  function wood(c,x,y,w,h,rand) {
    panel(c,x,y,w,h,'brown');
    const colors=['#aa734a','#be8657','#a66b43','#b97c4e'];
    const count=Math.max(2,Math.round((h-8)/9));
    const d=(h-8)/count;
    for (let i=0;i<count;i++) {
      const v=y+4+i*d;
      c.fillStyle=colors[i%colors.length];
      c.fillRect(x+4,v,w-8,d-.65);
      line(c,x+4,v+1,x+w-4,v+1,'#ffe1a66a',.7);
      for (let j=0;j<4;j++) {
        const l=x+5+rand()*(w-15), t=v+2+rand()*(d-3);
        const length=Math.min(7+rand()*17,x+w-4-l);
        line(c,l,t,l+length,t+rand()-.5,j%2?'#f9ca9157':'#6f4c395e',.6);
      }
    }
    bolts(c,x+3.8,y+3.8,w-7.6,h-7.6,1.25,'#eac38c');
  }

  // 根、叶脉和叶尖都在地面平面上。靠体积着色区分叶片的层次。
  function leaf(c,x,y,length,width,angle,dark,light) {
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    const g=c.createLinearGradient(-width,0,width,0);
    g.addColorStop(0,dark);
    g.addColorStop(.42,light);
    g.addColorStop(.54,light);
    g.addColorStop(1,dark);
    c.beginPath();
    c.moveTo(0,1);
    c.bezierCurveTo(-width,-length*.24,-width*.93,-length*.75,0,-length);
    c.bezierCurveTo(width*.97,-length*.75,width,-length*.26,0,1);
    c.fillStyle=g;
    c.fill();
    c.strokeStyle='#133f3570';
    c.lineWidth=.55;
    c.stroke();
    line(c,0,0,0,-length*.91,'#d8eb8e70',.65);
    if (length>12) {
      for (const f of [.24,.38,.54,.69,.83]) {
        const y=-length*f, vein=width*Math.sin(Math.PI*f);
        line(c,-vein*.66,y-length*.10,0,y+.6,'#e0ed9b58',.51);
        line(c,vein*.62,y-length*.10,0,y+.6,'#d8eb8e5e',.51);
      }
      line(c,-width*.34,-length*.29,-width*.45,-length*.52,'#fdffcb44',.6);
    }
    c.restore();
  }

  function blossom(c,x,y,r,angle,color,light) {
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    const g=c.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,color);
    g.addColorStop(.67,light);
    g.addColorStop(1,color);
    for (let i=0;i<5;i++) {
      c.beginPath();
      c.moveTo(0,1);
      c.quadraticCurveTo(-r*.71,-r*.58,-r*.16,-r*.92);
      c.quadraticCurveTo(r*.45,-r*1.14,r*.40,-r*.44);
      c.quadraticCurveTo(r*.35,-r*.27,0,1);
      c.fillStyle=g;
      c.fill();
      c.strokeStyle='#70344895';
      c.lineWidth=.5;
      c.stroke();
      line(c,0,-r*.18,-r*.12,-r*.58,'#ffecce75',.45);
      c.rotate(tau/5);
    }
    disc(c,0,0,r*.22,'#ffc275','#925339',.65);
    disc(c,-r*.08,-r*.06,r*.08,'#fff1c8');
    c.restore();
  }

  function fabric(c,x,y,w,h,colors,rand,pattern) {
    const [base,stripe,thread]=colors;
    rounded(c,x,y,w,h,1.1,shade(c,x,y,w,h,[base,stripe,base]),'#3f2a30',.95);
    // 纹样和锁边都在同一块矩形里，四边没有垂下的布帘。
    for (const u of [x+2.2,x+w-2.2]) {
      line(c,u,y+1,u,y+h-1,thread,1.1);
      for (let v=y+2;v<y+h-1;v+=2.5) line(c,u-.6,v,u+.6,v,base,.52);
    }
    const mid=x+w/2;
    if (pattern%2) {
      for (let v=y+7;v<y+h-4;v+=10) {
        const dx=Math.min(w*.28,4.7);
        poly(c,[[mid-dx,v],[mid,v-4],[mid+dx,v],[mid,v+4]],base,thread,.8);
        disc(c,mid,v,1.2,thread);
      }
    } else {
      for (const d of [-.21,0,.21]) {
        const u=mid+w*d;
        line(c,u,y+.6,u,y+h-.6,d?base:thread,d?2:1.5);
      }
      for (let v=y+8;v<y+h-4;v+=9) {
        line(c,x+1,v,x+w-1,v,thread,1.2);
        line(c,x+1,v+1.3,x+w-1,v+1.3,'#502a2757',.65);
      }
    }
    for (let i=0;i<w*h*.15;i++) {
      const u=x+.7+rand()*(w-2.2),v=y+.7+rand()*(h-1.8);
      line(c,u,v,u+.75,v,i%3?'#fff4d945':'#33284060',.54);
    }
    for (const v of [y+1.4,y+h-1.4]) line(c,x+1,v,x+w-1,v,thread,.72);
  }

  function basket(c,x,y,r,skein=false) {
    disc(c,x,y,r,'#c48949','#523329',1);
    disc(c,x,y,r-1.9,'#825031','#f5ce85',.95);
    for (let d=1;d<r-2;d+=1.75) disc(c,x,y,d,null,'#e4ac62',.92);
    for (let i=0;i<24;i++) {
      const a=i*tau/24, u=Math.cos(a),v=Math.sin(a);
      line(c,x+(r-2)*u,y+(r-2)*v,x+(r-.5)*u,y+(r-.5)*v,'#7f563b',.85);
    }
    if (!skein) return;
    for (const [u,v,col] of [[-.35,.14,'#439da1'],[.05,-.35,'#f4c878'],[.32,.25,'#d44d56']]) {
      const s=r*.34,a=x+u*r,b=y+v*r;
      disc(c,a,b,s,col,'#462a2e',.9);
      disc(c,a,b,s*.69,null,'#fff2c0a3',.65);
      disc(c,a,b,s*.27,'#543134','#ffdf9a',.55);
    }
  }

  function textiles(c,w,h,rand) {
    wood(c,0,0,w,h,rand);
    // 每个摊位只放一组编篮，宽度变化时增减成匹的折叠布。
    const r=Math.min(h*.214,w*.158),x=w-r-5, span=w-2*r-14;
    const n=Math.max(2,Math.round(span/21)), step=span/n;
    const start=Math.floor(rand()*4);
    for (let i=0;i<n;i++) {
      const u=5+i*step, v=i%2?8:5;
      fabric(c,u,v,step-1.6,h-13,fabrics[(start+i)%4],rand,i+start);
    }
    basket(c,x,h*.27,r);
    basket(c,x,h*.73,r,true);
  }

  function fruit(c,x,y,r,type,rand) {
    const [light,mid,dark]=fruitColors[type];
    const angle=rand()*tau;
    const g=c.createRadialGradient(x-r*.29,y-r*.38,0,x,y,r*1.06);
    g.addColorStop(0,light);
    g.addColorStop(.56,mid);
    g.addColorStop(1,dark);
    disc(c,x,y,r,g,dark,.42);
    disc(c,x-r*.31,y-r*.42,r*.155,'#fff9d596');
    // 从正上方看见果蒂和叶脉。只有果蒂方向变化，果子的投影保持圆形。
    if (type===2) {
      for (let i=0;i<5;i++) {
        const a=angle+i*tau/5;
        line(c,x,y,x+r*.5*Math.cos(a),y+r*.5*Math.sin(a),'#345932',.92);
      }
    } else if (rand()<.28) {
      leaf(c,x,y,r*.91,r*.29,angle,'#30603a','#a2be57');
    }
    disc(c,x,y,r*.125,type===2 ? '#9fb349':dark);
  }

  function tray(c,x,y,w,h,type,rand) {
    const greens=type===3;
    rounded(c,x,y,w,h,1,greens?'#243c33':'#55322b','#e8c082',1.1);
    c.save();
    c.beginPath();
    c.rect(x+.6,y+.6,w-1.2,h-1.2);
    c.clip();
    const cols=Math.max(2,Math.round(w/(greens?7.5:10.7)));
    const rows=Math.max(2,Math.round(h/10.8));
    const dx=(w-2)/cols, dy=(h-2)/rows, d=Math.min(dx,dy);
    for (let row=0;row<rows;row++) {
      for (let col=0;col<cols;col++) {
        const u=x+1+(col+.5+(row%2 ? .085:-.085)+(rand()-.5)*.17)*dx;
        const v=y+1+(row+.5+(rand()-.5)*.19)*dy;
        if (greens) {
          const turn=rand()*tau;
          for (let i=0;i<6;i++) {
            leaf(c,u,v,d*(.65+rand()*.27),d*.36,turn+i*tau/6,'#255330',i%2?'#bace60':'#79ae42');
          }
          disc(c,u,v,d*.16,'#d7dd73');
        } else {
          fruit(c,u,v,d*(.47+rand()*.09),type,rand);
        }
      }
    }
    c.restore();
  }

  function produce(c,w,h,rand) {
    wood(c,0,0,w,h,rand);
    const mid=h/2;
    tray(c,4,4,w-8,mid-5.3,rand()<.6?0:1,rand);
    tray(c,4,mid+1.3,w/2-5.3,mid-5.3,2,rand);
    tray(c,w/2+1.3,mid+1.3,w/2-5.3,mid-5.3,3,rand);
    for (const [u,v] of [[2,2],[w-2,2],[w-2,h-2],[2,h-2]]) {
      rounded(c,u-1.8,v-1.8,3.6,3.6,.4,'#bf8350','#54372b',.6);
      disc(c,u,v,.79,'#fcd483','#543b33',.45);
    }
  }

  // 盆缘和土面为同心圆。花叶沿各个方向生长，不给盆的南侧额外画外壁。
  function pot(c,x,y,r,rand,mode) {
    const flowers=mode==='flowers',fruiting=mode==='citrus';
    const spin=rand()*tau, angle=Math.PI*(3-Math.sqrt(5));
    const rim=flowers||fruiting?'#cb794d':'#e6d5b0';
    disc(c,x,y,r,rim,'#543834',1.35);
    disc(c,x,y,r*.94,null,'#ffdb90',.95);
    disc(c,x,y,r*.84,'#46302b','#754737',1.1);
    for (let i=0;i<24;i++) {
      const a=i*tau/24;
      disc(c,x+r*.896*Math.cos(a),y+r*.896*Math.sin(a),.48,'#fff4bc');
    }
    const count=fruiting?12:flowers?45:21;
    for (let i=0;i<count;i++) {
      const a=spin+i*angle, f=1-i/count, distance=r*f*(.24+rand()*.2);
      const length=r*(.29+rand()*.26+.24*f);
      const k=1+Math.floor(rand()*(f>.68?3:4));
      leaf(c,x+Math.sin(a)*distance,y-Math.cos(a)*distance,length,
        length*(flowers ? .34:.44),a,greens[k-1],greens[k]);
    }
    if (flowers) {
      const tones=[['#8e1e58','#d84a78'],['#b32568','#fa69a2'],['#db467c','#ffb39b']];
      for (let i=0;i<14;i++) {
        const a=spin+i*angle,d=r*(.11+.58*Math.sqrt(i/14));
        const u=x+Math.sin(a)*d,v=y-Math.cos(a)*d;
        const size=r*(.112+rand()*.104);
        blossom(c,u,v,size,a,...tones[Math.floor(rand()*tones.length)]);
        if (i%3===0) blossom(c,u+size,v-size*.6,size*.56,a,...tones[1]);
      }
    } else if (fruiting) {
      for (let i=0;i<4;i++) {
        const a=spin+i*tau/4;
        const u=x+Math.cos(a)*r*.44,v=y+Math.sin(a)*r*.44;
        disc(c,u,v,r*.17,'#f59824','#82461e',.65);
        disc(c,u-r*.05,v-r*.05,r*.07,'#ffe585');
      }
      blossom(c,x,y,r*.26,spin,'#dbcf92','#fff5dc');
    }
  }

  function planter(c,w,h,rand,mode) {
    // 方形铺砖占满碰撞范围，四角的嵌花等距分布，保留圆盆的轮廓。
    rounded(c,1,1,w-2,h-2,3,'#d6c39b','#46363c',1.45);
    rounded(c,3,3,w-6,h-6,1.8,null,'#fff2cc',1.1);
    if (mode==='citrus') {
      for (const i of [1,3]) for (const j of [1,3]) {
        pot(c,w*i/4,h*j/4,Math.min(w,h)*.218,rand,mode);
      }
    } else {
      for (const u of [6,w-6]) for (const v of [6,h-6]) {
        poly(c,[[u-3,v],[u,v-3],[u+3,v],[u,v+3]],'#1f7872','#94613e',.65);
      }
      pot(c,w/2,h/2,Math.min(w,h)*.455,rand,mode);
    }
  }

  function pond(c,w,h,rand) {
    const x=w/2,y=h/2,r=Math.min(w,h)/2-1.8;
    disc(c,x,y,r+1,'#b6a387','#544c49',1.4);
    disc(c,x,y,r-1,'#f3dfb1','#fff0ce',1.2);
    for (let i=0;i<16;i++) {
      const a=tau*i/16,dx=Math.cos(a),dy=Math.sin(a);
      line(c,x+dx*(r-6),y+dy*(r-6),x+dx*r,y+dy*r,'#90775e',.95);
    }
    disc(c,x,y,r-5,'#295c61','#947f63',1.2);
    c.save();
    c.beginPath();
    c.arc(x,y,r-7,0,tau);
    c.clip();
    c.fillStyle=shade(c,0,0,w,h,['#247484','#79b5a6','#1f8897','#25596d']);
    c.fillRect(0,0,w,h);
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
    for (const [u,v,a,bloom] of [[.30,.32,1,true],[.27,.61,5,false],[.66,.30,2,false],[.71,.66,3,true]]) {
      const s=r*.14,p=w*u,q=h*v;
      disc(c,p,q,s,'#80ab56','#335d53',.65);
      poly(c,[[p,q],[p+s*Math.cos(a),q+s*Math.sin(a)],[p+s*Math.cos(a+.4),q+s*Math.sin(a+.4)]],'#378c8b');
      if (bloom) blossom(c,p+s*.68,q-s*.72,s*.82,a,'#ca708d','#fbd4c6');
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

  function radioRack(c,w,h) {
    panel(c,0,0,w,h,'iron');
    const pitch=(w-8)/3;
    for (let i=0;i<3;i++) {
      const x=4+i*pitch;
      rounded(c,x,4,pitch-2,h-8,2,'#263949',ink,1.5);
      for (let y=10;y<h-19;y+=4) {
        line(c,x+4,y,x+pitch-6,y,'#101c2c',2.5);
        line(c,x+4,y-1,x+pitch-6,y-1,'#688694',1);
      }
      for (let j=0;j<4;j++) disc(c,x+6+j*5,h-11,1.6,j===i?'#ffb349':'#64f4d6');
      line(c,x+pitch-9,h-11,x+pitch-5,h-11,'#b6c4c7',2);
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

  function fan(c,x,y,r) {
    const band='#ecb75f';
    disc(c,x,y,r,band,ink,1.5);
    disc(c,x,y,r-2,'#17283a','#55687a',1);
    c.save();
    c.translate(x,y);
    for (let i=0;i<7;i++) {
      c.beginPath();
      c.moveTo(1,-r*.12);
      c.bezierCurveTo(r*.14,-r*.52,r*.52,-r*.98,r*.58,-r*.64);
      c.bezierCurveTo(r*.70,-r*.47,r*.58,-r*.16,r*.14,r*.16);
      c.closePath();
      c.fillStyle=shade(c,0,-r*.65,r*.65,r*.72,[band,'#637c96','#314760']);
      c.fill();
      c.strokeStyle='#233147';
      c.lineWidth=.7;
      c.stroke();
      c.rotate(tau/7);
    }
    for (const f of [.57,.73,.88]) disc(c,0,0,r*f,null,'#a4b3bb82',.65);
    disc(c,0,0,r*.21,band,ink,1);
    disc(c,0,0,r*.09,'#5f737d');
    c.restore();
  }

  function turbine(c,w,h) {
    panel(c,0,0,w,h,'cobalt');
    const r=Math.min(23,w*.24);
    fan(c,w/2,h/2,r);
    for (const x of [8,w-8]) {
      line(c,x,12,x,h-12,ink,6.5);
      line(c,x,12,x,h-12,'#da7845',4.5);
      line(c,x-1,13,x-1,h-13,'#ffd292',.9);
      for (const y of [12,h/2,h-12]) rounded(c,x-3.6,y-2,7.2,4,1,'#b58a62',ink,.8);
    }
    bolts(c,5,5,w-10,h-10);
  }

  // 沿用房间里物品的编号。6、7 是地板嵌花，仍由建筑层绘制。
  const tops={
    0:produce,1:textiles,2:desk,3:archive,4:column,5:clock,
    8:(c,w,h,rand)=>planter(c,w,h,rand,'leaves'),
    9:(c,w,h,rand)=>planter(c,w,h,rand,'flowers'),
    10:(c,w,h,rand)=>planter(c,w,h,rand,'citrus'),
    11:pond,12:tools,13:consolePanel,14:pallet,15:turbine,16:radioRack
  };

  const alongCounter=new Set([produce,textiles,desk,archive,tools,consolePanel,pallet,radioRack]);

  function draw(c,[x,y,w,h,id,facing=0]) {
    const render=tops[id];
    if (!render) throw Error('缺少室内物品顶面 '+id);
    // 短边固定为 64 份。窄长台面可在平面内转向，横纵方向始终保持同一倍率。
    const turn=h>w && alongCounter.has(render);
    const k=Math.min(w,h)/64;
    const a=(turn?h:w)/k, b=(turn?w:h)/k;
    // 静态细节只跟随物品位置，重绘不会消耗对局随机数。
    let seed=Math.imul(x,3677)+y*7817+id;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    c.save();
    // 贴地阴影与顶面同心。靠墙的物品由室内轮廓裁切，避免影子漏到街道。
    for (const r of [2,1]) {
      c.beginPath();
      if (render===column || render===pond) c.arc(x+w/2,y+h/2,Math.min(w,h)/2+r,0,tau);
      else c.roundRect(x-r,y-r,w+2*r,h+2*r,r+1);
      c.fillStyle='#211e3520';
      c.fill();
    }
    c.translate(x+w/2,y+h/2);
    // 南墙的操作台朝向室内，键盘靠近操作员一侧。
    if (turn || facing) c.rotate((turn?Math.PI/2:0)+facing);
    c.scale(k,k);
    c.translate(-a/2,-b/2);
    c.beginPath();
    c.rect(0,0,a,b);
    c.clip();
    render(c,a,b,rand);
    c.restore();
  }

  globalThis.Fixtures={draw,fan};
})();
