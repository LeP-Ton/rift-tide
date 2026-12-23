'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for (const file of ['port','navigation','league','match']) require('../src/'+file);

function field() {
  const g=new Arena.Match(League.fresh(),2,735,false,Arena.defaultSquad,true);
  Object.assign(g,{phase:'live',clock:75});
  for (const u of g.units) u.wait=999;
  Object.assign(g.units[0],{x:820,y:612,angle:0});
  return g;
}
function run(g,n,input={}) {
  g.input=input;
  for (let i=0;i<n;i++) g.step();
}

test('普通场保持手动，空输入不移动、不瞄准、不攻击、不自动接入',()=>{
  const g=field(),u=g.units[0];
  Object.assign(g.units[5],{x:1020,y:612});
  run(g,40);
  assert.deepEqual([u.x,u.y,u.angle,u.used,u.damage,g.carrier],[820,612,0,0,0,0]);
  Object.assign(u,{x:g.site.x,y:g.site.y});
  run(g,80);
  assert.equal(g.action,null);
  assert.equal(g.link,null);
});

test('斜向不加速，静步降速，墙体阻止移动和射击，队友信号不改变准星',()=>{
  const g=field(),u=g.units[0],v=g.units[5],step=u.speed*Arena.DT;
  run(g,1,{x:1,y:1,angle:.5});
  assert.ok(Math.abs(Nav.dist(u,{x:820,y:612})-step)<1e-6);
  const x=u.x;
  run(g,1,{x:1,walk:true});
  assert.ok(u.quiet && u.x-x<step*.6);
  Object.assign(u,{x:1550,y:330});
  Object.assign(v,{x:1650,y:330});
  Object.assign(g.units[1],{x:1520,y:330});
  Tactics.signal(g,g.units[1],v,'测试');
  assert.equal(u.angle,.5);
  assert.ok(!Player.known(g,v));
  run(g,30,{x:1,angle:0,fire:true});
  assert.ok(Nav.free(u.x,u.y) && u.x<1650);
  assert.equal(u.damage,0);
  assert.ok(g.player.mag[0]<24);
});

test('射线命中最近敌人，烟幕阻挡伤害，装置可被瞄准摧毁',()=>{
  const g=field(),u=g.units[0],a=g.units[5],b=g.units[6];
  Object.assign(a,{x:1030,y:612});
  Object.assign(b,{x:970,y:612});
  run(g,1,{fire:true,angle:Math.PI/2});
  assert.equal(u.damage,0);
  run(g,7);
  run(g,1,{fire:true,aim:true,angle:0});
  assert.ok(b.hp<100 && a.hp===100);
  const dealt=u.damage;
  g.fields.push({x:890,y:612,radius:35,until:g.time+1});
  u.cooldown=0;
  Player.advance(g,u);
  assert.equal(u.damage,dealt);
  g.fields=[];
  const d=Tactics.deploy(g,a,{x:920,y:612},'alarm',1,3);
  u.cooldown=0;
  run(g,1,{fire:true});
  assert.equal(d.hp,0);
  assert.equal(u.damage,dealt);
});

test('切枪中断换弹，弹匣独立，近战有射程上限',()=>{
  const g=field(),p=g.player;
  run(g,1,{fire:true});
  run(g,1,{reload:true});
  assert.ok(p.reload);
  run(g,1,{slot:1});
  assert.equal(p.reload,0);
  run(g,7);
  run(g,1,{fire:true});
  assert.deepEqual(p.mag,[23,11,0]);
  run(g,1,{reload:true});
  run(g,30);
  assert.deepEqual(p.mag,[23,12,0]);
  assert.deepEqual(p.reserve,[96,47,0]);
  run(g,1,{slot:2});
  run(g,7);
  Object.assign(g.units[5],{x:920,y:612});
  run(g,1,{fire:true});
  assert.equal(g.units[0].damage,0);
  run(g,12);
  g.units[5].x=865;
  run(g,1,{fire:true});
  assert.equal(g.units[0].damage,58);
});

test('突进受方向、技能间隔、次数和能量约束',()=>{
  const g=field(),u=g.units[0];
  run(g,1,{skill:2});
  assert.equal(u.used,0);
  run(g,1,{skill:0,angle:Math.PI,x:1});
  assert.ok(u.x>900);
  const x=u.x;
  run(g,1,{skill:1,angle:0});
  assert.equal(u.used,1);
  run(g,26);
  run(g,1,{skill:0});
  assert.equal(u.x,x);
  run(g,1,{skill:1});
  assert.ok(u.x<x);
  run(g,26);
  u.energy=Roles.limit;
  run(g,1,{skill:2});
  assert.equal(u.used,7);
  assert.equal(u.energy,0);
  assert.ok(u.haste>g.time);
});

test('丢弃后可回收，接入锁定移动和开火，松开取消，再次操作从零开始',()=>{
  const g=field(),u=g.units[0];
  run(g,1,{drop:true});
  assert.ok(g.dropped && g.carrier===null);
  run(g,20);
  run(g,1,{pick:true});
  assert.equal(g.carrier,0);
  Object.assign(u,{x:g.site.x,y:g.site.y});
  run(g,22,{use:true,x:1,fire:true});
  assert.equal(u.x,g.site.x);
  assert.equal(g.player.mag[0],24);
  assert.ok(g.action.spent>0);
  run(g,1);
  assert.equal(g.action,null);
  run(g,64,{use:true});
  assert.equal(g.link,null);
  run(g,1,{use:true});
  assert.ok(g.link && g.carrier===null && g.phase==='linked');
});

test('防守方不会被电脑选为断开员，玩家可以主动完成断开',()=>{
  const g=field(),u=g.units[0];
  Object.assign(g,{attack:1,link:{x:u.x,y:u.y},carrier:null,phase:'linked',clock:13});
  g.coverRelay();
  assert.notEqual(g.runner,u);
  run(g,5);
  assert.equal(g.action,null);
  run(g,89,{use:true});
  assert.equal(g.runner,u);
  assert.deepEqual(g.score,[0,0]);
  run(g,1,{use:true});
  assert.deepEqual(g.score,[1,0]);
  assert.equal(g.rounds[0].reason,'中继已断开');
  run(g,80);
  assert.ok(g.units[0].manual && g.units[0].hp===100 && g.player.slot===0);
});

test('手动换阵跨半场完整完赛，同种子同输入的结算一致',()=>{
  function play(){
    const g=new Arena.Match(League.fresh(),2,735,false,[0,5,6,7,8],true);
    for (let i=0;i<32000 && g.phase!=='done';i++) {
      g.input={x:Math.sin(i/100),y:g.attack?1:-1,angle:Math.sin(i/300),fire:true,drop:g.tick===15};
      g.step();
      assert.ok(g.units[0].manual);
    }
    assert.ok(g.phase==='done' && g.round>=7);
    return g.rounds;
  }
  assert.deepEqual(play(),play());
});
