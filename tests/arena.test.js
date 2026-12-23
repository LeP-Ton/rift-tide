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
  const [x,y]=Port.fountain;
  assert.equal(Nav.clear(Port.point(x-60,y),Port.point(x+60,y)),false);
  assert.equal(Nav.clear(...Port.sites),false);
  assert.ok(Nav.path(...Port.sites).length>2);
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

test('双方均可穿过十处建筑的外门和内门，墙体和家具不可穿过',()=>{
  const center=([x,y,w,h])=>Port.point(x+w/2,y+h/2);
  assert.equal(Port.rooms.length,10);
  assert.equal(Port.rooms.reduce((sum,room)=>sum+room.entries.length,0),44);
  assert.equal(Port.rooms.reduce((sum,room)=>sum+room.passages.length,0),10);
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
      const width=Math.max(box[2],box[3])*Port.scale;
      assert.ok(width>=68,room.title);
      const radius=Math.min(50,width/2-2);
      assert.ok(Nav.clear({x:p.x-dx,y:p.y-dy},{x:p.x+dx,y:p.y+dy},radius),room.title);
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
  const plan=[...Port.posts.flat(),...Object.values(Port.lanes).flat().flatMap(route=>route.points),...Object.values(Port.hold).flat()];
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
  assert.deepEqual([Port.width,Port.height],[3840,2832]);
  const depth=Array.from({length:5}).reduce((sum,_,i)=>sum+Nav.dist(Port.spawn(true,i),Port.spawn(false,i))/5,0);
  assert.ok(depth>1500);
  assert.equal(Port.sites[1].x-Port.sites[0].x,1904);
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
  for (const x of [395,1470]) assert.ok(Nav.clear(Port.point(x,721),Port.point(x,886),50));
  for (const [x,y,offset] of [[819,781,68],[1078,643,56]]) {
    for (const side of [-1,1]) {
      const cx=x+side*offset;
      assert.ok(Nav.clear(Port.point(cx,y-54),Port.point(cx,y+54),50));
    }
  }
});

test('两翼主厅、侧廊及前厅净宽达标，钟楼和仓库隔巷相通',()=>{
  const room=id=>Port.rooms.find(r=>r.id===id);
  for (const id of ['market','depot']) {
    const {box:[,,w,h],zones:[gallery,main,lobby]}=room(id);
    // 折角建筑按两个方向各自最宽处验收，退台单独按室外验证。
    assert.ok((w-2*Port.thickness)*Port.scale>=512);
    assert.ok((h-2*Port.thickness)*Port.scale>=520);
    assert.ok(gallery.box[2]*Port.scale>=150);
    assert.ok(main.box[2]*Port.scale>=340);
    assert.ok(lobby.box[3]*Port.scale>=160);
  }
  const east=room('tower').entries.find(e=>e.side==='E').box;
  const west=room('depot').entries.find(e=>e.side==='W').box;
  assert.deepEqual([east[1],east[3]],[west[1],west[3]]);
  const gap=west[0]-east[0]-east[2], mid=west[0]-gap/2;
  assert.ok(gap*Port.scale>=72);
  assert.equal(Port.place(Port.point(mid,714)),'室外');
  assert.ok(Nav.clear(Port.point(mid,610),Port.point(mid,860),32));
  assert.ok(Nav.clear(Port.point(1145,714),Port.point(1265,714),40));
});

test('重构区域的露台位于室外，分区和门槛与实际墙体一致',()=>{
  const rebuilt=Port.rooms.filter(r=>r.yard);
  assert.equal(rebuilt.length,4);
  assert.equal(new Set(rebuilt.map(r=>r.cut[0])).size,4);
  for (const room of rebuilt) {
    const [x,y,w,h]=room.yard;
    const p=Port.point(x+w/2,y+h/2);
    assert.ok(Nav.free(p.x,p.y,14));
    assert.equal(Port.place(p),'室外');
    assert.equal(room.parts.reduce((sum,[,,a,b])=>sum+a*b,0)+w*h,room.box[2]*room.box[3]);
    for (const {box:[a,b,s,d]} of [...room.zones,...room.entries,...room.passages]) {
      for (const l of [a+.1,a+s-.1]) for (const t of [b+.1,b+d-.1]) {
        assert.equal(Port.roomAt(Port.point(l,t)),room,room.title);
      }
    }
    for (const {box:[a,b,s,d],side} of room.entries) {
      const [dx,dy]={N:[0,-14],S:[0,14],E:[14,0],W:[-14,0]}[side];
      const q=Port.point(a+s/2+dx,b+d/2+dy);
      assert.notEqual(Port.roomAt(q),room,room.title);
    }
  }
});

