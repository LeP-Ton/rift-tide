'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for (const file of ['port','navigation','league','match']) require('../src/'+file);

function setup() {
  const g=new Arena.Match(League.fresh(),2,735);
  Object.assign(g,{phase:'live',time:5,age:2,clock:73,carrier:2});
  for (const u of g.units) Object.assign(u,{x:820+u.team*300,y:612,angle:u.team?Math.PI:0,wait:0});
  return g;
}

test('十人图鉴提供独立简介和反制说明',()=>{
  for (const key of ['intro','counter']) {
    const texts=Roles.roster.map(r=>r[key]);
    assert.equal(new Set(texts).size,10);
    assert.ok(texts.every(t=>t.length>10));
  }
});

test('突进保留任务，普通位移不能穿墙，操作中不能移动',()=>{
  const g=setup(),[a,,,,,t]=g.units;
  const goals=a.goals;
  a.target=t;
  Roles.decide(g,a);
  assert.ok(a.x>820 && Nav.free(a.x,a.y));
  assert.equal(a.goals,goals);
  assert.deepEqual(a.route,[]);
  g.action={id:a.id};
  assert.equal(Tactics.shift(g,a,t,'dash'),false);
  g.action=null;
  Object.assign(a,{x:1550,y:330});
  const p={x:1650,y:330};
  assert.ok(!Nav.clear(a,p));
  assert.equal(Tactics.shift(g,a,p,'dash'),false);
  assert.equal(Tactics.shift(g,a,p,'return'),false);
});

test('归迹只能返回自己的有效归点，敌方拆除后无法返回',()=>{
  for (const broken of [true,false]) {
    const g=setup(),[a,,,,,fox]=g.units;
    fox.target=a;
    Roles.decide(g,fox);
    const p=fox.anchor;
    assert.ok(Nav.dist(fox,p)>10);
    g.time+=1.2;
    if (broken) {
      g.devices=g.devices.filter(d=>d.kind==='anchor');
      Tactics.engageDevice(g,a);
      assert.equal(p.hp,0);
    }
    fox.hp=35;
    Roles.decide(g,fox);
    assert.equal(Nav.dist(fox,p)===0,!broken);
  }
});

test('阵营快照不随失联目标移动，过期和换回合会清空',()=>{
  const g=setup(),[a,b,,,,t]=g.units;
  Tactics.report(g,a,t);
  t.x+=100;
  assert.equal(Tactics.contact(g,b).x,1120);
  assert.equal(Tactics.contact(g,t),undefined);
  g.time+=2;
  assert.equal(Tactics.contact(g,b),undefined);
  Tactics.report(g,a,t);
  g.startRound();
  assert.equal(g.intel[0].size,0);
  assert.equal(g.intel[1].size,0);
});

test('假情报可误导震波，击碎诱饵后立即清除且不计击杀',()=>{
  const g=setup(),[a,,,,,,breach]=g.units;
  const d=Tactics.deploy(g,a,a,'lure',1,2);
  Tactics.engageDevice(g,breach);
  assert.equal(Tactics.contact(g,breach).id,-1);
  Roles.decide(g,breach);
  assert.equal(g.waves.length,1);
  assert.equal(breach.target,null);
  g.time+=.4;
  Tactics.engageDevice(g,breach);
  assert.equal(d.hp,0);
  assert.equal(Tactics.contact(g,breach),undefined);
  assert.equal(breach.kills,0);
  assert.equal(a.hp,100);
});

test('探针不能透烟扫描，击毁后不再脉冲',()=>{
  const g=setup(),[a,,scout,,,t]=g.units;
  const d=Tactics.deploy(g,scout,a,'probe',1,4,310);
  g.fields=[{x:970,y:612,radius:50}];
  Tactics.scan(g,d);
  assert.equal(t.marked,0);
  g.fields=[];
  Tactics.engageDevice(g,t);
  g.time+=1.1;
  Tactics.tick(g);
  assert.equal(g.devices.length,0);
  assert.equal(t.marked,0);
});

test('低矮掩体双向遮挡，消耗两次射击后消失',()=>{
  const g=setup(),[a,,,,,t]=g.units;
  Tactics.deploy(g,a,{x:970,y:612},'cover',2,4,30);
  assert.ok(!Tactics.visible(g,a,t) && !Tactics.visible(g,t,a));
  Tactics.engageDevice(g,t);
  Tactics.engageDevice(g,t);
  assert.ok(!Tactics.visible(g,a,t));
  t.cooldown=0;
  Tactics.engageDevice(g,t);
  assert.ok(Tactics.visible(g,a,t));
});

test('幕墙采用有限线段，耗尽停机，恢复燃料后可重新开启',()=>{
  const g=setup(),[a,,,,,,,,,v]=g.units;
  v.target=a;
  g.action={id:5};
  Roles.decide(g,v);
  const d=g.devices[0];
  Tactics.tick(g);
  assert.ok(d.on && !Tactics.visible(g,v,a));
  assert.ok(Tactics.visible(g,{x:820,y:812},{x:1120,y:812})===Nav.clear({x:820,y:812},{x:1120,y:812}));
  for (let i=0;i<52;i++) { g.time+=.04; Tactics.tick(g); }
  assert.ok(!d.on && Tactics.visible(g,v,a));
  for (let i=0;i<50;i++) { g.time+=.04; Tactics.tick(g); }
  assert.ok(d.on);
});

