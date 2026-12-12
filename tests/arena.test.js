'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
for (const file of ['port','navigation','league','match']) require('../src/'+file);

function play(seed, skill = 2, profile = League.fresh()) {
  const game = new Arena.Match(profile,skill,seed);
  while (game.phase !== 'done') {
    game.step();
    assert.ok(game.time < 1400);
  }
  return game;
}

test('初始玩家档位不泄露给匹配器，两侧电脑实力偏移均值为零',()=>{
  for (const rating of [650,1400,2150]) {
    const p = {...League.fresh(),rating};
    const cases = League.strengths.map((v,i)=>new Arena.Match(p,i,321).pair);
    for (const pair of cases) {
      assert.deepEqual(pair.values.slice(1),cases[0].values.slice(1));
      assert.equal(pair.values.slice(5).reduce((a,b)=>a+b)/5, pair.center);
      assert.equal(pair.values.slice(1,5).reduce((a,b)=>a+b)/4, pair.center);
      assert.equal(new Set(pair.values.slice(5)).size,5);
      assert.ok(pair.center >= 800 && pair.center <= 2000);
    }
  }
});

test('排名、胜率、个人表现各自能同向影响匹配值',()=>{
  function get(rating,won,form) {
    return League.evaluate({rating,recent:Array.from({length:20},()=>({won,form}))});
  }
  const standard = get(1400,true,0);
  assert.ok(get(1700,true,0).rank < standard.rank);
  assert.ok(get(1700,true,0).rankBonus > standard.rankBonus);
  assert.ok(get(1700,true,0).target > standard.target);
  assert.ok(get(1400,false,0).target < standard.target);
  assert.ok(get(1400,true,1).target > standard.target);
  assert.equal(League.evaluate(League.fresh()).target,1400);
});

test('同种子重演完全相同，全部回合打完才形成一份新档案',()=>{
  const p = League.fresh();
  const a = play(213467,3,p), b = play(213467,3,p);
  assert.deepEqual(a.rounds,b.rounds);
  assert.deepEqual(a.events,b.events);
  assert.deepEqual(League.settle(p,a),League.settle(p,b));
  assert.equal(p.games,0);
  assert.equal(League.settle(p,a).games,1);
  const before = a.time;
  a.step();
  assert.equal(before,a.time);
});

test('建筑物遮挡视线，各队出生点到两个目标都有可通行路径',()=>{
  assert.equal(Nav.clear(Port.point(535,320),Port.point(663,320)),false);
  const game = new Arena.Match(League.fresh(),1,139);
  for (const u of game.units) for (const site of Port.sites) {
    let prev = u;
    for (const goal of Nav.path(u,site)) {
      assert.ok(Nav.clear(prev,goal,12));
      assert.ok(Nav.free(goal.x,goal.y));
      prev = goal;
    }
    assert.deepEqual(prev,site);
  }
});

test('多场跨档回归验证位置、护盾、收支、行动、攻守交换、比分和天梯窗口',()=>{
  let p = League.fresh();
  const seen = new Set();
  for (let i=0;i<25;i++) {
    const game = new Arena.Match(p,i%5,839024+i*98733);
    let frame = 0, serial = 0;
    while (game.phase !== 'done') {
      game.step();
      assert.ok(++frame < 35000);
      if (game.serial !== serial) {
        for (const e of game.events) if (e.id > serial) seen.add(e.type);
        serial = game.serial;
      }
      if (frame%17) continue;
      for (const u of game.units) {
        assert.ok(Nav.free(u.x,u.y,10),'发现越界坐标 '+u.x+','+u.y);
        assert.ok(u.hp>=0 && u.hp<=100 && u.shield>=0 && u.shield<=70);
        assert.ok(u.credits>=0 && u.credits<=9000);
      }
      assert.equal(game.units.filter(u=>u.hp>0).length,game.alive[0]+game.alive[1]);
      assert.equal(Number(game.carrier!==null)+Number(!!game.link)+Number(!!game.dropped),1);
    }
    assert.equal(Math.max(...game.score),7);
    assert.equal(game.score[0]+game.score[1],game.rounds.length);
    assert.ok(game.rounds.slice(0,6).every(r=>r.attack===0));
    assert.ok(game.rounds.slice(6,12).every(r=>r.attack===1));
    assert.equal(game.units.reduce((s,u)=>s+u.kills-u.deaths,0),0);
    p = League.settle(p,game);
  }
  assert.equal(p.games,25);
  assert.equal(p.recent.length,20);
  for (const name of ['pickup','link','ability','win','signal','out']) assert.ok(seen.has(name),name);
});

