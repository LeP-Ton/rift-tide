'use strict';

(() => {
  const {disc,line,poly,texture,tau}=Paint;
  const goldenAngle=Math.PI*(3-Math.sqrt(5));
  const greens=['#144539','#2c693d','#45894b','#80ae4e','#b6ca58'];
  const pinks=['#a93562','#d34c7e','#ea78a1','#f59ab8'];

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

  function foliage(c,x,y,r,kind,rand) {
    const flowers=kind==='flowers', citrus=kind==='citrus';
    const n=flowers?33:26, spin=rand()*tau;
    for (let i=0;i<n;i++) {
      const angle=spin+i*goldenAngle;
      const outer=(1-i/n), d=r*(.02+rand()*.42)*outer;
      const length=r*(.34+rand()*.39)*(.72+.37*outer);
      const color=1+Math.floor(rand()*(outer>.65?3:4));
      leaf(c,x+Math.sin(angle)*d,y-Math.cos(angle)*d,length,length*(flowers?.34:.40),angle,greens[color-1],greens[color]);
    }
    if (flowers) {
      for (let i=0;i<19;i++) {
        const a=spin+i*goldenAngle, d=r*(.18+.61*Math.sqrt(i/19));
        const color=Math.floor(rand()*pinks.length);
        blossom(c,x+Math.cos(a)*d,y+Math.sin(a)*d,r*(.105+rand()*.16),a,pinks[color],pinks[Math.min(color+1,3)]);
      }
    }
    if (citrus) {
      for (let i=0;i<4;i++) {
        const a=spin+i*tau/4;
        const u=x+Math.cos(a)*r*.47, v=y+Math.sin(a)*r*.47;
        disc(c,u,v,r*.16,'#db7b24','#865321',.7);
        disc(c,u-r*.035,v-r*.04,r*.06,'#ffc965');
      }
      blossom(c,x,y,r*.32,spin,'#dbcf92','#fff5dc');
    }
  }

  function oak(c,rand) {
    const shape=[];
    for (let i=0;i<40;i++) {
      const a=i*tau/40,r=42+rand()*5;
      shape.push([Math.cos(a)*r,Math.sin(a)*r]);
    }
    poly(c,shape,'#244a3c','#233c34',.85);
    // 小叶冠沿枝条成团，留出树冠外缘的明暗缺口。
    for (let i=0;i<24;i++) {
      const a=i*goldenAngle, d=34*Math.sqrt(1-i/25);
      const x=Math.cos(a)*d, y=Math.sin(a)*d;
      const r=8+rand()*9;
      const palette=y<1 && i%4?'#a6c358':'#729940';
      const g=c.createRadialGradient(x-r*.18,y-r*.25,0,x,y,r);
      g.addColorStop(0,palette);
      g.addColorStop(.65,'#557e40');
      g.addColorStop(1,'#2a5941');
      for (let j=0;j<18;j++) {
        const t=j*goldenAngle, p=r*Math.sqrt(j/18)*.79;
        const u=x+Math.cos(t)*p,v=y+Math.sin(t)*p;
        disc(c,u,v,1.9+rand()*2.6,g);
        const k=i%3?3:4;
        leaf(c,u,v,1.8+rand()*3.5,1.4,t,greens[k-2],greens[k]);
      }
    }
  }
  function palm(c,rand) {
    for (let i=0;i<9;i++) {
      c.save();
      c.rotate(i*tau/9+rand()*.27);
      const length=37+rand()*12, curve=6+rand()*10;
      const shade=i%3;
      for (let j=20;j>=0;j--) {
        const t=.08+j*.043, x=t*t*curve, y=-length*t;
        const size=(.58*Math.sin(Math.PI*t)+.29*(1-t))*22;
        for (const side of [-1,1]) {
          leaf(c,x,y,size*(.87+rand()*.24),size*.21,side*(.70+.69*t)+.48*t,greens[shade],greens[shade+2]);
        }
      }
      c.beginPath();
      c.moveTo(0,0);
      c.quadraticCurveTo(0,-length*.53,curve,-length);
      c.strokeStyle='#bace65b0';
      c.lineWidth=.68;
      c.stroke();
      c.restore();
    }
    disc(c,0,0,3.3,'#b3a65f','#536038',1.45);
    disc(c,1,-1,1.1,'#e8d68a');
  }

  function draw(c,kind,x,y,size,angle=0,seed=1) {
    const rand=texture(seed);
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    c.scale(size/100,size/100);
    if (kind==='palm') palm(c,rand);
    else if (kind==='oak') oak(c,rand);
    else foliage(c,0,0,48,kind,rand);
    c.restore();
  }

  globalThis.Plants={draw,foliage,leaf,blossom};
})();
