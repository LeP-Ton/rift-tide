'use strict';

// 只接受固定模拟步上的输入。键鼠、触屏和回放均使用同一套世界坐标判定。
(() => {
  const {dist,clear,free}=Nav;
  // 枪弹最远只会走到场地边界，使用对角线作为空枪射线的搜索范围。
  const span=Math.hypot(Port.width,Port.height);
  const weapons=[
    {name:'主武器',size:24,reserve:96,load:1.6,delay:.22,range:span},
    {name:'短铳',size:12,reserve:48,load:1.1,delay:.29,range:span},
    {name:'潮刃',size:0,reserve:0,load:0,delay:.42,range:62}
  ];
  function reset(g) {
    g.input={};
    const u=g.units[0];
    Object.assign(u,{quiet:false,manual:true,target:null,task:'手动操作',moving:false,wait:0});
    g.player={slot:0,mag:weapons.map(w=>w.size),reserve:weapons.map(w=>w.reserve),
      reload:0,draw:0,aim:false,hit:0,hint:'',until:0,dropLock:0};
  }
  function toggle(g,enabled) {
    const me=g.units[0];
    g.human=enabled;
    if (enabled) {
      if (!g.player) reset(g);
      me.manual=true;
      me.task='手动操作';
      me.target=null;
    } else {
      me.manual=me.quiet=false;
      me.target=null;
      g.input={};
      g.player.reload=0;
      g.player.aim=false;
      // 手动移动已离开旧的路线。交还时按剩余任务重新寻路。
      me.route=[];
      me.rotation=false;
      if (!g.link && me.team===g.attack) {
        me.task='分路推进';
        g.plan(me,[g.site]);
      } else if (!g.link) me.task='开局分守';
      if (g.link) g.plan(me,[g.link]);
    }
  }
  function hint(g,text) {
    Object.assign(g.player,{hint:text,until:g.time+1.1});
  }
  const {canSee}=Tactics;
  function known(g,v,device=false,observer=g.units[0]) {
    return !g.human || v.team===0 || canSee(g,observer,v,device);
  }
  function onRadar(g,v) {
    return v.team===0 || g.parties[0].some(u=>canSee(g,u,v));
  }

  function drop(g,u) {
    if (g.carrier!==u.id) return hint(g,'你没有携带中继器');
    const dir={x:u.x+Math.cos(u.angle),y:u.y+Math.sin(u.angle)};
    g.dropped=Tactics.project(u,dir,48) || {x:u.x,y:u.y};
    g.player.dropLock=g.time+.72;
    g.carrier=null;
    g.emit('drop',{unit:u.id,...g.dropped});
  }
  function reload(g) {
    const p=g.player, i=p.slot;
    if (p.reload || i===2 || p.mag[i]===weapons[i].size) return;
    if (!p.reserve[i]) return hint(g,'备用弹药耗尽 · 按 1 / 2 切枪');
    p.reload=g.time+weapons[i].load;
    p.aim=false;
  }
  function move(g,u,dx,dy) {
    // 按轴检测允许沿墙滑动，第二个轴从第一个轴的实际终点出发。
    for (const [key,delta] of [['x',dx],['y',dy]]) {
      if (!delta) continue;
      const dest={x:u.x,y:u.y};
      dest[key]+=delta;
      if (free(dest.x,dest.y) && clear(u,dest,12)) {
        u[key]=dest[key];
        u.moving=true;
      }
    }
  }
  function skill(g,u,slot,angle) {
    if (u.used & (1<<slot)) return hint(g,'本回合已使用');
    if (g.time<u.nextCast) return hint(g,'技能尚未就绪');
    if (slot===2 && u.energy<Roles.limit) return hint(g,'终结技能量不足');
    const dir={x:u.x+Math.cos(angle),y:u.y+Math.sin(angle)};
    const p=Tactics.project(u,dir,[85,53,74][slot],slot===1?Math.PI:0);
    if (slot!==2 && !Tactics.shift(g,u,p,slot?'retreat':'dash')) return hint(g,'前方受阻');
    if (slot===2) {
      Tactics.shift(g,u,p,'cross');
      u.haste=g.time+1.6;
    }
    u.evade=[.76,.6,.64][slot];
    g.player.reload=0;
    if (slot!==1) Tactics.signal(g,u,u.target || {x:u.x,y:u.y},'突破');
    Roles.cast(g,u,slot,u,'dash');
  }
  function fire(g,u) {
    const p=g.player,i=p.slot,w=weapons[i];
    if (u.lock>0 || u.cooldown>0 || p.reload || p.draw>g.time) return;
    if (i!==2 && !p.mag[i]) return reload(g);
    if (i!==2) p.mag[i]--;
    u.cooldown=(i===0?w.delay-u.grade*.02:w.delay)*(u.haste>g.time?.79:1)*(u.jam>g.time?1.24:1);
    // 弹道由准星决定，精瞄缩小散布，近战使用扇形判定。射线不会自动转向目标。
    const spread=i===2?0:(p.aim?.004:u.moving&&!u.quiet?.052:.014);
    const angle=u.angle+(g.rng()-.5)*spread*2, dx=Math.cos(angle),dy=Math.sin(angle);
    let hit=null, best=w.range, offset=0;
    for (const v of [...g.parties[1],...g.devices]) {
      if (!v.hp || v.team===u.team || v.until<=g.time) continue;
      const device=v.kind!==undefined;
      const x=v.x-u.x,y=v.y-u.y, along=x*dx+y*dy, side=Math.abs(x*dy-y*dx);
      const radius=device ? (v.kind==='cover'?v.radius:13) : 16;
      if (along<0 || along>best || dist(u,v)>w.range || side>radius+(i===2?along*.5:0)) continue;
      if (!canSee(g,u,v,device)) continue;
      hit=v; best=along; offset=side;
    }
    // 空枪也要给出反馈。裁掉墙和烟后的部分，避免弹迹透露隐藏目标。
    if (!hit) {
      let lo=0,hi=w.range;
      for (let j=0;j<9;j++) {
        const d=(lo+hi)/2;
        const q={x:u.x+dx*d,y:u.y+dy*d};
        if (q.x>=0 && q.y>=0 && q.x<=Port.width && q.y<=Port.height && Tactics.visible(g,u,q,d)) lo=d;
        else hi=d;
      }
      best=lo;
    }
    g.emit('shot',{unit:u.id,slot:i,x:u.x,y:u.y,tx:u.x+dx*best,ty:u.y+dy*best,hit:!!hit});
    if (!hit) return;
    p.hit=g.time+.16;
    if (hit.kind) {
      Tactics.hitDevice(g,u,hit);
      return;
    }
    const critical=i!==2 && offset<4;
    const damage=i===2?58:i===1?24:[26,29,34][u.grade];
    g.damage(u,hit,damage*(critical?2:1),critical);
  }
  function advance(g,u) {
    const p=g.player,c=g.input;
    u.moving=false;
    if (Number.isFinite(c.angle)) u.angle=c.angle;
    if (g.action?.id===u.id) {
      if (c.use) return;
      g.action=null;
      if (g.runner===u) g.runner=null;
    }
    if (c.slot!=null && weapons[c.slot] && c.slot!==p.slot) {
      p.slot=c.slot;
      p.reload=0;
      p.draw=g.time+.2;
    }
    if (p.reload && g.time>=p.reload) {
      const n=Math.min(weapons[p.slot].size-p.mag[p.slot],p.reserve[p.slot]);
      p.reserve[p.slot]-=n;
      p.mag[p.slot]+=n;
      p.reload=0;
    }
    if (c.drop) drop(g,u);
    if (c.reload) reload(g);
    p.aim=!!c.aim && !p.reload && p.slot!==2;
    u.quiet=!!c.walk;
    const x=c.x||0,y=c.y||0,len=Math.hypot(x,y);
    const operating=c.use && canOperate(g,u);
    if (len && !operating) {
      const pace=(u.quiet?.54:p.aim?.7:p.slot===2?1.15:1)*(u.slowed>g.time?.62:1);
      const step=u.speed*Arena.DT*pace/Math.max(1,len);
      move(g,u,x*step,y*step);
    }
    // 只有准星附近的可见敌人算作队友能利用的交火目标。
    u.target=null;
    for (const v of g.parties[1]) if (v.hp && canSee(g,u,v)) {
      Tactics.report(g,u,v);
      const angle=Math.atan2(v.y-u.y,v.x-u.x);
      if (Math.cos(angle-u.angle)>.985 && (!u.target || dist(u,v)<dist(u,u.target))) u.target=v;
    }
    if (operating) return;
    if (c.skill!=null) skill(g,u,c.skill,len?Math.atan2(y,x):u.angle);
    else if (c.fire) fire(g,u);
  }
  function canOperate(g,u) {
    if (!u.hp || g.action && g.action.id!==u.id) return false;
    if (!g.link) return u.id===g.carrier && dist(u,g.site)<=43 && clear(u,g.site);
    return u.team!==g.attack && dist(u,g.link)<=32 && clear(u,g.link);
  }
  function objective(g,u) {
    if (!u.hp) return;
    if (g.dropped && u.team===g.attack && g.time>=g.player.dropLock &&
        dist(u,g.dropped)<=(g.input.pick?55:18) && clear(u,g.dropped)) {
      g.dropped=null;
      g.carrier=u.id;
      g.emit('pickup',{unit:u.id});
    }
    if (!g.input.use || g.action || !canOperate(g,u)) return;
    const duration=g.link?Arena.DISCONNECT:Arena.CONNECT;
    if (g.clock+1e-9<duration) return hint(g,'剩余时间不足');
    g.player.reload=0;
    g.player.aim=false;
    g.action={id:u.id,spent:0,duration};
    if (g.link) {
      g.runner=u;
      g.withdrawing=false;
      g.contestRelay();
    }
  }
  globalThis.Player={reset,toggle,weapons,advance,objective,canOperate,known,onRadar,canSee};
})();