test('传输倒计时结束、守住目标、完成断开和接入后进攻队全灭的判定',()=>{
  for (const condition of ['传输','防守','断开','接入后']) {
    const game = new Arena.Match(League.fresh(),0,777);
    game.phase = condition==='防守' ? 'live' : 'linked';
    game.link = condition==='防守' ? null : {...Port.sites[0]};
    game.clock = ['断开','接入后'].includes(condition) ? 8 : .01;
    if (condition==='断开') {
      Object.assign(game.units[5],game.link);
      game.action = {id:5,spent:3.59,duration:3.6};
    }
    if (condition==='接入后') {
      for (const u of game.units.slice(0,5)) u.hp=0;
      game.alive[0]=0;
    }
    game.step();
    if (condition==='接入后') assert.equal(game.phase,'linked');
    else assert.equal(game.rounds[0].reason,{'传输':'中继传输完成','防守':'守住目标','断开':'中继已断开'}[condition]);
  }
});

test('双方均可穿过六处建筑的外门和内门，墙体和家具不可穿过',()=>{
  const center=([x,y,w,h])=>Port.point(x+w/2,y+h/2);
  assert.equal(Port.rooms.length,6);
  assert.equal(Port.rooms.reduce((sum,room)=>sum+room.entries.length,0),26);
  assert.equal(Port.rooms.reduce((sum,room)=>sum+room.passages.length,0),8);
  for (const room of Port.rooms) {
    for (const box of [...room.items,...room.segments]) {
      assert.ok(box[2]>0 && box[3]>0,room.title+' 的墙体或家具尺寸异常');
      const p=center(box);
      assert.ok(!Nav.free(p.x,p.y,0),room.title);
    }
    for (const {box} of [...room.entries,...room.passages]) {
      const p=center(box);
      assert.equal(Port.roomAt(p),room);
      const dx=box[2]<box[3] ? 52:0, dy=dx ? 0:52;
      // 检查门两侧的净空，不让柜台、货箱或相邻建筑卡在出入口。
      assert.ok(Nav.clear({x:p.x-dx,y:p.y-dy},{x:p.x+dx,y:p.y+dy},50),room.title);
      for (const side of [true,false]) {
        let prev=Port.spawn(side,2);
        for (const q of Nav.path(prev,p)) {
          assert.ok(Nav.clear(prev,q,12),room.title);
          prev=q;
        }
        assert.deepEqual(prev,p);
      }
    }
  }
});

test('扩大世界后所有预设路径点可行走，随机偏移只计算一次坐标比例',()=>{
  const game=new Arena.Match(League.fresh(),2,4177);
  const plan=[...Port.posts,...Object.values(Port.lanes).flat(2),...Object.values(Port.hold).flat()];
  const points=[...Port.sites,...plan.map(pair=>Port.point(...pair))];
  for (const p of points) {
    assert.ok(Nav.free(p.x,p.y,14),JSON.stringify(p));
    for (const radius of [14,17,39,110]) {
      const q=game.scatter(p,radius);
      assert.ok(Math.abs(q.x-p.x)<=radius && Math.abs(q.y-p.y)<=radius);
      assert.ok(Nav.free(q.x,q.y,14));
    }
  }
});

test('扩建后的出生纵深、分区名称、两翼走廊与中场环道',()=>{
  assert.deepEqual([Port.width,Port.height],[2400,1920]);
  const depth=Port.lanes.A.reduce((sum,_,i)=>sum+Nav.dist(Port.spawn(true,i),Port.spawn(false,i))/5,0);
  assert.ok(depth>Nav.dist(...Port.sites));
  for (const room of Port.rooms) {
    for (const zone of room.zones||[]) {
      const [x,y,w,h]=zone.box;
      const p=Port.point(x+w/2,y+h/2);
      assert.ok(Nav.free(p.x,p.y));
      assert.equal(Port.zoneAt(p),zone);
      assert.equal(Port.place(p),room.title+' · '+zone.title);
    }
  }
  // 直径 100 个世界单位的净空仅作空间验收，不改变模拟里的半径。
  for (const x of [115,1085]) assert.ok(Nav.clear(Port.point(x,555),Port.point(x,665),50));
  for (const x of [463,737]) {
    for (const side of [-1,1]) {
      const cx=x+side*61;
      assert.ok(Nav.clear(Port.point(cx,480),Port.point(cx,588),50));
    }
  }
});
