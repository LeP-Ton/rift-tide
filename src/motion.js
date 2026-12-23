'use strict';

(() => {
  const { sin,cos,hypot,atan2 } = Math;

  // 屏幕上的挪动只影响观看和点选。禁止跨墙，最多偏移一名队员的身位。
  function move(p,dx,dy,limit) {
    const x=p.x+dx-p.unit.x, y=p.y+dy-p.unit.y;
    const f=Math.min(1,limit/(hypot(x,y)||1));
    const q={x:p.unit.x+x*f,y:p.unit.y+y*f};
    if (!Nav.free(q.x,q.y,9) || !Nav.clear(p.unit,q,8)) return false;
    p.x=q.x;
    p.y=q.y;
    return true;
  }

  // 遇到门框、墙角或第三人时，直接向外推可能被卡住。只在确实重叠时沿空旷方向试探。
  function makeSpace(p,live,limit,span) {
    const room=q=>{
      let r=span;
      for (const other of live) if (other!==p) r=Math.min(r,Nav.dist(q,other));
      return r;
    };
    const start=room(p);
    if (start>=span) return;
    let best=start, result;
    for (const d of [9,19,limit]) {
      for (let i=0;i<16;i++) {
        const a=i*Math.PI/8;
        const q={x:p.unit.x+d*cos(a),y:p.unit.y+d*sin(a)};
        const score=room(q)-Nav.dist(p,q)*.06;
        if (score<best+.01 || !Nav.free(q.x,q.y,9) || !Nav.clear(p.unit,q,8) || !Nav.clear(p,q,8)) continue;
        best=score;
        result=q;
      }
    }
    if (result) Object.assign(p,result);
  }

  // 两人在墙边交错时，单独移动任何一个都可能被卡住。只在单人避让仍失败时，
  // 联合挑选一对空位，尽量减少两人的屏幕位移，并保留身体到实际位置之间的通路。
  function separatePair(a,b,live,limit,span) {
    const options=p=>{
      const results=[];
      for (let i=0;i<24;i++) {
        const angle=i*Math.PI/12;
        const q={x:p.unit.x+limit*cos(angle), y:p.unit.y+limit*sin(angle)};
        if (live.some(v=>v!==a && v!==b && Nav.dist(v,q)<span)) continue;
        if (Nav.free(q.x,q.y,9) && Nav.clear(p.unit,q,8) && Nav.clear(p,q,8)) {
          results.push({q,cost:Nav.dist(p,q)});
        }
      }
      return results;
    };
    const left=options(a), right=options(b);
    let cost=Infinity, pair;
    for (const x of left) for (const y of right) {
      if (x.cost+y.cost>=cost || Nav.dist(x.q,y.q)<span) continue;
      cost=x.cost+y.cost;
      pair=[x.q,y.q];
    }
    if (pair) {
      Object.assign(a,pair[0]);
      Object.assign(b,pair[1]);
    }
  }

  function separate(live,k) {
    // 横向扩图后全景像素密度降低，留出足够的肩宽，但不增加单人最大偏移。
    const normal=Math.min(67,43*k), limit=Math.min(35,normal*.84);
    for (let pass=0;pass<8;pass++) {
      let any=false;
      for (let i=0;i<live.length;i++) for (let j=i+1;j<live.length;j++) {
        const a=live[i], b=live[j];
        // 相向举起装备时，双臂占用的空间比普通跑动更大。
        const face=Math.max(a.unit.target===b.unit?a.raise:0,b.unit.target===a.unit?b.raise:0);
        const span=normal+face*(Math.min(68,68*k)-normal);
        const dx=b.x-a.x, dy=b.y-a.y;
        if (Math.abs(dx)>=span || Math.abs(dy)>=span) continue;
        const d=hypot(dx,dy);
        if (span-d<.1) continue;
        any=true;
        const angle=d<.01 ? (a.id*5+b.id)*2.4 : atan2(dy,dx);
        const mx=cos(angle)*(span-d)*.51, my=sin(angle)*(span-d)*.51;
        const left=move(a,-mx,-my,limit);
        const right=move(b,mx,my,limit);
        if (!left && right) move(b,mx,my,limit);
        if (left && !right) move(a,-mx,-my,limit);
        // 在狭窄通道中改沿墙面错开。先后方向由编号决定，完全重合时也能稳定分开。
        if (!left && !right) {
          if (!move(a,-my,mx,limit)) move(a,my,-mx,limit);
          if (!move(b,my,-mx,limit)) move(b,-my,mx,limit);
        }
      }
      if (!any) return;
    }
    const span=Math.min(65,36*k);
    for (const p of live) makeSpace(p,live,limit,span);
    for (let i=0;i<live.length;i++) for (let j=0;j<i;j++) {
      if (Nav.dist(live[i],live[j])<span-1) separatePair(live[i],live[j],live,limit,span);
    }
  }

  // 向周围空地展开身体，避免窄门附近的人物横穿一整面墙。
  function landing(p,k) {
    const angle=p.angle+(p.id%2?1:-1)*.36;
    const points=Fall.footprint[p.id];
    let result=angle, best=-1;
    for (let i=0;i<16;i++) {
      const a=angle+(i%2?-1:1)*Math.ceil(i/2)*Math.PI/8;
      let score=0;
      const dx=cos(a)*k,dy=sin(a)*k;
      for (const [x,y] of points) {
        const end={x:p.x-dy*x-dx*y,y:p.y+dx*x-dy*y};
        if (Nav.free(end.x,end.y,7) && Nav.clear(p,end,6)) score++;
      }
      if (score>best) { result=a; best=score; }
      if (best===points.length) break;
    }
    return result;
  }

  // 用实际位移驱动腿部，沿墙滑动时只迈向能走通的一侧。突进不折算成跑步步数。
  function gait(u,p,dt,dist,k) {
    if (!p) return {hips:u.angle,walkX:0,walkY:0,run:0,stride:10,phase:u.id};
    const moving=u.hp && dist>.01 && dist<=dt*230;
    const smooth=1-Math.exp(-dt*22);
    const dx=moving?(u.x-p.baseX)/dist:0, dy=moving?(u.y-p.baseY)/dist:0;
    const walkX=p.walkX+(dx-p.walkX)*smooth, walkY=p.walkY+(dy-p.walkY)*smooth;
    const run=hypot(walkX,walkY);
    // 斜步时腰胯微转，横移保留面向敌方的姿态。转枪时腿部在几帧内跟上。
    const across=walkY*cos(u.angle)-walkX*sin(u.angle);
    const ahead=walkX*cos(u.angle)+walkY*sin(u.angle);
    const turn=u.angle+.48*across*ahead-p.hips;
    const hips=p.hips+atan2(sin(turn),cos(turn))*(1-Math.exp(-dt*15));
    const sideways=Math.abs(walkY*cos(hips)-walkX*sin(hips));
    const pace=moving?Math.min(1,dist/dt/106):0;
    // 保留支撑脚的世界步幅，避免人物缩小后在相同移动速度下碎步。
    const step=(9+pace*8)*(1-.4*sideways+.14*Math.min(0,ahead));
    const stride=p.stride+(step-p.stride)*smooth;
    // 支撑半周期脚相对身体后移两倍步幅，抵消人物向前的位移。
    const phase=p.phase+(moving?Math.PI*dist/(2*stride*k):0);
    return {hips,walkX,walkY,run,stride,phase};
  }

  class Motion {
    constructor() {
      this.poses=[];
    }
    static leg(p,side) {
      // 在胯部坐标系中，右为正横轴，前为负纵轴。左右脚相差半个周期。
      const lateral=p.walkY*cos(p.hips)-p.walkX*sin(p.hips);
      const forward=p.walkX*cos(p.hips)+p.walkY*sin(p.hips);
      const cycle=(p.phase/(2*Math.PI)+(side===1?.5:0))%1;
      const swing=Math.max(0,2*cycle-1);
      const lift=sin(Math.PI*swing)*p.run;
      const reach=p.stride*(cycle<.5 ? 1-4*cycle : 2*swing*swing*(3-2*swing)-1);
      // 侧步时拉开站距，避免收脚时双靴相穿。膝盖先于摆动脚向外抬起。
      const width=7.3+9.2*Math.abs(lateral);
      const x=side*width+lateral*reach;
      const y=14+side*1.8-forward*reach+lift*(1.8+forward);
      const kneeX=side*(4+lift*2)+x*.54+lateral*lift*2;
      const kneeY=(y+5)*.52-3-lift*4;
      const toe=side*(.12+lift*.12)+lateral*(.4+.24*side*lateral);
      return {x,y,kneeX,kneeY,lift,toe};
    }
    update(m,k) {
      const reset=this.match!==m || this.round!==m.round || this.time>m.time;
      if (!reset && this.time===m.time && this.k===k) return;
      const dt=reset ? 0 : m.time-this.time;
      const previous=this.poses;
      this.poses=m.units.map(u=>{
        const p=!reset && previous[u.id];
        const dist=p ? hypot(u.x-p.baseX,u.y-p.baseY) : 0;
        const delta=p ? u.angle-p.angle : 0;
        const turn=dt===0 ? 0 : 1-Math.exp(-dt*(u.target?34:19));
        const aiming=Boolean((u.manual || u.target?.hp) && u.hp && m.action?.id!==u.id);
        const pose={
          unit:u,id:u.id,x:u.x,y:u.y,baseX:u.x,baseY:u.y,...gait(u,p,dt,dist,k),
          angle:p && !u.manual ? p.angle+atan2(sin(delta),cos(delta))*turn : u.angle,
          raise:p ? p.raise+(Number(aiming)-p.raise)*(1-Math.exp(-dt*(aiming?13:7))) : Number(aiming),
          pulse:p && u.cooldown<=p.cooldown ? p.pulse : (u.cooldown>0?m.time:-1),
          cooldown:u.cooldown,
          fallen:u.hp ? null : p?.fallen ?? m.time
        };
        if (p && !u.hp) { pose.x=p.x; pose.y=p.y; }
        else if (!m.human && p && dist<30) {
          const keep=Math.exp(-dt*8);
          move(pose,(p.x-p.baseX)*keep,(p.y-p.baseY)*keep,Math.min(35,33.6*k));
        }
        if (!u.hp) {
          pose.landing=p?.landing ?? landing(pose,k);
          pose.startAngle=p?.startAngle ?? pose.angle;
        }
        return pose;
      });
      // 手动瞄准必须对准实际碰撞位置，观战才允许视觉避让。
      if (!m.human) separate(this.poses.filter(p=>p.unit.hp),k);
      for (const p of this.poses) {
        const q=this.poses[p.unit.target?.id];
        // 特写相遇时收近手臂，避免两个人物被对方的长装备盖住。
        p.close=q ? League.clamp((115-Nav.dist(p,q)/k)/60,0,1)*p.raise:0;
      }
      this.previous=reset || !dt ? this.poses : previous;
      this.time=m.time;
      this.round=m.round;
      this.match=m;
      this.k=k;
    }
    // 对固定步长之间的视觉位置插值，模拟仍保持每秒 25 步。
    sample(fraction) {
      if (fraction>=1) return this.poses;
      return this.poses.map((p,i)=>{
        const old=this.previous[i], current={...p};
        for (const key of ['x','y','angle','hips','walkX','walkY','stride','phase','run','raise','close']) {
          if (key==='angle' && p.unit.manual) continue;
          current[key]=old[key]+(p[key]-old[key])*fraction;
        }
        return current;
      });
    }
  }
  globalThis.Motion=Motion;
})();
