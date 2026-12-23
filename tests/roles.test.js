'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
for (const file of ['port','navigation','league','match']) require('../src/'+file);

function setup(squad) {
  const g=new Arena.Match(League.fresh(),2,735,false,squad);
  g.phase='live';
  g.time=5;
  g.age=2;
  g.clock=73;
  // 同一段无墙走廊便于隔离目标选择与视线判定。
  for (const u of g.units) Object.assign(u,{x:820+u.team*300,y:612,angle:u.team?Math.PI:0,wait:0});
  return g;
}

test('十套独立技能，能量封顶、消耗与跨回合保留',()=>{
  const g=setup();
  assert.equal(new Set(Roles.roster.flatMap(r=>[r.passive,...r.skills].map(a=>a[0]))).size,40);
  for (const u of g.units) {
    u.hp=40;
    u.marked=2;
    u.target=g.parties[1-u.team][0];
  }
  for (const u of g.units) {
    Roles.energy(u,10);
    assert.equal(u.energy,Roles.limit);
    Roles.decide(g,u);
    assert.equal(u.used,4,u.name);
    assert.equal(u.energy,0);
    Roles.energy(u,2);
  }
  g.finish(1,'全员压制');
  g.startRound();
  assert.ok(g.units.every(u=>u.used===0 && u.energy===3 && !u.lastSkill));
  assert.deepEqual(g.zones,[]);
});

test('医疗优先照顾操作员，墙后伤员无法接受治疗，技能有间隔',()=>{
  const g=setup(),[a,b,,medic]=g.units;
  a.hp=31; b.hp=65; medic.hp=14;
  g.action={id:b.id};
  Roles.decide(g,medic);
  assert.deepEqual([a.hp,b.hp,medic.hp],[31,93,14]);
  Roles.decide(g,medic);
  assert.equal(medic.used,1);
  Object.assign(a,{x:1550,y:330});
  Object.assign(medic,{x:1650,y:330});
  assert.ok(!Nav.clear(a,medic));
  g.time+=1.5;
  Roles.decide(g,medic);
  assert.equal(a.regen,0);
  b.x=medic.x; b.y=medic.y; b.hp=50;
  Roles.decide(g,medic);
  g.time+=.1;
  Roles.tickUnit(g,b);
  assert.equal(b.hp,54);
});

test('烟幕避让队友瞄准线，中继操作期间不施法',()=>{
  const g=setup(),[a,b,,,smoke,t]=g.units;
  a.target=b.target=t;
  a.hp=40;
  g.action={id:smoke.id};
  Roles.decide(g,smoke);
  assert.equal(smoke.used,0);
  g.action=null;
  // 排除优先级更高的掩渡，单独检查隔岸的射线判定。
  smoke.used=2;
  Roles.decide(g,smoke);
  assert.equal(g.fields.length,0);
  b.target=null;
  g.time+=2;
  a.evade=0;
  Roles.decide(g,smoke);
  assert.ok(g.intersects(a,t,g.fields[0]));
  g.see(a);
  assert.equal(a.target,null);
});

test('侦察标记能引导校射，冰哨只触发一次，封锁与支援能够反制',()=>{
  const g=setup([0,2,7,9,4]);
  const [a,t,scout,,,,,sentry,support,zone]=g.units;
  a.target=scout.target=sentry.target=zone.target=t;
  Roles.decide(g,scout);
  assert.ok(t.marked>0);
  g.time+=1.1;
  Roles.decide(g,scout);
  assert.ok(a.haste>g.time);
  Roles.decide(g,sentry);
  t.x=950;
  Roles.tickZones(g);
  Roles.tickZones(g);
  assert.equal(g.events.filter(e=>e.type==='trigger').length,1);
  assert.ok(t.slowed>g.time);
  Roles.decide(g,zone);
  assert.ok(t.jam>g.time);
  t.hp=50;
  Roles.decide(g,support);
  assert.equal(t.slowed,0);
  assert.ok(t.jam>g.time);
});

test('换阵保留玩家席位和阵营经济，同种子能完整重演且无同队误伤',()=>{
  for (const ids of [[0,1,2,3,3],[1,2,3,4,5],[0,2,7,8,10],null]) assert.throws(()=>setup(ids));
  const replay=()=>{
    const g=setup([0,5,7,8,9]);
    const emit=g.emit.bind(g);
    g.emit=(type,e)=>{
      if (type==='beam') assert.notEqual(g.units[e.unit].team,g.units[e.to].team);
      emit(type,e);
    };
    assert.deepEqual(g.parties[0].map(u=>u.id),g.squad);
    for (const party of g.parties) assert.equal(new Set(party.map(u=>u.slot)).size,5);
    while (g.phase!=='done') {
      if (g.carrier!==null) assert.equal(g.units[g.carrier].team,g.attack);
      g.step();
      assert.ok(g.time<1400);
    }
    return [g.rounds,g.units.map(u=>[u.kills,u.damage,u.energy]),League.settle(League.fresh(),g)];
  };
  assert.deepEqual(replay(),replay());
});