test('出生阵形各有纵深，站位与区域之间互不镜像并保留通行空间',()=>{
  for (const side of [false,true]) {
    const points=Array.from({length:5},(_,slot)=>Port.spawn(side,slot));
    assert.equal(new Set(points.map(p=>p.y)).size,5);
    assert.ok(new Set(points.map(p=>Port.zoneAt(p))).size>=3);
    for (const p of points) {
      assert.equal(Port.roomAt(p).id,side?'freight':'hall');
      assert.ok(Nav.free(p.x,p.y,24));
      assert.ok(points.every(q=>q===p || Nav.dist(p,q)>110));
    }
  }
  assert.deepEqual(Port.sites.map(p=>[p.x,p.y]),[[944,960],[2848,1104]]);
});

test('开局分守沿用各自出生侧，两翼位置依次轮换且不提前读取目标区',()=>{
  const sites=new Set();
  // 战斗消耗的随机数会改变后续目标区。保留原种子，再用相同分守轮次覆盖另一侧。
  for (const seed of [2400,2404,2408]) {
    const game=new Arena.Match(League.fresh(),2,seed);
    for (let i=0;i<6;i++) {
      const positions=Port.posts[i%Port.posts.length];
      sites.add(game.site.name);
      for (const u of game.units.filter(u=>u.team!==game.attack)) {
        const p=Port.point(...positions[u.slot]);
        assert.equal(u.approach,null);
        assert.ok(Math.abs(p.x-u.goals[0].x)<=39 && Math.abs(p.y-u.goals[0].y)<=39);
      }
      while (game.round===i+1) game.step();
    }
  }
  assert.equal(sites.size,2);
});

test('出生区两侧的四座边厅被实际使用，进攻和防守均会走出旧边界',()=>{
  const visits=new Set(), edges=new Set(), farDoors=new Set();
  for (const seed of [1630860450,715091,4724]) {
    const game=new Arena.Match(League.fresh(),2,seed);
    while (game.phase!=='done') {
      game.step();
      if (game.phase!=='live' || game.tick%5) continue;
      for (const u of game.units) {
        if (!u.hp) continue;
        visits.add(Port.roomAt(u)?.id);
        const x=u.x/Port.scale,y=u.y/Port.scale;
        if (u.team!==game.attack) {
          if (x<300 && y<392) farDoors.add('海图馆西门');
          if (x>1656 && y<446) farDoors.add('信号站东门');
        }
        if (x<360 || x>1560) edges.add((game.attack===u.team?'攻':'守')+(x<360?'西':'东'));
      }
    }
  }
  for (const id of ['charts','signal','fish','works']) assert.ok(visits.has(id),id);
  assert.deepEqual(edges,new Set(['攻西','攻东','守西','守东']));
  assert.deepEqual(farDoors,new Set(['海图馆西门','信号站东门']));
});

test('同队分路会轮换，不同路径共用同一入口时最多安排两人',()=>{
  const seen={A:new Set(),B:new Set()};
  for (let i=0;i<10;i++) {
    const game=new Arena.Match(League.fresh(),i%5,4666+i*9347);
    // 检查每轮开局。比赛结束时 lastRoutes 仅保留每队每区的最后一次选择。
    while (game.phase!=='done') {
      const round=game.round, name=game.site.name;
      const picks=game.lastRoutes[game.attack][name];
      assert.equal(new Set(picks).size,5);
      for (const option of picks) {
        seen[name].add(option.title);
        assert.ok(picks.filter(p=>p.group===option.group).length<=2);
      }
      while (game.round===round && game.phase!=='done') {
        game.step();
        assert.ok(game.time<1400);
      }
    }
    assert.ok(game.rounds.length>=7);
  }
  for (const name of ['A','B']) assert.deepEqual(seen[name],new Set(Port.lanes[name].map(o=>o.title)));
});
