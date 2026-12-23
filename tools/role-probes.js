'use strict';

// 只观察模拟器中的真实事件与空间位置，兼容未增加职业复测逻辑的十人版本。
function observe(stats) {
  const p=stats.detail={earlyWithdraw:0,earlySaved:0,cutStarts:0,attemptRounds:0,cutUnderFire:0,cover:0,transmitSeconds:0,
    traps:0,allyShot:0,allyHit:0,smokes:0,blocked:0,regenCasts:0,regenTicks:0,regenHp:0};
  const tick=Roles.tickUnit;
  Roles.tickUnit=(g,u)=>{
    const hp=u.hp;
    tick(g,u);
    if (u.hp>hp) {p.regenTicks++; p.regenHp+=u.hp-hp;}
  };
  let alarm, smoke, started, early;
  function event(g,type,e) {
    if (['shift','deploy','deviceHit','impact','order','follow','bait','recall','toggle','guard','rescue','detect','dodge'].includes(type)) {
      const counts=stats.tactics??={};
      const key=[type,e.kind,type==='deviceHit' && e.broken?'broken':''].filter(Boolean).join('/');
      counts[key]=(counts[key]||0)+1;
    }
    if (type==='round') { alarm=smoke=null; started=early=false; }
    if (type==='clearSmoke') { p.recalled=(p.recalled||0)+1; smoke=null; }
    if (type==='win' && early && e.reason==='中继传输完成') p.earlySaved++;
    if (type==='ability' && e.unit===3 && e.slot===1) p.regenCasts++;
    if (type==='ability' && e.unit===7 && e.slot===0) p.traps++;
    if (type==='trigger') alarm={...e,time:g.time};
    if (type==='beam' && alarm && e.to===alarm.to && e.unit!==alarm.unit && g.time-alarm.time<=2) {
      if (!alarm.shot) { p.allyShot++; alarm.shot=true; }
      if (!alarm.hit && e.hit) { p.allyHit++; alarm.hit=true; }
    }
    if (type==='ability' && e.effect==='smoke') {
      const f=g.fields.at(-1), friends=g.parties[f.team];
      // 旧版没有记录受保护人，按旧版的投放中心反推。
      const protect=f.protect ?? friends.find(v=>v.target &&
        Math.hypot(f.x-.26*v.x-.74*v.target.x,f.y-.26*v.y-.74*v.target.y)<.01)?.id;
      smoke={f,protect,time:g.time};
      p.smokes++;
    }
  }
  function step(g) {
    if (g.phase==='linked') {
      p.transmitSeconds+=Arena.DT;
      if (g.withdrawing && g.clock>=3.6 && !early) { early=true; p.earlyWithdraw++; }
      if (g.action?.spent===Arena.DT) {
        p.cutStarts++;
        if (!started) p.attemptRounds++;
        started=true;
        const v=g.units[g.action.id];
        if (v.target?.hp) p.cutUnderFire++;
        if (g.parties[v.team].some(w=>w!==v && w.hp && Nav.dist(w,v)<310 && Nav.clear(w,v))) p.cover++;
      }
    }
    if (!smoke || g.tick%5 || g.time-smoke.time<.2 || g.time-smoke.time>1.4 ||
        !['live','linked'].includes(g.phase)) return;
    const {f,protect}=smoke;
    for (const v of g.parties[f.team]) {
      if (!v.hp || v.id===protect || v.id===g.action?.id) continue;
      for (const t of g.parties[1-f.team]) {
        const d=Nav.dist(v,t);
        if (t.hp && d<340+86*v.ability && d>(v.role===4?115:45) && Nav.clear(v,t) && g.intersects(v,t,f)) {
          // 潜在误封按每颗烟至多一次统计，不将它直接解释为损失的子弹数。
          p.blocked++; smoke=null; return;
        }
      }
    }
  }
  return {event,step};
}

module.exports={observe};