test('断开员面对敌人时根据掩护和时间选择交火或抢断',()=>{
  for (const [shield,evade,alive,clock,attempt,cover] of [
    [20,0,2,10,false],[40,0,2,10,true,true],[40,0,2,10,false,false],[0,.6,2,10,true],[40,0,1,10,false],
    [0,0,1,4.6,false],[0,0,1,4,true],[40,.5,2,3.5,false]
  ]) {
    const g=setup();
    g.phase='linked';
    g.clock=clock;
    g.link={...g.site};
    g.carrier=null;
    g.alive[1]=alive;
    g.runner=g.units[7];
    Object.assign(g.runner,g.link,{shield,evade,target:g.units[1]});
    if (cover) {
      Object.assign(g.units[1],g.link);
      Object.assign(g.units[6],g.link,{target:g.units[1]});
    }
    g.objective();
    assert.equal(g.action?.id===g.runner.id,attempt);
  }
});

test('爆破削盾并打断瞄准，主动技本回合不可重复施放',()=>{
  const g=setup(),[a,b,,,,,expert]=g.units;
  expert.target=a;
  Roles.decide(g,expert);
  assert.equal(a.lock,0);
  assert.equal(g.waves[0].kind,'shock');
  g.time+=.36;
  Tactics.tick(g);
  assert.ok(a.lock>0 && b.lock>0);
  const initial=a.shield;
  g.time+=2;
  Roles.decide(g,expert);
  assert.ok(a.shield<initial);
  const remaining=a.shield;
  g.time+=2;
  Roles.decide(g,expert);
  assert.equal(a.shield,remaining);
  assert.equal(g.events.filter(e=>e.type==='ability').length,2);
});

test('绯狐虚步只支援同目标队友，幽弦不会打断友方优势交火',()=>{
  const g=setup(),[a,b,,,smoke,fox,expert,sentry]=g.units;
  a.hp=60;
  a.target=expert;
  b.target=null;
  g.carrier=b.id;
  expert.target=fox.target=a;
  sentry.target=b;
  expert.cooldown=sentry.cooldown=.28;
  expert.lock=sentry.lock=.57;
  Roles.decide(g,fox);
  assert.ok(expert.cooldown<.1 && expert.lock<.2);
  assert.equal(sentry.cooldown,.28);
  expert.target=b;
  Roles.decide(g,smoke);
  assert.equal(g.fields.length,0);
  assert.ok(a.evade>0 && smoke.evade>0);
});

test('没有足够断开时间时，防守方即使接敌也向撤离点移动',()=>{
  const g=setup();
  g.phase='linked';
  g.link={...g.site};
  g.carrier=null;
  g.clock=3.2;
  g.objective();
  const u=g.units[6];
  u.target=g.units[0];
  u.lock=1;
  const start={x:u.x,y:u.y};
  g.advance(u);
  assert.ok(u.target && Nav.dist(start,u)>0);
});

test('掩护点可通行、分散且能看见中继，替补断开员绕墙估时',()=>{
  for (const site of Port.sites) {
    const g=setup();
    g.site=site;
    g.link={...site};
    g.carrier=null;
    g.phase='linked';
    g.clock=13;
    g.coverRelay();
    const guards=g.parties[1].filter(u=>u!==g.runner);
    for (const u of guards) {
      const p=u.goals[0];
      assert.ok(Nav.free(p.x,p.y,12) && Nav.clear(p,g.link) && Nav.path(u,p).length);
    }
    assert.equal(new Set(guards.map(u=>[u.goals[0].x,u.goals[0].y].join())).size,4);
    assert.ok(g.entryAt>3.6);
    // 让替补处在实际可回防的位置，避免从地图另一侧触发提前撤离。
    Object.assign(guards[0],guards[0].goals[0]);
    const old=g.runner;
    old.hp=0;
    g.objective();
    assert.notEqual(g.runner,old);
    assert.equal(g.runner.goals[0],g.link);
  }
});