test('震波瞄准施法时的方向，离开预警带可躲避',()=>{
  const g=setup(),[a,b,,,,,v]=g.units;
  Tactics.wave(g,v,a,'quake',42,.6);
  assert.ok(Tactics.dodge(g,a));
  a.y+=115;
  g.time+=.61;
  Tactics.tick(g);
  assert.equal(a.jam,0);
  assert.ok(b.jam>g.time);
  assert.equal(g.waves.length,0);
});

test('一次屏障、系命与死亡结算各自只触发一次，救护视线可被切断',()=>{
  for (const blocked of [true,false]) {
    const g=setup(),[,b,,medic,,t]=g.units;
    Object.assign(b,{hp:20,shield:0,guard:6,bond:7,rescuer:medic,x:1010});
    if (blocked) g.fields=[{x:910,y:612,radius:42}];
    g.damage(t,b,30);
    assert.equal(b.hp,20);
    g.damage(t,b,30);
    assert.equal(b.hp,blocked?0:1);
    g.damage(t,b,30);
    g.damage(t,b,30);
    assert.equal(b.deaths,1);
    assert.equal(t.kills,1);
    assert.equal(g.alive[b.team],4);
  }
});

test('持续火区先预警再伤害，击倒携带者正常掉落，不伤害同伴',()=>{
  const g=setup(),[a,,,,,,,,v]=g.units;
  g.carrier=a.id;
  Object.assign(a,{hp:12,shield:0});
  Object.assign(v,{target:a,energy:5});
  Roles.decide(g,v);
  Object.assign(g.units[6],{x:a.x,y:a.y});
  Roles.tickZones(g);
  assert.equal(a.hp,12);
  g.time+=.76;
  Roles.tickZones(g);
  assert.equal(a.hp,1);
  Roles.tickZones(g);
  assert.equal(a.hp,1);
  g.time+=.5;
  Roles.tickZones(g);
  assert.equal(a.hp,0);
  assert.equal(g.units[6].hp,100);
  assert.equal(g.carrier,null);
  assert.equal(g.dropped.x,a.x);
});

test('跨区回收冰哨只允许重布一次，警戒与装置共享存活状态',()=>{
  const g=setup(),[a,,,,,,,s]=g.units;
  s.target=a;
  Roles.decide(g,s);
  const d=g.devices[0];
  assert.equal(d,g.zones[0]);
  g.time+=3;
  s.x=1400;
  Tactics.tick(g);
  assert.equal(d.x,1400);
  s.x=820;
  Tactics.tick(g);
  assert.equal(d.x,1400);
  d.hp=0; d.until=g.time;
  Roles.tickZones(g);
  assert.equal(g.zones.length,0);
});

test('战术跟进只对附近接敌队员生效，读条与断开任务优先',()=>{
  const g=setup(),[a,b,c,,,t]=g.units;
  g.action={id:c.id};
  b.target=t;
  Tactics.signal(g,a,t,'突破');
  assert.ok(Tactics.advanceOrder(g,b));
  assert.equal(c.order,null);
  g.runner=b;
  assert.ok(!Tactics.advanceOrder(g,b));
  g.runner=null;
  g.time+=2;
  assert.ok(!Tactics.advanceOrder(g,b));
});

test('狐影只在同伴可以补枪时换角，单独遭遇时保留射线',()=>{
  for (const crossfire of [true,false]) {
    const g=setup(),[a,,,,,fox,ally]=g.units;
    Object.assign(fox,{energy:5,target:a});
    if (crossfire) ally.target=a;
    Roles.decide(g,fox);
    assert.equal(fox.used,4);
    assert.equal(g.events.some(e=>e.type==='shift' && e.kind==='ambush'),crossfire);
    assert.ok(fox.evade>0 && Tactics.visible(g,fox,a));
  }
});

test('挑战奖励只给亲自击倒指定目标的岩脊',()=>{
  for (const same of [true,false]) {
    const g=setup(),[,duelist,,,,a,b]=g.units;
    Object.assign(duelist,{used:1,target:a});
    Roles.decide(g,duelist);
    g.damage(duelist,same?a:b,200);
    assert.equal(duelist.guard>g.time,same);
  }
});

test('读条不被友方报点、敌方震波预警或设备吸引打断',()=>{
  const g=setup(),[a,b,,,,t]=g.units;
  g.action={id:b.id};
  Tactics.wave(g,t,b,'shock',40,.6);
  Tactics.deploy(g,t,t,'anchor',1,3);
  Tactics.signal(g,a,t,'突破');
  Tactics.engageDevice(g,b);
  assert.equal(Tactics.dodge(g,b),false);
  assert.equal(b.order,null);
  assert.equal(b.cooldown,0);
  assert.equal(g.devices[0].hp,1);
});

test('换回合同时清理情报、装置、区域、待触发震波和临时状态',()=>{
  const g=setup(),[a,,,,,t]=g.units;
  Tactics.wave(g,a,t,'shock',38,.4);
  g.zones.push(Tactics.deploy(g,t,t,'frost',2,4,150));
  Tactics.report(g,a,t);
  Object.assign(a,{probed:12,guard:9,order:{until:8},anchor:g.devices[0],bond:12});
  g.startRound();
  for (const list of [g.zones,g.waves,g.devices,g.fields]) assert.equal(list.length,0);
  assert.equal(g.intel[0].size,0);
  assert.deepEqual([a.probed,a.guard,a.order,a.anchor,a.bond],[0,0,null,null,0]);
});