// 分别从上半场和下半场开局测试。每个配对共享种子、阵容与装备，普通技能对照不开放终结技。
// 终结技对照中只有被试者满能量，可避免同时施放十个终结技遮盖单项收益。
function skills(make,n,offset,focused=false) {
  const metrics=()=>({trials:0,casts:0,on:0,off:0,gain:0,loss:0});
  const bySide=()=>({attack:metrics(),defense:metrics()});
  const pilots=Roles.roster.map(r=>({name:r.name,skills:r.skills.map(([name])=>({name,...bySide()}))}));
  const pairs=(focused ? [] : [[2,0,0,0],[1,1,3,1],[7,0,9,1]]).map(ids=>({ids,...bySide()}));
  function record(p,on,off,cast) {
    p.trials++;
    p.casts+=Number(cast);
    p.on+=on; p.off+=off;
    p.gain+=Number(on>off); p.loss+=Number(on<off);
  }
  const selected=new Set(['3-1','4-0','7-0']);
  let rounds=0;
  for (let i=offset;i<offset+n;i++) for (let attack=0;attack<2;attack++) {
    const seed=Math.imul(478451+i,2654435761)>>>0;
    function run(disabled=[],charged=-1) {
      rounds++;
      const g=make(seed);
      if (attack) {
        g.rounds.length=6;
        g.startRound();
      }
      const round=g.round;
      for (const u of g.units) {
        u.grade=i%3;
        u.shield+=i%3 ? 20 : 0;
        if (u.id===charged) u.energy=Roles.limit;
        else u.used=4;
      }
      for (const [id,slot] of disabled) g.units[id].used|=1<<slot;
      while (g.rounds.length<round) g.step();
      return {winner:g.rounds.at(-1).team,units:g.units};
    }
    const base=run();
    const removed=[];
    for (const u of base.units) {
      const id=u.id, side=u.team===attack?'attack':'defense';
      removed[id]=[];
      for (let slot=0;slot<3;slot++) {
        if (focused && !selected.has(id+'-'+slot)) continue;
        const on=slot===2?run([],id):base;
        const off=slot===2?base:run([[id,slot]]);
        const cast=!!(on.units[id].used & (1<<slot));
        record(pilots[id].skills[slot][side],Number(on.winner===u.team),Number(off.winner===u.team),cast);
        removed[id][slot]=Number(off.winner===u.team);
      }
    }
    for (const pair of pairs) {
      const [a,x,b,y]=pair.ids, team=base.units[a].team;
      const m=pair[team===attack?'attack':'defense'];
      const off=Number(run([[a,x],[b,y]]).winner===team), on=Number(base.winner===team);
      record(m,on,off,(base.units[a].used & (1<<x)) && !!(base.units[b].used & (1<<y)));
      const interaction=on-removed[a][x]-removed[b][y]+off;
      m.interaction=(m.interaction||0)+interaction;
      m.squares=(m.squares||0)+interaction**2;
    }
  }
  if (focused) {
    for (const p of pilots) p.skills=p.skills.filter(s=>s.attack.trials);
    return {n,offset,rounds,pilots:pilots.filter(p=>p.skills.length)};
  }
  return {n,offset,rounds,pilots,pairs};
}
module.exports.skills=skills;

// 只看首次尝试，避免把同一次接入的多次补位当作相互独立的战斗。
function timing(make,n,offset) {
  const counts={};
  const out={n,offset,rounds:0,linked:0,first:0,cuts:0,transmissions:0,attackWins:0,counts};
  for (let i=offset;i<offset+n;i++) {
    const g=make(137101+7919*i);
    let first;
    while (g.phase!=='done') {
      const previous=g.rounds.length;
      first=null;
      while (g.rounds.length===previous) {
        g.step();
        if (g.link && !first && g.action?.spent===Arena.DT) {
          const u=g.units[g.action.id];
          first={unit:u,key:(g.clock<5?'最后五秒':'常规')+(u.target?.hp?'接敌':'未接敌'),
            cover:g.parties[u.team].some(w=>w!==u && w.hp && Nav.dist(w,u)<310 && Nav.clear(w,u))};
        }
      }
      const r=g.rounds.at(-1);
      out.rounds++;
      out.attackWins+=Number(r.team===r.attack);
      out.linked+=Number(r.linked);
      out.cuts+=Number(r.reason==='中继已断开');
      out.transmissions+=Number(r.reason==='中继传输完成');
      if (first) {
        out.first++;
        const row=counts[first.key]??={start:0,success:0,covered:0};
        row.start++;
        row.success+=Number(r.reason==='中继已断开' && g.runner===first.unit);
        row.covered+=Number(first.cover);
      }
    }
  }
  return out;
}
module.exports.timing=timing;