test('冰哨沿通道前投，报警只协助能看见目标的队友，不能穿墙或穿烟',()=>{
  const g=setup(), [victim,,,,,ally,,sentry]=g.units;
  sentry.target=victim;
  Roles.decide(g,sentry);
  const f=g.zones[0];
  assert.ok(f.x<sentry.x && Nav.clear(f,sentry,12) && Nav.free(f.x,f.y));
  Roles.tickZones(g);
  assert.equal(ally.alert.id,victim.id);
  assert.equal(sentry.alert,null);
  g.see(ally);
  assert.equal(ally.target,victim);
  assert.ok(ally.lock<.45);
  g.fields=[{x:970,y:612,radius:55}];
  g.see(ally);
  assert.equal(ally.target,null);
  g.fields=[];
  Object.assign(ally,{x:1550,y:330});
  Object.assign(victim,{x:1650,y:330});
  g.see(ally);
  assert.equal(ally.target,null);
});

test('续航失联期间不穿墙、不补发，医疗出局后停止恢复',()=>{
  const g=setup(), [a,,,medic]=g.units;
  medic.used=1;
  a.hp=30;
  Roles.decide(g,medic);
  Roles.tickUnit(g,a);
  assert.equal(a.hp,34);
  Object.assign(a,{x:1550,y:330});
  Object.assign(medic,{x:1650,y:330});
  g.time+=.5;
  Roles.tickUnit(g,a);
  assert.equal(a.hp,34);
  Object.assign(a,{x:1647,y:330});
  g.time+=.5;
  Roles.tickUnit(g,a);
  assert.equal(a.hp,38);
  medic.hp=0;
  g.time+=.5;
  Roles.tickUnit(g,a);
  assert.equal(a.hp,38);
});

test('烟幕预判队友下一段路线，队友即将进入射界时保留技能',()=>{
  const g=setup(), [a,b,,,smoke,t]=g.units;
  a.hp=40;
  a.target=t;
  smoke.used=2;
  // 从射线侧面走入烟幕范围。仅仅拉远距离，已不能让友方射线失效。
  Object.assign(b,{x:700,y:410,moving:true,speed:110,route:[{x:700,y:612}]});
  assert.ok(Nav.dist(b,t)>420);
  Roles.decide(g,smoke);
  assert.equal(g.fields.length,0);
  assert.equal(smoke.used&1,0);
  b.route=[{x:670,y:410}];
  g.time+=2;
  a.evade=0;
  Roles.decide(g,smoke);
  assert.equal(g.fields[0].protect,a.id);
});

test('断开时间足够但全员已无法抵达时提前撤离，近处仍有人就继续回防',()=>{
  for (const near of [true,false]) {
    const g=setup();
    g.link={...Port.sites[1]};
    g.phase='linked';
    g.carrier=null;
    g.clock=8;
    if (near) Object.assign(g.units[6],g.link);
    g.coverRelay();
    g.objective();
    assert.equal(g.withdrawing,!near);
    if (near) assert.equal(g.action.id,6);
    else assert.ok(g.parties[1].every(u=>u.task==='撤离保枪'));
  }
});

test('无接触时霜序不提前消耗冰哨，广播后在目标附近布防',()=>{
  const g=setup(), u=g.units[7];
  g.age=g.alarmAt-.1;
  g.plan(u,[]);
  Object.assign(u,g.site);
  Roles.decide(g,u);
  assert.equal(g.zones.length,0);
  g.age=g.alarmAt+.1;
  Roles.decide(g,u);
  assert.equal(g.zones[0].kind,'alarm');
  assert.ok(Nav.clear(g.zones[0],u));
});

test('队友仍能交火时先掩渡，重伤撤离时才投烟',()=>{
  const g=setup(), [a,,,,smoke,t]=g.units;
  a.hp=40;
  a.target=t;
  t.target=a;
  Roles.decide(g,smoke);
  assert.equal(smoke.used,2);
  assert.ok(a.evade>0);
  assert.equal(g.fields.length,0);
  g.time+=1.2;
  a.evade=0;
  Roles.decide(g,smoke);
  assert.equal(smoke.used,3);
  assert.equal(g.fields[0].protect,a.id);
});

test('烟幕只依据旧接敌位置复查，保护读条，其他队友进场时撤烟',()=>{
  const g=setup(), [a,b,,,smoke,t]=g.units;
  a.hp=40;
  a.target=t;
  smoke.used=2;
  Roles.decide(g,smoke);
  const f=g.fields[0];
  assert.equal(f.contact.x,1120);
  t.x=1770;
  assert.equal(f.contact.x,1120);
  assert.ok(Roles.keepScreen(g,f));
  g.time+=.5;
  g.action={id:a.id};
  assert.ok(Roles.keepScreen(g,f));
  g.time+=.5;
  g.action=null;
  assert.equal(Roles.keepScreen(g,f),false);
  assert.equal(b.alert.id,t.id);
  assert.equal(g.events.at(-1).type,'clearSmoke');
  g.fields=[];
  g.see(b);
  assert.notEqual(b.target,t);
});
