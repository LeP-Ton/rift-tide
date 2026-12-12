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

  function separate(live,k) {
    const span=Math.min(50,40*k), limit=Math.min(35,span*.84);
    for (let pass=0;pass<8;pass++) {
      let any=false;
      for (let i=0;i<live.length;i++) for (let j=i+1;j<live.length;j++) {
        const a=live[i], b=live[j];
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
      if (!any) break;
    }
  }

  class Motion {
    constructor() {
      this.poses=[];
    }
    update(m,k) {
      const reset=this.match!==m || this.round!==m.round || this.time>m.time;
      if (!reset && this.time===m.time && this.k===k) return;
      const dt=reset ? 0 : m.time-this.time;
      const previous=this.poses;
      this.poses=m.units.map(u=>{
        const p=!reset && previous[u.id];
        const dist=p ? hypot(u.x-p.baseX,u.y-p.baseY) : 0;
        const phase=p ? p.phase+dist*.21 : u.id;
        const delta=p ? u.angle-p.angle : 0;
        const turn=dt===0 ? 0 : 1-Math.exp(-dt*(u.target?34:19));
        const pose={
          unit:u,id:u.id,x:u.x,y:u.y,baseX:u.x,baseY:u.y,phase,
          angle:p ? p.angle+atan2(sin(delta),cos(delta))*turn : u.angle,
          run:p ? p.run + ((dist>.01?1:0)-p.run)*(1-Math.exp(-dt*21)) : 0,
          fallen:u.hp ? null : p?.fallen ?? m.time
        };
        if (p && !u.hp) { pose.x=p.x; pose.y=p.y; }
        else if (p && dist<30) {
          const keep=Math.exp(-dt*8);
          move(pose,(p.x-p.baseX)*keep,(p.y-p.baseY)*keep,Math.min(35,33.6*k));
        }
        return pose;
      });
      separate(this.poses.filter(p=>p.unit.hp),k);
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
        for (const key of ['x','y','angle','phase','run']) {
          current[key]=old[key]+(p[key]-old[key])*fraction;
        }
        return current;
      });
    }
  }
  globalThis.Motion=Motion;
})();
