'use strict';

(() => {
  const {dist,clear,free}=Nav;
  const point=p=>({x:p.x,y:p.y});
  function reset(g) {
    g.intel=[new Map(),new Map()];
    g.devices=[];
    g.waves=[];
  }

  // 只复制坐标。失去视野后，敌人的移动不会更新旧情报。
  function report(g,u,t,source='sight',ttl=1.8) {
    const id=t.id;
    g.intel[u.team].set(id,{id,x:t.x,y:t.y,source,seen:g.time,until:g.time+ttl});
  }
  function contact(g,u,range=530) {
    let best,score=Infinity;
    for (const c of g.intel[u.team].values()) {
      if (c.until<=g.time) continue;
      const d=dist(c,u), cost=d+120*(g.time-c.seen);
      if (d<range && cost<score) { best=c; score=cost; }
    }
    return best;
  }
  function signal(g,u,p,kind,seconds=1.4) {
    const s={...point(p),kind,unit:u.id,id:p.id,until:g.time+seconds};
    // 只预瞄已报告的方向。真正开火仍要独立复查可见性。
    for (const a of g.parties[u.team]) {
      if (a===u || !a.hp || a.id===g.action?.id || dist(a,p)>490) continue;
      a.order=s;
      if (p.id!=null && p.team!==u.team) a.alert={id:p.id,until:s.until};
    }
    g.emit('order',{unit:u.id,kind,...point(p)});
  }

  function active(g,d) { return d.hp>0 && d.until>g.time; }
  function blocked(g,a,b,ignore) {
    for (const d of g.devices) {
      if (d===ignore || !active(g,d)) continue;
      if (d.kind==='cover' && g.intersects(a,b,d)) return true;
      if (d.kind==='curtain' && d.on) {
        // 用局部坐标判断射线是否穿过有限长幕墙。
        const x=(a.x-d.x)*d.nx+(a.y-d.y)*d.ny;
        const y=(b.x-d.x)*d.nx+(b.y-d.y)*d.ny;
        if (x*y>0 || x===y) continue;
        const k=x/(x-y);
        if (Math.abs((a.x+(b.x-a.x)*k-d.x)*d.ny-(a.y+(b.y-a.y)*k-d.y)*d.nx)<d.radius) return true;
      }
    }
    return false;
  }
  function visible(g,a,b,d=dist(a,b),ignore) {
    if (a.blind>g.time && d>115) return false;
    if (d>(a.role===4 ? 115 : 45) && g.fields.some(f=>g.intersects(a,b,f))) return false;
    return !blocked(g,a,b,ignore) && clear(a,b);
  }

  // 通视只描述遮挡，供探针、治疗和弹道使用。肉眼发现目标另需朝向正确，距离不设上限。
  function halfAngle(g,u) {
    return (u.manual && g.player?.aim ? 40 : 55)*Math.PI/180;
  }
  function canSee(g,u,v,device=false) {
    if (!u?.hp) return false;
    const dx=v.x-u.x,dy=v.y-u.y,d=Math.hypot(dx,dy);
    if (dx*Math.cos(u.angle)+dy*Math.sin(u.angle)+1e-8<d*Math.cos(halfAngle(g,u))) return false;
    return visible(g,u,v,d,device?v:undefined);
  }

  // 声音只记住一段方向，不保存敌人编号或实时位置。游戏静音不改变电脑判断。
  function noise(g,source,shot) {
    if (!shot && source.quiet) return;
    const radius=shot ? 550 : 210;
    for (const u of g.parties[1-source.team]) {
      const d=dist(source,u);
      if (!u.hp || d>radius || (d>radius*.57 && !clear(u,source))) continue;
      if (!shot && u.heard?.shot && u.heard.until>g.time) continue;
      const angle=Math.atan2(source.y-u.y,source.x-u.x);
      const sector=Math.PI/6;
      u.heard={angle:Math.round(angle/sector)*sector,shot,until:g.time+(shot?.78:.45)};
    }
  }

  function turn(u,angle) {
    const delta=angle-u.angle;
    const step=(6.2+u.ability*3.6)*Arena.DT;
    u.angle+=League.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-step,step);
  }
  function look(g,u) {
    if (u.manual || u.target || g.action?.id===u.id) return;
    const toward=p=>Math.atan2(p.y-u.y,p.x-u.x);
    const order=u.order?.until>g.time && u.order;
    if (u.heard?.until>g.time && u.heard.shot) return turn(u,u.heard.angle);
    if (order && dist(order,u)>20) return turn(u,toward(order));
    const last=contact(g,u,430);
    if (last && dist(last,u)>28) return turn(u,toward(last));
    if (u.heard?.until>g.time) return turn(u,u.heard.angle);
    // 移动时扫过路线两侧，留守者分扇区架枪，侧翼队员周期性回头检查。
    const way=u.route[0] || u.goals[0];
    const wave=Math.sin(g.age*2.7+u.seat*1.8);
    // 守方接近岗位时横移架枪，先看本区的商铺或仓库入口。信号前只依据自身所在街区。
    if (!g.link && u.team!==g.attack && u.y>782 && u.y<1292) {
      const west=u.x<1410,east=u.x>2370;
      if (west || east) {
        const lane=west ? [290,399,528,676,395] : [1558,1321,1321,1558,1204];
        const x=lane[u.slot]*Port.scale;
        return turn(u,Math.atan2(Math.max(160,1362-u.y),x-u.x)+wave*.34);
      }
    }
    if (way) {
      const rear=u.flankWatch && (g.age+u.seat)%4<1.1;
      return turn(u,toward(way)+(rear?Math.PI:wave*.39));
    }
    const base=g.link ? toward(g.link)+(u.team===g.attack?Math.PI:0) :
      (u.team===g.attack?-1:1)*Math.PI/2;
    turn(u,base+(u.slot-2)*.43+wave*.98);
  }

  function project(u,t,length,turn=0) {
    const angle=Math.atan2(t.y-u.y,t.x-u.x)+turn;
    for (const k of [1,.66,.33]) {
      const p={x:u.x+length*k*Math.cos(angle),y:u.y+length*k*Math.sin(angle)};
      if (free(p.x,p.y) && clear(u,p,12)) return p;
    }
  }
  function shift(g,u,p,kind) {
    if (!p || u.id===g.action?.id || dist(u,p)<9 || !free(p.x,p.y)) return false;
    if (kind==='return') {
      if (p!==u.anchor || !active(g,p) || p.unit!==u.id) return false;
    } else if (!clear(u,p,12)) return false;
    g.emit('shift',{unit:u.id,kind,...point(u),tx:p.x,ty:p.y});
    // 只丢弃旧起点的寻路结果，保留回收、接入或回防任务。
    Object.assign(u,point(p),{route:[],moving:true});
    return true;
  }
  function deploy(g,u,p,kind,hp,duration,radius=0) {
    const d={...point(p),unit:u.id,team:u.team,kind,hp,radius,until:g.time+duration,
      start:g.time,next:g.time};
    g.devices.push(d);
    g.emit('deploy',{unit:u.id,kind,...point(p)});
    return d;
  }
  function scan(g,d) {
    const u=g.units[d.unit];
    for (const t of g.parties[1-d.team]) {
      if (!t.hp || dist(d,t)>d.radius || !visible(g,d,t)) continue;
      t.marked=Math.max(t.marked,1.48);
      t.probed=g.time+2.7;
      report(g,u,t,'probe');
      signal(g,u,t,'侦察');
      g.emit('detect',{unit:u.id,to:t.id,...point(t)});
    }
    d.next=g.time+.92;
  }
  function engageDevice(g,u) {
    if (u.cooldown>0 || u.target || u.id===g.action?.id) return;
    for (const d of g.devices) {
      if (d.team===u.team || !active(g,d) || dist(u,d)>340 || !canSee(g,u,d,true)) continue;
      if (d.kind==='alarm' && (dist(u,d)>282 || g.time-d.start<.34)) continue;
      if (d.kind==='lure') {
        if (!d.fooled) {
          d.fooled=true;
          report(g,u,{...point(d),id:-1},'echo',.8);
          signal(g,u,{...point(d),id:-1},'疑似接敌',.8);
          g.emit('bait',{unit:d.unit,to:u.id,...point(d)});
        }
        if (dist(u,d)>100 && g.time<d.start+.36) continue;
      }
      u.angle=Math.atan2(d.y-u.y,d.x-u.x);
      u.cooldown=.29;
      hitDevice(g,u,d);
      return;
    }
  }

  function hitDevice(g,u,d) {
    d.hp-=1;
    g.emit('deviceHit',{unit:u.id,kind:d.kind,...point(d),broken:!d.hp});
    if (!d.hp) {
      d.until=g.time;
      if (d.kind==='lure') g.intel[u.team].delete(-1);
    }
  }

  function wave(g,u,p,kind,width,delay) {
    const a=Math.atan2(p.y-u.y,p.x-u.x);
    g.waves.push({unit:u.id,team:u.team,...point(u),kind,width,dx:Math.cos(a),dy:Math.sin(a),
      length:Math.min(560,dist(u,p)+70),start:g.time,at:g.time+delay});
  }
  function inside(w,v) {
    const x=v.x-w.x,y=v.y-w.y,s=x*w.dx+y*w.dy;
    return s>=0 && s<w.length && Math.abs(x*w.dy-y*w.dx)<w.width;
  }
  function resolve(g,w) {
    const u=g.units[w.unit];
    for (const v of g.parties[1-w.team]) {
      if (!v.hp || !inside(w,v)) continue;
      if (w.kind==='blind') v.blind=g.time+.51;
      else if (w.kind==='echo') {
        v.marked=Math.max(2,v.marked);
        report(g,u,v,'echo');
        signal(g,u,v,'校射');
        g.damage(u,v,19);
      } else {
        v.lock=Math.max(v.lock,w.kind==='quake'?.56:.43);
        v.slowed=g.time+(w.kind==='quake'?1.35:.65);
        if (w.kind==='quake') v.jam=g.time+1.35;
      }
      g.emit('impact',{unit:u.id,to:v.id,kind:w.kind,...point(v)});
    }
  }

  function curtain(g,d,u) {
    const was=d.on;
    const protect=g.action && g.units[g.action.id].team===d.team;
    const danger=u.hp && (protect || contact(g,u,440));
    const firing=g.parties[d.team].some(a=>a.hp && a.target?.hp && visible(g,a,a.target) && a.target.hp<38);
    d.on=!!(danger && (protect || !firing) && d.fuel>0 && (was || d.fuel>=.85));
    d.fuel=d.on ? Math.max(0,d.fuel-Arena.DT) : Math.min(2,d.fuel+Arena.DT*.46);
    if (was!==d.on) g.emit('toggle',{unit:d.unit,on:d.on,...point(d)});
    if (!d.on) return;
    for (const v of g.parties[1-d.team]) {
      if (!v.hp || dist(d,v)>d.radius || Math.abs((v.x-d.x)*d.nx+(v.y-d.y)*d.ny)>16) continue;
      v.jam=Math.max(v.jam,g.time+.48);
    }
  }
  function advanceOrder(g,u) {
    const s=u.order;
    if (!s || s.until<=g.time || !u.target || u.id===g.carrier || u===g.runner || g.withdrawing) return false;
    // 震波落地或突击手进场后才跟进，不为报点改变原有路线。
    return (s.kind==='突破' || s.kind==='破点' && u.target.slowed>g.time) &&
      dist(u.target,s)<95 && dist(u,u.target)>235 && u.goals.length>0;
  }
  function tick(g) {
    if (g.tick%5===0) for (const team of g.intel) {
      for (const [id,c] of team) if (c.until<=g.time) team.delete(id);
    }
    if (g.waves.length) {
      for (const w of g.waves) if (w.at<=g.time) resolve(g,w);
      g.waves=g.waves.filter(w=>w.at>g.time);
    }
    if (!g.devices.length) return;
    for (const d of g.devices) {
      if (!active(g,d)) continue;
      const u=g.units[d.unit];
      if (d.kind==='probe' && d.next<=g.time) scan(g,d);
      if (d.kind==='curtain') curtain(g,d,u);
      if (d.kind==='lure') {
        const p=project(d,d.goal,5);
        if (p && dist(d,d.goal)>6) Object.assign(d,p);
      }
      if (d.kind==='alarm' && u.hp && !d.recalled && g.time-d.start>2 &&
          dist(d,u)>295 && (g.link || u.target || g.age>=g.alarmAt)) {
        d.recalled=true;
        Object.assign(d,point(u));
        g.emit('recall',{unit:u.id,...point(d)});
      }
    }
    g.devices=g.devices.filter(d=>active(g,d));
  }

  // 只规避能看到的预警。操作员和赶时间的断开员不被强行拉走。
  function dodge(g,u) {
    if (u.id===g.action?.id || u.id===g.carrier || u===g.runner || g.withdrawing || u.slowed>g.time) return false;
    let angle;
    for (const w of g.waves) {
      if (w.team!==u.team && inside(w,u)) {
        const side=(u.y-w.y)*w.dx-(u.x-w.x)*w.dy;
        angle=Math.atan2(w.dy,w.dx)+(side>=0?1:-1)*Math.PI/2;
        break;
      }
    }
    if (angle==null) for (const f of g.zones) {
      if (f.team!==u.team && f.kind==='fire' && dist(f,u)<f.radius && clear(u,f)) {
        angle=Math.atan2(u.y-f.y,u.x-f.x);
        break;
      }
    }
    if (angle==null) return false;
    const p=project(u,{x:u.x+Math.cos(angle),y:u.y+Math.sin(angle)},u.speed*Arena.DT);
    if (!p) return false;
    if (!u.dodging) g.emit('dodge',{unit:u.id,...point(u)});
    Object.assign(u,p,{moving:true,dodging:true,route:[]});
    return true;
  }
  globalThis.Tactics={reset,report,contact,signal,visible,halfAngle,canSee,noise,look,turn,project,shift,deploy,scan,engageDevice,hitDevice,wave,tick,dodge,advanceOrder};
})();
