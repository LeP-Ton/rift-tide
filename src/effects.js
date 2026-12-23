'use strict';

(() => {
  const { sin,cos,PI }=Math;
  const { tau,ink,disc,poly,line,colors,dark,relay }=Paint;
  function arc(c,x,y,r,start,sweep,color,width) {
    c.beginPath();
    c.arc(x,y,r,start,start+sweep);
    c.strokeStyle=color;
    c.lineWidth=width;
    c.stroke();
  }
  function burst(c,x,y,r,tint,seed=0) {
    for (let i=0;i<9;i++) {
      const angle=seed+i*2.4, dx=cos(angle),dy=sin(angle);
      const d=r*(i%2?.67:1);
      poly(c,[[x+dx*d*.45,y+dy*d*.45],[x+dx*d-dy*1.9,y+dy*d+dx*1.9],
        [x+dx*d*1.22,y+dy*d*1.22],[x+dx*d+dy*1.9,y+dy*d-dx*1.9]],i%3?tint:'#fff');
    }
  }
  function cloud(c,art,f,t) {
    c.save();
    c.translate(f.x,f.y);
    const r=f.radius, color=colors[f.team], remain=f.until-t;
    const alpha=Math.min(1,Math.max(.08,remain*2.4));
    c.globalAlpha=alpha;
    disc(c,4,7,r,'#31295150');
    disc(c,0,0,r,'#444876a8',dark[f.team],3);
    disc(c,0,0,r,null,color,1.8);
    art.draw(c,'mist',0,-r,-r,2*r);
    // 内外两股气流的角速度不同。中心的云块单独运动，外圈保持实际技能范围。
    for (let i=0;i<3;i++) {
      const a=i*tau/3+t*.55;
      const d=22+sin(t*1.7+i)*5;
      c.globalAlpha=alpha*.48;
      art.draw(c,'mist',0,cos(a)*d-36,sin(a)*d-36,72,72,a);
    }
    for (let i=0;i<24;i++) {
      const v=(i*.39+t*.76)%1, a=t*(i%2?.8:-.4)+i*2.4, d=37+v*38;
      c.globalAlpha=alpha*sin(v*PI);
      disc(c,d*cos(a),d*sin(a),.8+i%3*.46,'#effaff');
    }
    c.globalAlpha=alpha;
    for (let i=0;i<4;i++) {
      const a=t*.91+PI*i/2;
      arc(c,0,0,r-6,a,.68,'#e6f4ffdf',1.7);
      arc(c,0,0,r+2,a+.3,.36,color,2.3);
    }
    c.restore();
  }
  function shell(c,r,tint,t) {
    for (let i=0;i<6;i++) {
      const a=i*tau/6+t*.78;
      const points=[[r,a],[r,a+.94],[r*.79,a+.84],[r*.78,a+.12]].map(([d,v])=>[d*cos(v),d*sin(v)]);
      poly(c,points,tint+'46',tint,1.4);
      line(c,...points[0],...points[1],'#fff',1.1);
    }
  }
  function state(c,p,k,t) {
    const {unit:u,x,y}=p;
    if (!u.hp) return;
    c.save();
    c.translate(x,y);
    c.scale(k,k);
    const team=colors[u.team];
    if (u.marked>0) {
      for (let i=0;i<4;i++) {
        const a=i*PI/2+t*.6;
        arc(c,0,0,26,a,.57,dark[1-u.team],4);
        arc(c,0,0,26,a,.57,colors[1-u.team],2);
      }
    }
    if (u.haste>t) arc(c,0,0,22,3*t,2.4,'#ffda74',3);
    if (u.slowed>t) arc(c,0,0,24,0,PI,'#9cdcff',3);
    if (u.jam>t) arc(c,0,0,24,PI,PI,'#c992ff',3);
    if (u.guard>t) disc(c,0,0,32,'#ffdf762a','#ffe281',3);
    if (u.bond>t) arc(c,0,0,28,-PI/2,tau*(u.bond-t)/2.4,'#92ffbd',3);
    if (u.blind>t) disc(c,0,0,21,'#43135988','#c59afa',2);
    if (u.shield>40) shell(c,31,team,t);
    if (u.evade>0) {
      c.rotate(p.angle);
      for (let i=0;i<5;i++) {
        const w=2+i%3, dy=(i-2)*8;
        const d=33+(sin(i*3+17*t)+1)*14;
        poly(c,[[-3,dy-w],[-d,dy],[-18,dy+w]],i%2?'#fff':team);
      }
    }
    c.restore();
  }
  function skill(c,p,e,age,t,poses) {
    const tint=colors[p.unit.team], v=age/.94, a=1-(1-v)**3;
    c.globalAlpha=1-v;
    const {effect}=e;
    const {x,y}=poses[e.to] && !['shock','zone','scan'].includes(effect) ? poses[e.to] : e;
    if (e.to!==p.id && poses[e.to]?.unit.team===p.unit.team) {
      line(c,p.x,p.y,x,y,effect==='heal'?'#88ffb9':tint,2);
    }
    c.translate(x,y);
    if (e.slot===2) {
      arc(c,0,0,32+45*a,t,PI*2,'#ffdd87',3);
      burst(c,0,0,32+26*a,'#ffcf6b',e.id);
    }
    if (effect==='dash') {
      c.rotate(p.angle);
      for (const d of [-1,1]) for (let i=0;i<3;i++) {
        const dx=55*a-20*i;
        line(c,dx,0,dx-16,d*24,tint,4);
        line(c,dx,0,dx-16,d*24,'#fff',1.3);
      }
    } else if (effect==='shield') {
      shell(c,23+a*38,tint,t);
      disc(c,0,0,26+30*a,tint+'2a','#eafafe',1.8);
    } else if (effect==='scan') {
      const r=e.radius*(1-(1-v)**2);
      disc(c,0,0,r,tint+'17',tint,3);
      for (let i=0;i<8;i++) {
        arc(c,0,0,r*.93,t+i*PI/4,.46,'#fbfff9',2);
        line(c,r-5,0,r+6,0,tint,3);
        c.rotate(PI/4);
      }
    } else if (effect==='heal') {
      disc(c,0,0,25+a*26,'#66ff952b','#95ffb8',3);
      for (let i=0;i<6;i++) {
        const dx=sin(i*4+t*2)*29,dy=cos(i*4+t*2)*26-28*v;
        for (const [col,w] of [['#006557',6],['#c9ffdb',3.4]]) {
          line(c,dx-6,dy,dx+6,dy,col,w);
          line(c,dx,dy-6,dx,dy+6,col,w);
        }
      }
    } else if (effect==='shock') {
      burst(c,0,0,e.radius*a*.75,'#feba72',e.id);
      arc(c,0,0,e.radius*a,t,2*PI,tint,3);
    } else if (effect==='boost') {
      for (let j=0;j<3;j++) {
        const dy=14*j-42*a;
        line(c,-14,dy,0,dy-11,'#ffde79',3);
        line(c,14,dy,0,dy-11,'#ffde79',3);
      }
    } else {
      for (let i=0;i<3;i++) arc(c,0,0,20+64*a,t*3+i*tau/3,1.25,'#ecffff',3);
    }
  }
  function beam(c,p,q,e,age,k) {
    const team=colors[p.unit.team];
    const tx=q.x+(e.hit?0:cos(e.id)*31), ty=q.y+(e.hit?0:sin(e.id)*31);
    const dx=tx-p.x,dy=ty-p.y,d=Math.hypot(dx,dy)||1;
    const start=Actors.emission(p,k,e.time+age);
    const end=Math.max(0,d-(e.hit?14*k:0));
    const x=start.x, y=start.y, bx=p.x+dx*end/d,by=p.y+dy*end/d;
    c.globalAlpha=(1-age/.2)**1.4;
    line(c,x,y,bx,by,dark[p.unit.team]+'83',6);
    line(c,x,y,bx,by,team,3.6);
    line(c,x,y,bx,by,'#fffde4',1.6);
    burst(c,x,y,9,team,e.id);
    if (e.hit) {
      disc(c,bx,by,5+age*20,'#fff9be',team,2);
      burst(c,bx,by,13+age*88,'#ffdf77',e.id);
    }
  }
  function device(c,d,t) {
    const tint=colors[d.team];
    c.save();
    c.translate(d.x,d.y);
    if (d.kind==='curtain') {
      const x=d.ny*d.radius, y=-d.nx*d.radius;
      if (d.on) {
        line(c,-x,-y,x,y,'#1e303caa',24);
        line(c,-x,-y,x,y,'#86f0bc88',16);
      } else c.setLineDash([6,9]);
      line(c,-x,-y,x,y,tint,2.5);
      c.setLineDash([]);
      arc(c,0,0,16,-PI/2,tau*d.fuel/2,'#aaffcc',4);
    } else if (d.kind==='cover') {
      disc(c,0,0,d.radius,'#568290bb','#bcfff6',3);
      shell(c,d.radius,tint,t);
    } else if (d.kind==='probe') {
      // 绘制时间最多落后模拟一步，刚扫描时还没有到达下一圈的起点。
      const progress=League.clamp(1-(d.next-t)/.92,0,1);
      arc(c,0,0,12+progress*d.radius,t*3,1.4,tint+'a8',2);
    } else if (d.kind==='lure') {
      c.setLineDash([8,5]);
      disc(c,0,0,18,tint+'42',tint,3);
      c.setLineDash([]);
    } else if (d.kind==='anchor') {
      arc(c,0,0,17,t*4,4,'#ffe0a0',2);
    }
    poly(c,[[0,-12],[12,0],[0,12],[-12,0]],ink,tint,2);
    disc(c,0,0,4,d.kind==='anchor'?'#ffe0a0':tint);
    for (let i=0;i<d.hp;i++) line(c,i*7-8,17,i*7-3,17,'#fff',2);
    c.restore();
  }
  function warning(c,w,t) {
    c.save();
    c.translate(w.x,w.y);
    c.rotate(Math.atan2(w.dy,w.dx));
    const tint=colors[w.team], r=w.width, d=w.length;
    const k=Math.max(0,Math.min(1,(t-w.start)/(w.at-w.start)));
    c.setLineDash([8,6]);
    poly(c,[[0,-r],[d,-r],[d,r],[0,r]],tint+'21',tint,2);
    c.setLineDash([]);
    line(c,d*k,-r,d*k,r,'#fff1b5',4);
    for (let x=45;x<d;x+=62) {
      line(c,x-10,-8,x,0,tint,2);
      line(c,x-10,8,x,0,tint,2);
    }
    c.restore();
  }
  function draw(c,art,m,poses,k,t,eye) {
    for (const w of m.waves) warning(c,w,t);
    for (const f of m.zones) {
      if (m.human && f.team!==0 && (f.kind==='alarm' || f.kind==='frost') && !Player.known(m,f,true,eye)) continue;
      const ice=f.kind==='alarm' || f.kind==='frost';
      const tint=ice?'#9adfff':f.kind==='fire'?'#ff9649':'#bf86ff';
      c.save();
      c.globalAlpha=Math.min(1,Math.max(0,(f.until-t)*3));
      if (t<f.start) c.setLineDash([8,6]);
      disc(c,f.x,f.y,f.radius,tint+(t<f.start?'10':'24'),tint+'be',1.8);
      c.setLineDash([]);
      for (let i=0;i<6;i++) arc(c,f.x,f.y,f.radius-4,i*PI/3+t*.36,.28,colors[f.team],3);
      disc(c,f.x,f.y,7,colors[f.team],ink,2);
      c.restore();
    }
    for (const f of m.fields) cloud(c,art,f,t);
    for (const d of m.devices) if (d.hp && d.until>t && Player.known(m,d,true,eye)) device(c,d,t);
    if (m.link || m.dropped && Player.known(m,{...m.dropped,team:m.attack},false,eye)) {
      const p=m.link||m.dropped;
      disc(c,p.x,p.y,24+sin(t*5)*4,'#ffdf5a5c','#fff8aa',2);
      for (let i=0;i<3;i++) arc(c,p.x,p.y,32,i*tau/3+t*3,.95,'#ffbb47',3);
      relay(c,p.x,p.y,1.8);
    }
    for (const p of poses) if (!p.hidden) state(c,p,k,t);
    for (let i=m.events.length-1;i>=0;i--) {
      const e=m.events[i], age=Math.max(0,t-e.time);
      if (age>=.94 || e.type==='round') break;
      const p=poses[e.unit];
      if (p?.hidden || poses[e.to]?.hidden) continue;
      c.save();
      if (e.type==='shot' && age<.15) {
        c.globalAlpha=1-age/.15;
        if (e.slot===2) {
          const a=Math.atan2(e.ty-e.y,e.tx-e.x);
          arc(c,e.x,e.y,52,a-.72,1.44,'#d4fff4',5);
        } else {
          line(c,e.x,e.y,e.tx,e.ty,'#163047',4);
          line(c,e.x,e.y,e.tx,e.ty,'#ffedac',2);
        }
        if (e.hit) burst(c,e.tx,e.ty,14,'#ffd386',e.id);
      }
      else if (e.type==='beam' && age<.2) beam(c,p,poses[e.to],e,age,k);
      else if (e.type==='deviceHit' && age<.22) {
        c.globalAlpha=1-age/.22;
        line(c,p.x,p.y,e.x,e.y,colors[p.unit.team],2);
        if (e.broken) burst(c,e.x,e.y,16,'#ffce83',e.id);
      } else if (e.type==='shift' && age<.32) {
        c.globalAlpha=1-age/.32;
        c.setLineDash([8,6]);
        line(c,e.x,e.y,e.tx,e.ty,colors[p.unit.team],5);
        disc(c,e.x,e.y,16,null,'#fff',2);
      } else if (e.type==='impact' && age<.28) {
        c.globalAlpha=1-age/.28;
        burst(c,e.x,e.y,22,colors[p.unit.team],e.id);
      }
      else if (e.type==='ability') skill(c,p,e,age,t,poses);
      else if (e.type==='out' && age<.48) {
        const q=poses[e.to];
        c.globalAlpha=1-age/.48;
        burst(c,q.x,q.y,22+age*58,e.critical?'#ffcc56':colors[q.unit.team],e.id);
      } else if (e.type==='signal' || e.type==='link') {
        c.globalAlpha=1-age/.94;
        disc(c,m.site.x,m.site.y,25+age*134,'#ffdc7128','#ffec87',3);
      }
      c.restore();
    }
  }
  function progress(c,action,poses,k) {
    if (!action) return;
    const p=poses[action.id];
    disc(c,p.x,p.y,29*k,null,ink,6*k);
    arc(c,p.x,p.y,29*k,-PI/2,tau*action.spent/action.duration,'#ffdb63',4*k);
  }
  globalThis.Effects = {draw,progress};
})();
