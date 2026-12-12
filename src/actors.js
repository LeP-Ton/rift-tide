'use strict';

(() => {
  const { sin,cos,PI } = Math;
  const { colors,dark,ink,tau,disc,line,poly,relay } = Paint;

  function feet(c,p,fall) {
    const step = sin(p.phase)*p.run;
    for (const side of [-1,1]) {
      const x = side*(6+fall*4), y = 15+side*(step*10+2.5)+fall*9;
      const knee = (9+y)*.5 - Math.max(0,-step*side)*4;
      line(c,side*5,2,x,knee,ink,10);
      line(c,x,knee,x,y,ink,8.8);
      line(c,side*5,4,x,knee,'#526078',6.6);
      line(c,x,knee,x,y,'#334055',5);
      poly(c,[[x-4,y+2],[x-3,y-5],[x+3,y-7],[x+4,y+3],[x+2,y+5],[x-2,y+5]],'#263048',ink,1.4);
      line(c,x-2,y+1,x+2,y+1,'#96a6b5',1.4);
    }
  }
  function arms(c,p,t,fall) {
    const u = p.unit, team = colors[u.team];
    for (const side of [-1,1]) {
      const stride = u.target ? 0 : sin(p.phase)*p.run*7;
      const shoulder = side*13;
      const elbow = side*(17+fall*5), y=-4+stride*side;
      const hand = side*(u.target ? 6:13)+fall*side*16;
      const reach = y-(u.target?17:13)-side*3+fall*10;
      line(c,shoulder,6,elbow,y,ink,11);
      line(c,elbow,y,hand,reach,ink,10);
      line(c,shoulder,6,elbow,y,dark[u.team],8);
      line(c,elbow,y,hand,reach,'#526078',7);
      c.save();
      c.translate(elbow,y);
      const d=Math.hypot(hand-elbow,reach-y);
      c.rotate(Math.atan2(reach-y,hand-elbow)+PI/2);
      poly(c,[[-4,-1],[-4,-d+6],[0,-d+3],[4,-d+6],[3,1]],dark[u.team],ink);
      poly(c,[[-4,-2],[-3,-d+5],[0,-d+4],[3,-d+6],[0,-d+7],[-1,0]],team);
      c.translate(0,-d);
      poly(c,[[-4,3],[-4,-2],[-2,-5],[3,-5],[5,0],[3,4]],'#29344b',ink,1.5);
      line(c,-3,-1,2,-2,'#a3b0c8',1.4);
      if (side===1) {
        poly(c,[[0,-10],[4,-3],[0,2],[-4,-3]],team,ink,1.5);
        poly(c,[[0,-7],[1,-3],[0,0],[-2,-3]],'#fff');
      }
      c.restore();
    }
    // 折跃队员的围巾随步频摆动，云幕队员的披风则随转向张开。
    if (u.role===0) {
      const sway=sin(p.phase+t*4)*3;
      poly(c,[[-3,6],[-7+sway,17],[-1+sway,25],[-9+sway,22],[-11+sway,26],[-15,16],[-9,7]],
        team,ink,1.6);
    } else if (u.role===4) {
      for (const side of [-1,1]) {
        poly(c,[[side*13,2],[side*(19+p.run*3),20+2*sin(t*4)],[side*9,16],[side*3,6]],
          dark[u.team],ink,1.6);
      }
    }
  }
  function draw(c,art,p,t,k,focus) {
    const u=p.unit, team=colors[u.team];
    const lost=u.hp<=0, age=lost?t-p.fallen:0;
    const fall=Math.min(1,age*2.75);
    c.save();
    c.translate(p.x,p.y);
    c.scale(k,k);
    c.lineCap='round';
    c.lineJoin='round';
    if (age>.65) {
      c.globalAlpha=.66;
      poly(c,[[-8,0],[0,-8],[8,0],[0,8]],'#172032',team,1);
      line(c,-2.7,-2.7,2.7,2.7,team,1.8);
      line(c,-2.7,2.7,2.7,-2.7,team,1.8);
      c.restore();
      return;
    }
    if (lost) c.globalAlpha=1-Math.max(0,age-.23)*2.25;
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
    c.rotate(p.angle+PI/2 + fall*1.15);
    feet(c,p,fall);
    const hurt=t-u.hurt;
    const jolt=hurt<.15 ? sin(hurt*PI/.15)*3.5 : 0;
    c.translate(cos(p.phase)*p.run*1.3, jolt+sin(t*3+p.id)*.5-Math.abs(sin(p.phase))*p.run*1.7);
    c.rotate(sin(p.phase)*p.run*.07);
    arms(c,p,t,fall);
    const width=[37,42,38,39,41][u.role];
    art.draw(c,'crew',p.id,-width/2,-17,width,width*.94);
    if (!lost) {
      poly(c,[[-4,-20],[0,-25],[4,-20],[0,-21]],focus?'#fff':team,ink,1.1);
      if (hurt<.12) {
        c.globalAlpha=.88*(1-hurt/.12);
        for (let i=0;i<5;i++) {
          c.rotate(tau/5);
          poly(c,[[12,0],[21,-1],[29+hurt*60,1],[20,2]],'#fff4c0');
        }
      }
    }
    c.restore();
  }

  // 姓名条按跟随、携带者、玩家的优先级排布。位置以人物局部尺寸计，随镜头同步缩放。
  function layout(poses,k,carrier,follow,labels) {
    const live=poses.filter(p=>p.unit.hp);
    const weight=p=>p.id===follow?3:p.id===carrier?2:p.id===0?1:0;
    live.sort((a,b)=>weight(b)-weight(a));
    const used=[];
    for (const p of live) {
      const wide=carrier===p.id;
      const compact=!labels && follow!==p.id;
      if (compact && !wide) continue;
      const w=compact ? 16 : wide ? 55 : 40;
      const x=p.x/k, y=p.y/k;
      let best=Infinity, rect;
      for (const dy of [-38,38,-62,62,-86,86]) for (const dx of [0,-32,32,-56,56,-80,80]) {
        const a=x+dx,b=y+dy;
        let score=Math.abs(dy)+Math.abs(dx)*.8+(dy>0?6:0);
        if (best<=score) continue;
        if (live.some(q=>Math.abs(a-q.x/k)<w*.5+23 && Math.abs(b-q.y/k)<34)) score+=800;
        if (used.some(q=>Math.abs(a-q.x)<(w+q.w)/2+3 && Math.abs(b-q.y)<24)) score+=1000;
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
  globalThis.Actors = {draw,layout,names};
})();
