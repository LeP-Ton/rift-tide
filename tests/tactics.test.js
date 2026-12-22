'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
for (const file of ['port','navigation','league','match']) require('../src/'+file);

function setup() {
  const game = new Arena.Match(League.fresh(),2,2);
  game.phase = 'live';
  game.clock = 60;
  game.age = 10;
  game.alarmAt = 9;
  return game;
}

test('远端哨保留原路线，接入或减员后提前回防，两区都能到达防守位',()=>{
  for (const site of Port.sites) for (const cause of ['接入','减员','轮换']) {
    const g = setup();
    g.site = site;
    const guards = g.units.filter(u=>u.team!==g.attack);
    const sentry = guards.find(u=>u.slot===(site.name==='A' ? 4 : 0));
    const route = sentry.goals;
    for (const u of guards) g.rotate(u);
    assert.equal(guards.filter(u=>u.rotation).length,4);
    assert.equal(sentry.goals,route);
    if (cause==='接入') g.action = {id:g.carrier};
    if (cause==='减员') g.alive[sentry.team] = 3;
    if (cause==='轮换') g.age = 18;
    g.rotate(sentry);
    for (const u of guards) {
      assert.ok(u.rotation);
      const goal = u.goals[0];
      assert.ok(Nav.free(goal.x,goal.y));
      assert.ok(Nav.path(u,goal).length);
    }
  }
});

test('接入和断开都拒绝过晚起手，已经开始的断开会继续到完成',()=>{
  const g = setup();
  Object.assign(g.units[g.carrier],g.site);
  g.clock = 2.56;
  g.objective();
  assert.equal(g.action,null);
  g.clock = 2.6;
  g.objective();
  assert.equal(g.action.id,g.carrier);
  for (let i=1;i<65;i++) g.objective();
  assert.equal(g.phase,'linked');
  const runner = g.runner;
  Object.assign(runner,g.link);
  g.clock = 3.6;
  for (let i=0;i<90;i++) {
    g.objective();
    g.clock -= Arena.DT;
  }
  assert.equal(g.rounds[0].reason,'中继已断开');

  const late = setup();
  late.phase = 'linked';
  late.link = {...late.site};
  late.carrier = null;
  late.clock = 3.56;
  Object.assign(late.units[5],late.link);
  late.objective();
  assert.equal(late.action,null);
  assert.equal(late.units[5].task,'撤离保枪');
  assert.ok(late.units[5].goals.length);
});

test('断开员出局后由其余存活队员接替，进度从头开始',()=>{
  const g = setup();
  g.phase = 'linked';
  g.carrier = null;
  g.link = {...g.site};
  g.clock = 8;
  g.assignRunner();
  const first = g.runner;
  first.hp = 0;
  g.action = {id:first.id,spent:3,duration:3.6};
  const next = g.units.find(u=>u.team!==g.attack && u.hp);
  Object.assign(next,g.link);
  g.objective();
  assert.equal(g.runner,next);
  assert.equal(g.action.id,next.id);
  assert.equal(g.action.spent,Arena.DT);
});

test('回收按可通行路程估时，墙后近邻不会挤掉同侧队员',()=>{
  const g = setup();
  // 喷泉阻挡两点之间的直线。另一名队员与中继器同侧，直线略远但实际路程短。
  const [x,y] = Port.fountain;
  g.carrier = null;
  g.dropped = Port.point(x-44,y);
  const [a,b] = g.units;
  Object.assign(a,Port.point(x+44,y),{speed:100});
  Object.assign(b,Port.point(x-44,y+91),{speed:100});
  assert.ok(Nav.dist(a,g.dropped)<Nav.dist(b,g.dropped));
  assert.ok(!Nav.clear(a,g.dropped) && Nav.clear(b,g.dropped));
  g.objective();
  assert.equal(b.goals[0],g.dropped);
  assert.equal(g.units.filter(u=>u.goals[0]===g.dropped).length,1);
});

test('计分保留定级与表现权重，极端表现也不会反向计分',()=>{
  for (const won of [true,false]) for (const games of [0,5,6,25]) {
    for (const form of [-1,-.54,0,.7880583333333333,1]) {
      const p = League.points(won,form,games);
      assert.equal(p.raw,Math.round(((won?18:-18)+42*form)*(games<6?1.55:1)));
      assert.equal(p.delta,won ? Math.max(1,p.raw) : Math.min(-1,p.raw));
    }
  }
});

test('胜负保底仍受天梯分上下界约束',()=>{
  for (const won of [true,false]) {
    const g = setup();
    g.score = won ? [7,0] : [0,7];
    Object.assign(g.units[0],won ? {deaths:7} : {kills:7});
    const p = League.fresh();
    assert.equal(League.settle(p,g).recent[0].change,won ? 1 : -1);
    p.rating = won ? 2150 : 650;
    assert.equal(League.settle(p,g).recent[0].change,0);
  }
});
