'use strict';

(() => {
  const { sin,cos,PI } = Math;
  const { colors,dark,ink,tau,disc,line,poly,relay } = Paint;

  function feet(c,p) {
    c.save();
    c.rotate(p.hips-p.angle);
    for (const side of [-1,1]) {
      const {x,y,kneeX,kneeY,lift,toe}=Motion.leg(p,side);
      c.save();
      c.translate(x+1+lift*2,y+2+lift*2);
      c.rotate(toe);
      c.fillStyle='rgba(12,18,34,'+(.43-.22*lift)+')';
      c.beginPath();
      c.ellipse(0,0,4.8,7,0,0,tau);
      c.fill();
      c.restore();
      line(c,side*5,3,kneeX,kneeY,ink,10);
      line(c,kneeX,kneeY,x,y,ink,8.8);
      line(c,side*5,3,kneeX,kneeY,'#526078',6.6);
      line(c,kneeX,kneeY,x,y,'#334055',5.6);
      c.save();
      c.translate(x,y);
      c.rotate(toe);
      c.scale(1,1-.23*lift);
      poly(c,[[-4,2],[-3.5,-5],[-2,-7],[2,-7],[3.5,-5],[4,3],[2,5],[-2,5]],'#263048',ink,1.4);
      line(c,-2,-4,2,-4,'#53627a',2);
      line(c,-2,1,2,1,'#96a6b5',1.4);
      c.restore();
    }
    c.restore();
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
      const drift=p.walkY*cos(p.angle)-p.walkX*sin(p.angle);
      const sway=sin(p.phase+t*4)*2-5*drift;
      // 起步后飘带扬起，露出后摆的左脚。
      const rise=p.run*6;
      poly(c,[[-3,6],[-7+sway,17-rise*.4],[-1+sway,25-rise],[-9+sway,22-rise],
        [-11+sway,26-rise],[-15,16-rise*.4],[-9,7]],colors[u.team],ink,1.6);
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
    const length=p.unit.manual && p.weapon ? 29 : lengths[p.unit.grade];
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

  // 最大肩宽 40 × 0.8 对应射击判定的直径 32。站立、步态、倒地、枪口共用这把尺。
  const bodyScale=.8;
  const torsoWidths=[36,40,37,39,40,36,40,37,39,40];
  function standing(c,art,p,t) {
    const u=p.unit, rig=poseOf(p,t);
    const far=rig.project(-5,-22*rig.foreshortening), near=rig.project(5,-6*rig.foreshortening);
    feet(c,p);
    cloth(c,p,t);
    sleeves(c,-1,[-19+p.raise,-11-7*p.raise],far,u.team);
    sleeves(c,1,[21,-2-3*p.raise],near,u.team);
    if (u.manual && p.weapon) {
      c.save();
      c.translate(rig.x,rig.y);
      c.rotate(rig.turn);
      if (p.weapon===2) poly(c,[[-4,-11],[-2,-29],[5,-36],[4,-11]],'#dbfffa',ink,1.6);
      else {
        poly(c,[[-5,3],[-5,-28],[4,-28],[5,3]],'#44566b',ink,2);
        line(c,-3,-24,-3,-12,colors[u.team],2);
      }
      c.restore();
    } else equipment(c,rig,u);
    c.save();
    const lateral=p.walkY*cos(p.angle)-p.walkX*sin(p.angle);
    const forward=p.walkX*cos(p.angle)+p.walkY*sin(p.angle);
    c.translate(lateral*1.8+sin(p.phase)*p.run*.9,
      rig.jolt+sin(t*3+p.id)*.55-forward*1.4-Math.abs(cos(p.phase))*p.run*.9);
    c.rotate(sin(p.phase)*p.run*.07+p.raise*.18);
    const width=torsoWidths[u.role];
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
  function collapse(c,art,p,age,focus,showGear) {
    const u=p.unit, team=colors[u.team];
    if (!focus && age>=bodyLife) {
      c.globalAlpha=.62;
      poly(c,[[-8,0],[0,-8],[8,0],[0,8]],'#172032',team,1);
      line(c,-2.7,-2.7,2.7,2.7,team,1.8);
      line(c,-2.7,2.7,2.7,-2.7,team,1.8);
      return;
    }
    const rig=Fall.pose(p.id,age);
    const {hip,shoulder,bend,rise,blend,size}=rig;
    const angle=p.startAngle+(p.landing-p.startAngle)*(.48*bend+.52*rise);
    c.rotate(angle+PI/2);
    c.save();
    c.globalAlpha=focus ? .98:Math.min(.96,bodyLife-age);
    Fall.lowerBody(c,art,rig,u);
    // 以肩膀为原点支撑上身，俯卧图只接管头、躯干和手。脚始终跟随同一对膝盖。
    if (blend<1) {
      c.save();
      c.globalAlpha*=1-blend*blend;
      poly(c,[[-14,shoulder],[14,shoulder],[12,hip+1],[0,hip+5],[-12,hip+1]],dark[u.team],ink,2);
      if (rise>.18) {
        const lower=hip-5;
        poly(c,[[-13,shoulder],[-2,shoulder],[-6,lower],[-11,lower]],'#11253d88');
        poly(c,[[-1,shoulder],[13,shoulder],[9,lower],[3,lower]],'#ffffff15');
        line(c,-9,hip-3,9,hip-3,'#394259',3);
        line(c,-4,hip-4,2,hip-4,'#83859a',.9);
      }
      c.translate(0,shoulder);
      sleeves(c,-1,[-19,-8+rise*22],[-17-9*rise,-16+rise*58],u.team);
      sleeves(c,1,[21,-4-rise*3],[11,-17],u.team);
      art.draw(c,'crew',p.id,-18,-16,36,34);
      c.restore();
    }
    if (blend>0) {
      c.save();
      c.globalAlpha*=blend;
      c.translate(0,hip);
      // 上身随骨盆前倾，从俯视角可见的背部长度由胸背与地面的夹角决定。
      c.scale(1,rise);
      art.drawTorso(c,p.id,size);
      c.restore();
    }
    c.restore();
    if (!showGear) return;
    // 装备滑到身侧，与身体分开落定。
    const slide=1-(1-Math.min(1,age/.5))**2;
    c.globalAlpha=Math.max(0,1-age/3.4);
    equipment(c,{x:11+slide*20,y:slide*17-9,turn:-.4+slide*.87,length:lengths[u.grade]},u);
  }
  // 身体缩到十几个像素时，用队色弧线和朝向箭头提示位置，标记只占屏幕空间。
  function direction(c,p,focus,pixels) {
    const r=Math.max(5.4,28*pixels);
    c.save();
    c.rotate(p.angle);
    c.scale(1/pixels,1/pixels);
    const tint=colors[p.unit.team];
    for (const [color,width] of [[ink,3.2],[focus?'#fff':tint,1.6]]) {
      c.beginPath();
      c.arc(0,0,r,.5,tau-.5);
      c.strokeStyle=color;
      c.lineWidth=width;
      c.stroke();
    }
    poly(c,[[r+4,0],[r-1,-3.1],[r-1,3.1]],tint,ink,1);
    c.restore();
  }
  function draw(c,art,p,t,k,focus,showDroppedGear=true,pixelsPerUnit=1) {
    c.save();
    c.translate(p.x,p.y);
    c.scale(k,k);
    c.lineCap='round';
    c.lineJoin='round';
    if (p.fallen!==null) {
      collapse(c,art,p,Math.max(0,t-p.fallen),focus,showDroppedGear);
      c.restore();
      return;
    }
    if (k*pixelsPerUnit<.38) direction(c,p,focus || !p.id,k*pixelsPerUnit);
    else if (focus || !p.id) {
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
  function layout(poses,k,carrier,follow,labels,bodyScale=k,t=0,obstruction) {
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
    // 缩远时姓名仍按屏幕字号绘制，身体留白则换算成姓名坐标。
    const ratio=bodyScale/k;
    const radius=Math.max(9,23*ratio);
    const used=[];
    for (const p of live) {
      const wide=carrier===p.id;
      const compact=!labels && follow!==p.id;
      if (compact && !wide) continue;
      const w=compact ? 16 : wide ? 55 : 40;
      const x=p.x/k, y=p.y/k;
      let best=Infinity, rect;
      // 固定跟随时为伸出的靴尖预留空间，避免每一步都推动姓名条。
      const near=Math.ceil(13+Math.max(10,(p.unit.manual?36:28)*ratio));
      for (const dy of [-near,near,-near-24,near+24,-near-48,near+48,-near-72,near+72]) for (const dx of [0,-32,32,-56,56,-80,80]) {
        const a=x+dx,b=y+dy;
        let score=Math.abs(dy)+Math.abs(dx)*.8+(dy>0?6:0);
        if (best<=score) continue;
        if (obstruction) score+=obstruction(a,b,w);
        if (live.some(q=>Math.abs(a-q.x/k)<w*.5+radius && Math.abs(b-q.y/k)<11+radius)) score+=800;
        if (used.some(q=>Math.abs(a-q.x)<(w+q.w)/2+3 && Math.abs(b-q.y)<24)) score+=1000;
        if (equipmentPoints.some(q=>Math.abs(a-q.x)<w*.5+7 && Math.abs(b-q.y)<17)) score+=220;
        if (best<=score) continue;
        best=score;
        rect={p,w,x:a,y:b,wide,compact,dx,dy,near,radius};
      }
      used.push(rect);
    }
    return used;
  }
  function names(c,rects,k,follow) {
    c.save();
    c.scale(k,k);
    for (const {p,x,y,dx,dy,near,radius} of rects) {
      if (!dx && Math.abs(dy)<=near) continue;
      const d=radius/Math.hypot(dx,dy);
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
  globalThis.Actors = {draw,layout,names,emission,bodyLife,bodyScale,torsoWidths};
})();
