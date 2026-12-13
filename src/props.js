'use strict';

(() => {
  const {disc,line,poly,texture,tau}=Paint;
  const ink='#192637';
  const ochre='#e8a553';
  const palettes={
    brown:['#eabb78','#a76b42','#794731','#ffe0a1'],
    iron:['#92a8bd','#566b85','#283952','#c4d6e3'],
    cobalt:['#527ca4','#314e77','#203354','#88bfdf']
  };

  function rect(c,x,y,w,h,color) {
    c.fillStyle=color;
    c.fillRect(x,y,w,h);
  }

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
      rect(c,x+4,v,w-8,d-.65,colors[i%colors.length]);
      line(c,x+4,v+1,x+w-4,v+1,'#ffe1a66a',.7);
      for (let j=0;j<4;j++) {
        const l=x+5+rand()*(w-15), t=v+2+rand()*(d-3);
        const length=Math.min(7+rand()*17,x+w-4-l);
        line(c,l,t,l+length,t+rand()-.5,j%2?'#f9ca9157':'#6f4c395e',.6);
      }
    }
    bolts(c,x+3.8,y+3.8,w-7.6,h-7.6,1.25,'#eac38c');
  }

  // 只在平面内平移和旋转。短边统一换算为 64 份，长边直接决定台面或壳体的开间。
  function place(c,x,y,w,h,render,angle=0,along=false) {
    const k=Math.min(w,h)/64;
    const turn=along && h>w;
    const a=(turn?h:w)/k, b=(turn?w:h)/k;
    const rand=texture(Math.imul(Math.round(x*8),3677)+Math.round(y*8)*7817);
    c.save();
    c.translate(x+w/2,y+h/2);
    c.rotate(angle+(turn?Math.PI/2:0));
    c.scale(k,k);
    c.translate(-a/2,-b/2);
    c.beginPath();
    c.rect(0,0,a,b);
    c.clip();
    render(c,a,b,rand);
    c.restore();
  }

  function crate(c,w,h,rand) {
    wood(c,0,0,w,h,rand);
    for (const [y,v] of [[8,h-8],[h-8,8]]) {
      line(c,8,y,w-8,v,'#633d2d',8);
      line(c,8,y,w-8,v,'#c28b54',6.1);
      line(c,8,y-1,w-8,v-1,'#ffdda37b',.8);
    }
    for (const x of [2,w-12]) for (const y of [2,h-12]) {
      rounded(c,x,y,10,10,2,'#59718a',ink,1);
      bolts(c,x+2.5,y+2.5,5,5,.85);
    }
  }

  function caseLid(c,w,h) {
    panel(c,0,0,w,h,'cobalt');
    for (const [y,v] of [[10,h-10],[h-10,10]]) {
      line(c,10,y,w-10,v,'#192d48',10);
      line(c,10,y,w-10,v,'#5c78a0',7);
      line(c,10,y-1,w-10,v-1,'#9bb0cb',1);
    }
    rounded(c,w/2-7,h/2-7,14,14,2,'#93a8bd',ink,2);
    bolts(c,w/2-4,h/2-4,8,8,.9);
    for (const x of [2,w-13]) for (const y of [2,h-13]) {
      rounded(c,x,y,11,11,2,ochre,ink,1.1);
      bolts(c,x+3,y+3,5,5,1,'#fce0a1');
    }
  }

  function cargo(c,w,h) {
    panel(c,0,0,w,h);
    for (let i=0;i<2;i++) {
      for (let j=0;j<2;j++) {
        const x=3+i*(w-6)/2,y=3+j*(h-6)/2;
        panel(c,x,y,(w-6)/2,(h-6)/2,(i+j)%2?'iron':'cobalt');
      }
    }
    for (const x of [w*.27,w*.73]) {
      rect(c,x-2.8,0,5.6,h,'#7c492f');
      rect(c,x-2,1,4,h-2,'#eb9855');
      for (const y of [h*.28,h*.72]) {
        rounded(c,x-3.7,y-4.4,7.4,8.8,1,'#c4d4e0',ink,.9);
        rect(c,x-2.05,y-2.9,4.1,5.8,'#cb8249');
      }
    }
  }

  function fan(c,x,y,r,brass=false) {
    const band=brass?'#ecb75f':'#c1d0d3';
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

  function fanHousing(c,w,h) {
    panel(c,0,0,w,h);
    fan(c,w/2,h/2,Math.min(w,h)/2-6);
    bolts(c,6,6,w-12,h-12,1.7);
  }

  function grille(c,x,y,w,h) {
    const n=Math.max(3,Math.round(h/7));
    panel(c,x,y,w,h);
    rounded(c,x+5,y+5,w-10,h-10,1,'#192637','#b5c4d3',1);
    for (let i=1;i<n;i++) {
      const v=y+5+i*(h-10)/n;
      line(c,x+6,v,x+w-6,v,'#8396ad',2.1);
      line(c,x+6,v+1.45,x+w-6,v+1.45,'#192335',.95);
    }
    bolts(c,x+3.7,y+3.7,w-7.4,h-7.4,1.2);
  }

  function turbine(c,w,h) {
    panel(c,0,0,w,h,'cobalt');
    const r=Math.min(23,w*.24);
    fan(c,w/2,h/2,r,true);
    for (const x of [8,w-8]) {
      line(c,x,12,x,h-12,ink,6.5);
      line(c,x,12,x,h-12,'#da7845',4.5);
      line(c,x-1,13,x-1,h-13,'#ffd292',.9);
      for (const y of [12,h/2,h-12]) rounded(c,x-3.6,y-2,7.2,4,1,'#b58a62',ink,.8);
    }
    bolts(c,5,5,w-10,h-10);
  }

  function hatch(c,w,h) {
    panel(c,0,0,w,h,'cobalt');
    rounded(c,7,7,w-14,h-14,5,'#53687e','#a7b5c4',1.4);
    for (const [a,b,u,v] of [
      [11,11,w/2-8,h/2-8],[w-11,11,w/2+8,h/2-8],
      [11,h-11,w/2-8,h/2+8],[w-11,h-11,w/2+8,h/2+8]
    ]) line(c,a,b,u,v,'#8097af',2);
    rounded(c,w/2-10,h/2-3,20,6,1.7,'#283e57','#b5c8d5',1.3);
    bolts(c,5.5,5.5,w-11,h-11,1.15);
  }

  function chimney(c,w,h) {
    panel(c,0,0,w,h,'brown');
    const x=w/2,y=h/2;
    disc(c,x,y,22,'#d69f73','#774a33',2);
    disc(c,x,y,17,'#533830','#ffe2b8',1.5);
    disc(c,x,y,13,'#221a23');
    bolts(c,7,7,w-14,h-14,1.6,'#e9ceb0');
  }

  function skylight(c,w,h) {
    panel(c,0,0,w,h,'brown');
    rounded(c,5,5,w-10,h-10,2,shade(c,0,0,w,h,['#27728d','#5ebcc5','#1d597e']),ink,1.6);
    const n=Math.round(w/26);
    for (let i=0;i<n;i++) {
      const d=(w-10)/n, x=5+i*d;
      poly(c,[[x+1,h-6],[x+d*.64,6],[x+d*.92,6],[x+d*.41,h-6]],'#ddfff67a');
      line(c,x,5,x,h-5,'#ca9856',2.1);
    }
    rounded(c,5,5,w-10,h-10,2,null,'#efc779',1.8);
  }

  function umbrella(c,w,h,yellow=false) {
    const r=Math.min(w,h)/2-1.25;
    c.save();
    c.translate(w/2,h/2);
    const colors=yellow?['#dc9a35','#fff1cb']:['#bd4d3d','#fff2c1'];
    for (let i=0;i<12;i++) {
      const points=[[0,0],[r*.966,-r*.259],[r,0],[r*.966,r*.259]];
      poly(c,points,shade(c,0,-r,2*r,2*r,[colors[i%2],'#8e5640']),'#a04935',.65);
      poly(c,[points[0],points[2],points[3]],'#642f402e');
      line(c,1,0,r-1,0,'#ffecb882',.6);
      c.rotate(tau/12);
    }
    disc(c,0,0,r*.103,'#f5c570','#9b6441',1.5);
    disc(c,0,0,r*.038,'#fff1cd');
    c.restore();
  }

  function compass(c,w,h) {
    const x=w/2,y=h/2,r=Math.min(w,h)/2-1;
    disc(c,x,y,r,'#bdab94','#3e4250',1.4);
    disc(c,x,y,r-3,'#2c6a70','#ffe9ad',2);
    disc(c,x,y,r-8,null,'#c9a15e',1);
    c.save();
    c.translate(x,y);
    for (let i=0;i<8;i++) {
      const d=(i%2?.62:.85)*r;
      poly(c,[[0,-d],[d*.19,0],[0,d*.14],[-d*.19,0]],'#efc66b','#51443d',.8);
      poly(c,[[0,-d],[d*.19,0],[0,d*.14]],'#a97440');
      c.rotate(tau/8);
    }
    disc(c,0,0,2.7,'#ffebad','#8c683d');
    c.restore();
  }

  function wheel(c,w,h) {
    const x=w/2,y=h/2,r=Math.min(w,h)/2-1.5;
    c.save();
    c.translate(x,y);
    for (let i=0;i<8;i++) {
      line(c,0,0,0,-r,'#483025',4.8);
      line(c,0,0,0,-r,'#ac6d3f',3.2);
      line(c,-.8,-4,-.8,-r,'#f0bb75',.9);
      disc(c,0,-r+1.5,2.1,'#b17b4a','#553a2c',.7);
      c.rotate(tau/8);
    }
    disc(c,0,0,r*.735,null,'#573923',6.3);
    disc(c,0,0,r*.735,null,'#aa7140',4.4);
    disc(c,0,0,r*.755,null,'#eac083',.8);
    for (let i=0;i<8;i++) {
      disc(c,0,-r*.735,1.38,'#fbd492','#69472e',.55);
      c.rotate(tau/8);
    }
    disc(c,0,0,r*.225,'#c69254','#554031',1.1);
    disc(c,0,0,r*.157,null,'#f2c274',.85);
    c.restore();
  }

  function crane(c,w,h) {
    const x=w*.26,y=h/2, r=Math.min(w*.24,h*.37);
    panel(c,x-r,y-r,r*2,r*2);
    bolts(c,x-r+5,y-r+5,r*2-10,r*2-10,1.1);
    disc(c,x,y,r*.80,'#344b63','#a6a7a1',1.65);
    disc(c,x,y,r*.56,null,'#e2aa57',2);
    const tip=w-6;
    poly(c,[[x-3,y-8],[tip,y-4],[tip,y+4],[x-3,y+8]],'#976137',ink,1.45);
    for (let i=0;i<8;i++) {
      const a=x+i*(tip-x)/8,b=x+(i+1)*(tip-x)/8;
      line(c,a,y+(i%2?5:-5),b,y+(i%2?-5:5),'#ffd07a',1.45);
    }
    for (const side of [-1,1]) line(c,x,y+side*8,tip,y+side*4,'#ffd164',1.7);
    panel(c,x-8,y-11,16,22,'brown');
    disc(c,tip,y,3.2,'#ffd27c',ink,1.3);
  }

  function rock(c,w,h,rand) {
    const x=w/2,y=h/2;
    const rim=Array.from({length:10},(_,i)=>{
      const a=(i+rand()*.23)*tau/10,r=.38+rand()*.11;
      return [x+Math.cos(a)*r*w,y+Math.sin(a)*r*h];
    });
    const west=[.28*w,.48*h], crest=[.53*w,.31*h], east=[.77*w,.47*h], toe=[.49*w,.67*h];
    const faces=[
      [rim[0],rim[9],crest,east],
      [rim[9],rim[8],rim[7],crest],
      [rim[7],rim[6],rim[5],west,crest],
      [rim[5],rim[4],rim[3],toe,west],
      [rim[3],rim[2],rim[1],east,toe],
      [rim[1],rim[0],east],
      [west,toe,east,crest]
    ];
    const colors=['#a6aca8','#d6d1b8','#bebdba','#899596','#a5a7a2','#a6aca8','#c0bcab'];
    c.save();
    poly(c,rim,'#9b9f9d','#4f5f65',1.12);
    c.clip();
    for (const [i,face] of faces.entries()) poly(c,face,colors[i],'#5f72775e',.63);
    for (let i=0;i<460;i++) {
      const u=rand()*w,v=rand()*h, d=.28+rand()*.75;
      disc(c,u,v,d,i%3?'#f0eadc38':'#544f5a36');
    }
    for (let i=0;i<33;i++) {
      const u=rand()*w,v=rand()*h, d=1+rand()*6;
      line(c,u,v,u+d,v-d*(.13+rand()*.63),i%3?'#f7edd353':'#5d686c72',.62);
    }
    const [a,b]=rim[4];
    for (let i=0;i<72;i++) {
      const u=a+(x-a)*(.16+rand()*.52)+(rand()-.5)*17;
      const v=b+(y-b)*(.13+rand()*.44)+(rand()-.5)*15;
      disc(c,u,v,.44+rand()*1.85,i%4?'#769358a6':'#a5b470ab');
    }
    c.restore();
  }
  function boat(c,w,h) {
    const x=w/2;
    c.beginPath();
    c.moveTo(x,1);
    c.bezierCurveTo(w*.81,h*.12,w-1,h*.34,w-3,h*.59);
    c.quadraticCurveTo(w-5,h*.82,w*.72,h-3);
    c.quadraticCurveTo(x,h-1,w*.28,h-3);
    c.quadraticCurveTo(5,h*.82,3,h*.59);
    c.bezierCurveTo(1,h*.34,w*.19,h*.12,x,1);
    c.closePath();
    c.fillStyle='#fff1c6';
    c.fill();
    c.lineWidth=1.75;
    c.strokeStyle='#234459';
    c.stroke();
    c.save();
    c.clip();
    rect(c,6,0,w-12,h,'#a8764b');
    for (let u=7;u<w-6;u+=5) line(c,u,0,u,h,'#ffe2a273',1.1);
    for (const y of [h*.27,h*.76,h*.88]) {
      rounded(c,3,y,w-6,6.5,1.7,'#d5a56d','#614b47',1);
    }
    rounded(c,4,h*.36,w-8,h*.29,4,'#245c7d','#1e3548',1.3);
    for (let u=7;u<w-6;u+=8) rect(c,u,h*.37,3.5,h*.27,'#f7e5b0');
    for (const y of [h*.36,h*.65]) line(c,4,y,w-4,y,'#fff2ce',1.2);
    disc(c,x,h*.14,3.4,'#d8cbb0','#63553f',1.1);
    disc(c,x,h*.94,1.9,'#f0c797','#62473d',.75);
    c.restore();
  }

  function draw(c,kind,x,y,w,h=w,angle=0) {
    const render=pieces[kind];
    if (!render) throw Error('未知俯视道具 '+kind);
    place(c,x,y,w,h,render,angle);
  }

  const pieces={
    crate,steelCrate:caseLid,cargo,fan:fanHousing,turbine,hatch,chimney,skylight,compass,wheel,crane,boat,rock,
    vent:(c,w,h)=>grille(c,0,0,w,h),
    parasol:(c,w,h)=>umbrella(c,w,h),
    sunshade:(c,w,h)=>umbrella(c,w,h,true)
  };

  globalThis.Props={draw,place,rect,rounded,shade,bolts,panel,wood,fan};
})();
