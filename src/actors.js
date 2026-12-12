'use strict';

(() => {
  const { sin,cos,PI } = Math;
  const { colors,dark,ink,tau,disc,line,poly,relay } = Paint;

  function feet(c,p) {
    const step = sin(p.phase)*p.run;
    for (const side of [-1,1]) {
      const x = side*6, y = 15+side*(step*10+2.5);
      const knee = (9+y)*.5 - Math.max(0,-step*side)*4;
      line(c,side*5,2,x,knee,ink,10);
      line(c,x,knee,x,y,ink,8.8);
      line(c,side*5,4,x,knee,'#526078',6.6);
      line(c,x,knee,x,y,'#334055',5);
      poly(c,[[x-4,y+2],[x-3,y-5],[x+3,y-7],[x+4,y+3],[x+2,y+5],[x-2,y+5]],'#263048',ink,1.4);
      line(c,x-2,y+1,x+2,y+1,'#96a6b5',1.4);
    }
  }
  function sleeves(c,side,elbow,hand,team) {
    const [ex,ey]=elbow, [x,y]=hand;
    line(c,side*13,5,ex,ey,ink,11);
    line(c,side*13,5,ex,ey,'#3d475e',7.5);
    line(c,side*15,4,ex,ey,colors[team],1.6);
    line(c,ex,ey,x,y,ink,11);
    line(c,ex,ey,x,y,'#5d6e87',7.5);
    c.save();
    c.translate(ex,ey);
    c.rotate(Math.atan2(y-ey,x-ex));
    const d=Math.min(16,Math.hypot(y-ey,x-ex)*.69);
    poly(c,[[-3,-4],[2,-6],[d,-4],[d-2,4],[2,5],[-3,2]],dark[team],ink,1.2);
    poly(c,[[1,-5],[d-2,-4],[d-4,0],[4,1]],colors[team]);
    line(c,1,-3,4,2,'#d3d7e2',1.3);
    c.restore();
    disc(c,x,y,5,'#34415b',ink,1.65);
    line(c,x-2,y-2,x+2,y-3,'#a8bad1',1.5);
  }
  function cloth(c,p,t) {
    const {unit:u}=p;
    if (u.role===0) {
      const sway=sin(p.phase+t*4)*3;
      poly(c,[[-3,6],[-7+sway,17],[-1+sway,25],[-9+sway,22],[-11+sway,26],[-15,16],[-9,7]],
        colors[u.team],ink,1.6);
    } else if (u.role===4) {
      for (const side of [-1,1]) {
        poly(c,[[side*13,2],[side*(19+p.run*3),20+2*sin(t*4)],[side*9,16],[side*3,6]],
          dark[u.team],ink,1.6);
      }
    }
  }
  const lengths=[42,51,59];
  // 在同一个局部坐标系内求出双手、能量装备和光效位置，避免转身时各层错位。
  function poseOf(p,t) {
    const rise=p.raise, gait=sin(p.phase)*p.run;
    const age=Math.max(0,t-p.pulse);
    const kick=age<.14 ? 4*sin(PI*age/.14) : 0;
    const hurt=t-p.unit.hurt;
    const jolt=hurt>0 && hurt<.15 ? sin(hurt*PI/.15)*3.5:0;
    const turn=(1-rise)*(-.89+gait*.09)-.095*rise+.205*p.close;
    const x=12-4*rise+7*p.close, y=-9-3*rise+9*p.close+gait*(1-rise)*1.9+kick+jolt;
    const length=lengths[p.unit.grade];
    const project=(dx,dy)=>[x+dx*cos(turn)-dy*sin(turn),y+dx*sin(turn)+dy*cos(turn)];
    return {turn,x,y,length,project,jolt,foreshortening:1-.35*p.close};
  }
  function emission(p,k,t) {
    const rig=poseOf(p,t);
    const [x,y]=rig.project(0,-rig.length*rig.foreshortening);
    return {x:p.x-k*(x*sin(p.angle)+y*cos(p.angle)),y:p.y+k*(x*cos(p.angle)-y*sin(p.angle))};
  }

  // 三档虚构能量长枪各有轮廓、外壳和发光纹样。
  function equipment(c,rig,u) {
    const {turn,x,y,length:d}=rig;
    const team=colors[u.team], grade=u.grade, edge='#090e1c';
    const metal=['#9daec5','#e7ecf6','#f7d68a'][grade];
    c.save();
    c.translate(x,y);
    c.rotate(turn);
    c.scale(1,rig.foreshortening??1);
    poly(c,[[-5,10],[5,10],[5,3],[7,-4],[7,-d+18],[4,-d+14],[4,-d],[2,-d-2],
      [-3,-d-2],[-5,-d],[-5,-d+13],[-8,-d+19],[-7,-5],[-4,0]],'#25324a',edge,2.8);
    poly(c,[[-6,-d+16],[-3,-d+12],[-3,-d+5],[1,-d+5],[1,-d+15],[-2,-d+22],[-2,-3],[-6,-8]],
      metal,ink,.8);
    poly(c,[[5,-2],[8,-10],[8,-d+18],[3,-d+14],[2,-7]],dark[u.team],edge);
    poly(c,[[-4,-2],[5,-5],[6,-22],[0,-25],[-4,-19]],'#3e4c64',edge,1.2);
    line(c,1,-8,1,-20,team,3);
    line(c,-3,-d+3,3,-d+3,team,2.5);
    for (let i=0;i<3;i++) line(c,-5,-d+20+i*3,-2,-d+18+i*3,edge,1.3);
    if (grade===1) {
      poly(c,[[5,-24],[10,-29],[9,-42],[5,-38]],metal,edge,1.5);
      line(c,5,-28,5,-36,team,1.6);
    }
    if (grade===2) {
      for (const side of [-1,1]) {
        poly(c,[[side*5,-18],[side*11,-28],[side*10,-46],[side*6,-50],[side*6,-29]],
          metal,edge,1.6);
        line(c,side*7,-31,side*7,-43,team,2.6);
      }
      poly(c,[[0,-41],[4,-34],[0,-27],[-4,-34]],team,edge,1.3);
      disc(c,0,-34,2,'#fff');
    }
    c.restore();
  }

  function standing(c,art,p,t) {
    const u=p.unit, rig=poseOf(p,t);
    const far=rig.project(-5,-22*rig.foreshortening), near=rig.project(5,-6*rig.foreshortening);
    feet(c,p);
    cloth(c,p,t);
    sleeves(c,-1,[-19+p.raise,-11-7*p.raise],far,u.team);
    sleeves(c,1,[21,-2-3*p.raise],near,u.team);
    equipment(c,rig,u);
    c.save();
    c.translate(cos(p.phase)*p.run*.9,rig.jolt+sin(t*3+p.id)*.55-Math.abs(sin(p.phase))*p.run*1.6);
    c.rotate(sin(p.phase)*p.run*.07+p.raise*.18);
    const width=[36,40,37,39,40][u.role];
    art.draw(c,'crew',p.id,-width/2,-16,width,width*.94);
    c.restore();
    const hurt=t-u.hurt;
    if (hurt>=0 && hurt<.12) {
      c.globalAlpha=.88*(1-hurt/.12);
      for (let i=0;i<5;i++) {
        c.rotate(tau/5);
        poly(c,[[12,0],[21,-1],[29+hurt*60,1],[20,2]],'#fff4c0');
      }
    }
  }

  const bodyLife=5.5;
  function collapse(c,art,p,age,focus) {
    const u=p.unit, team=colors[u.team];
    if (!focus && age>=bodyLife) {
      c.globalAlpha=.62;
      poly(c,[[-8,0],[0,-8],[8,0],[0,8]],'#172032',team,1);
      line(c,-2.7,-2.7,2.7,2.7,team,1.8);
      line(c,-2.7,2.7,2.7,-2.7,team,1.8);
      return;
    }
    // 先屈膝，重心向前落下，再由脚踝和手臂先后落地。始终维持头、肩和躯干的相对尺度。
    const bend=Math.min(1,age/.18);
    const f=Math.min(1,Math.max(0,(age-.09)/.46));
    const reach=sin(f*f*PI*.5);
    const settle=League.clamp((age-.435)/.15,0,1);
    const a=p.startAngle+(p.landing-p.startAngle)*Math.min(1,bend*.55+f*.45);
    const length=[111,122,113,119,121][u.role];
    const width=length*.426;
    c.rotate(a+PI/2);
    c.save();
    c.globalAlpha=.32;
    c.beginPath();
    c.ellipse(2,4,19,17+reach*length*.34,0,0,tau);
    c.fillStyle=ink;
    c.fill();
    c.restore();
    if (settle<1) {
      c.save();
      c.globalAlpha=1-settle;
      const hip=5+reach*4;
      const shoulders=-reach*length*.31+bend*3;
      for (const s of [-1,1]) {
        const knee=hip+12+reach*(s<0 ? 13:10)-sin(bend*PI)*8;
        const ankle=12+reach*(s<0?44:36);
        const side=s*(7+bend*5);
        line(c,s*6,hip,side,knee,ink,13);
        line(c,s*6,hip,side,knee,'#38435a',9);
        line(c,side,knee,side+s*3,ankle,ink,10);
        line(c,side,knee,side+s*3,ankle,'#475065',6);
        line(c,side+s*3,ankle-3,side+s*2,ankle+4,ink,10);
        line(c,side+s*3-3,ankle,side+s*3+2,ankle,team,1.7);
      }
      poly(c,[[-15,shoulders],[15,shoulders],[10,hip],[0,hip+4],[-10,hip]],dark[u.team],ink,2);
      line(c,-7,hip-3,8,hip-3,'#566787',3);
      sleeves(c,-1,[-18,shoulders+reach*14],[-22,shoulders+reach*29-6],u.team);
      sleeves(c,1,[21,shoulders-8],[12,shoulders-19],u.team);
      art.draw(c,'crew',p.id,-18,shoulders-16,36,34);
      c.restore();
    }
    if (settle>0) {
      c.save();
      c.globalAlpha=settle*(focus ? .98:Math.min(.94,.85+(bodyLife-age)*.06,bodyLife-age));
      art.draw(c,'prone',p.id,-width/2,-length*.45,width,length);
      c.restore();
    }
    // 装备滑到身侧，与身体分开落定。
    const slide=1-(1-Math.min(1,age/.5))**2;
    c.globalAlpha=Math.max(0,1-age/3.4);
    equipment(c,{x:11+slide*20,y:slide*17-9,turn:-.4+slide*.87,length:lengths[u.grade]},u);
  }
  function draw(c,art,p,t,k,focus) {
    c.save();
    c.translate(p.x,p.y);
    c.scale(k,k);
    c.lineCap='round';
    c.lineJoin='round';
    if (p.fallen!==null) {
      collapse(c,art,p,Math.max(0,t-p.fallen),focus);
      c.restore();
      return;
    }
    if (focus || !p.id) {
      const r=28+sin(t*4)*1.1;
      for (let i=0;i<4;i++) {
        c.beginPath();
        c.arc(0,0,r,PI*i/2+.39,PI*(i+1)/2-.39);
        c.lineWidth=4;
        c.strokeStyle='#101832b3';
        c.stroke();
        c.lineWidth=2;
        c.strokeStyle='#ffffff';
        c.stroke();
      }
    }
    c.beginPath();
    c.ellipse(4,6,21,17,0,0,tau);
    c.fillStyle='#231e428a';
    c.fill();
    c.rotate(p.angle+PI/2);
    standing(c,art,p,t);
    c.restore();
  }

  // 姓名条按跟随、携带者、玩家的优先级排布。位置以人物局部尺寸计，随镜头同步缩放。
  function layout(poses,k,carrier,follow,labels,bodyScale=k,t=0) {
    const live=poses.filter(p=>p.unit.hp);
    const weight=p=>p.id===follow?3:p.id===carrier?2:p.id===0?1:0;
    live.sort((a,b)=>weight(b)-weight(a));
    // 对装备的整段投影采样，避免姓名条压在抬起的长枪上。
    const equipmentPoints=[];
    for (const p of live) {
      const tip=emission(p,bodyScale,t);
      for (const f of [.4,.6,.8,1]) {
        equipmentPoints.push({x:(p.x+(tip.x-p.x)*f)/k,y:(p.y+(tip.y-p.y)*f)/k});
      }
    }
    const used=[];
    for (const p of live) {
      const wide=carrier===p.id;
      const compact=!labels && follow!==p.id;
      if (compact && !wide) continue;
      const w=compact ? 16 : wide ? 55 : 40;
      const x=p.x/k, y=p.y/k;
      let best=Infinity, rect;
      for (const dy of [-38,38,-62,62,-86,86,-110,110]) for (const dx of [0,-32,32,-56,56,-80,80]) {
        const a=x+dx,b=y+dy;
        let score=Math.abs(dy)+Math.abs(dx)*.8+(dy>0?6:0);
        if (best<=score) continue;
        if (live.some(q=>Math.abs(a-q.x/k)<w*.5+23 && Math.abs(b-q.y/k)<34)) score+=800;
        if (used.some(q=>Math.abs(a-q.x)<(w+q.w)/2+3 && Math.abs(b-q.y)<24)) score+=1000;
        if (equipmentPoints.some(q=>Math.abs(a-q.x)<w*.5+7 && Math.abs(b-q.y)<17)) score+=220;
        if (best<=score) continue;
        best=score;
        rect={p,w,x:a,y:b,wide,compact,dx,dy};
      }
      used.push(rect);
    }
    return used;
  }
  function names(c,rects,k,follow) {
    c.save();
    c.scale(k,k);
    for (const {p,x,y,dx,dy} of rects) {
      if (!dx && Math.abs(dy)<40) continue;
      const d=26/Math.hypot(dx,dy);
      for (const [color,width] of [[ink,2.8],[colors[p.unit.team],1.25]]) {
        line(c,x-dx*(1-d),y-dy*(1-d),x,y,color,width);
      }
    }
    c.textAlign='center';
    c.font='bold 13px "Microsoft YaHei UI",sans-serif';
    for (const {p,x,y,w,wide,compact} of rects) {
      const u=p.unit;
      if (compact) { relay(c,x,y,1); continue; }
      c.save();
      c.translate(x,y);
      const left=-w/2;
      poly(c,[[left,-10],[w/2,-10],[w/2,6],[w/2-4,10],[left,10]],'#091425f2',
        follow===u.id || !u.id?'#fcfaff':'#0a0f24ad',1);
      c.fillStyle=colors[u.team];
      c.fillRect(left,7,(w-2)*u.hp/100,2.8);
      c.fillStyle='#fff';
      c.fillText(u.name,wide?-7:0,4);
      if (wide) relay(c,15,-1,.8);
      c.restore();
    }
    c.restore();
  }
  globalThis.Actors = {draw,layout,names,emission,bodyLife};
})();
