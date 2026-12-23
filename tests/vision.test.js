'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
for (const file of ['port','navigation','league','match','vision']) require('../src/'+file);

function street() {
  const g=new Arena.Match(League.fresh(),2,739,false,Arena.defaultSquad,true);
  Object.assign(g,{phase:'live',clock:75});
  const [me,ally,,, ,enemy]=g.units;
  Object.assign(me,{x:1700,y:2010,angle:0});
  Object.assign(ally,{x:1700,y:2010,angle:0});
  Object.assign(enemy,{x:2840,y:2010,angle:Math.PI});
  return {g,me,ally,enemy};
}

function center(g,u) {
  const rays=Vision.polygon(g,u).slice(1);
  assert.ok(rays.every(p=>Number.isFinite(p.x+p.y)));
  return rays.find(p=>Math.abs(p.y-u.y)<1e-6 && p.x>u.x)?.x-u.x;
}

test('玩家与电脑共用无遮挡长街，普通视野和精瞄都能看见并命中原射程外的敌人',()=>{
  for (const aim of [true,false]) {
    const {g,me,ally,enemy}=street();
    g.player.aim=aim;
    assert.equal(Nav.dist(me,enemy),1140);
    assert.ok(center(g,me)>1140 && Player.known(g,enemy));
    ally.ability=0;
    enemy.role=5;
    g.see(ally);
    assert.equal(ally.target,enemy);
    assert.ok(Tactics.canSee(g,enemy,me));
    g.input={aim,fire:true,angle:0};
    Player.advance(g,me);
    assert.ok(me.damage>0);
  }
});

test('视角随朝向旋转，精瞄收窄，队友的目击只在雷达共享，情报失联后不跟踪',()=>{
  const {g,me,ally,enemy}=street();
  Object.assign(me,{x:900,y:580});
  for (const aim of [false,true]) {
    g.player.aim=aim;
    for (let i=0;i<8;i++) {
      me.angle=i*Math.PI/4;
      for (const deg of [-90,-56,-54,-41,-39,0,39,41,54,56,180]) {
        const a=me.angle+deg*Math.PI/180;
        Object.assign(enemy,{x:me.x+Math.cos(a)*90,y:me.y+Math.sin(a)*90});
        assert.equal(Player.known(g,enemy),Math.abs(deg)<(aim?40:55));
      }
    }
  }
  Object.assign(ally,{x:900,y:580,angle:0});
  Object.assign(enemy,{x:990,y:580});
  me.angle=Math.PI;
  assert.ok(!Player.known(g,enemy) && Player.onRadar(g,enemy));
  assert.ok(Player.known(g,enemy,false,ally));
  Tactics.report(g,ally,enemy);
  ally.angle=Math.PI;
  enemy.x+=20;
  assert.ok(!Player.onRadar(g,enemy));
  assert.equal(g.intel[0].get(enemy.id).x,990);
  g.time+=2;
  assert.equal(Tactics.contact(g,me),undefined);
});

test('烟、挡弹屏、幕墙、视野受限和静态墙体同时裁剪亮区和锁定',()=>{
  const {g,me,enemy}=street();
  const check=expected=>{
    assert.ok(!Tactics.canSee(g,me,enemy));
    assert.ok(Math.abs(center(g,me)-expected)<.001);
  };
  g.fields=[{x:2200,y:2010,radius:60}];
  check(440);
  g.fields=[];
  const d=Tactics.deploy(g,enemy,{x:2110,y:2010},'cover',1,5,45);
  check(365);
  Object.assign(d,{kind:'curtain',on:true,nx:1,ny:0});
  check(410);
  d.on=false;
  assert.ok(Tactics.canSee(g,me,enemy));
  me.blind=g.time+1;
  check(115);
  me.blind=0;
  Object.assign(me,{x:1550,y:330});
  Object.assign(enemy,{x:1650,y:330});
  check(64);
});

test('脚步和枪声只引导转身，静步不报点，电脑无法瞬间锁定背后',()=>{
  const {g,ally,enemy}=street();
  Object.assign(enemy,{x:1600,y:2010,quiet:true});
  Tactics.noise(g,enemy,false);
  assert.ok(!ally.heard);
  Tactics.noise(g,enemy,true);
  assert.deepEqual(Object.keys(ally.heard).sort(),['angle','shot','until']);
  Tactics.look(g,ally);
  assert.ok(ally.angle>0 && ally.angle<.5);
  assert.ok(!Tactics.canSee(g,ally,enemy));
  assert.equal(g.intel[0].size,0);
  for (let i=0;i<14;i++) Tactics.look(g,ally);
  assert.ok(Tactics.canSee(g,ally,enemy));
});

test('港区轮廓均为直角，岸外不可走，双方出生位互不通视，分路无孤岛',()=>{
  const points=Port.shore;
  assert.ok(points.length>=40);
  for (let i=0;i<points.length;i++) {
    const [x,y]=points[i], [a,b]=points[(i+1)%points.length], [c,d]=points[(i+2)%points.length];
    assert.ok((a===x)!==(b===y));
    assert.equal(Math.abs((a-x)*(c-a)+(b-y)*(d-b)),0);
  }
  for (const [x,y,w,h] of Port.water) {
    const p=Port.point(x+w/2,y+h/2);
    assert.ok(!Nav.free(p.x,p.y,0));
  }
  for (let i=0;i<5;i++) for (let j=0;j<5;j++) assert.ok(!Nav.clear(Port.spawn(true,i),Port.spawn(false,j)));
  for (const site of Port.sites) for (const lane of Port.lanes[site.name]) {
    let p=Port.spawn(true,2);
    for (const q of [...lane.points.map(v=>Port.point(...v)),site]) {
      assert.equal(Nav.path(p,q).at(-1),q);
      p=q;
    }
  }
});

test('花园圆池的视野、射线与移动共用池沿，方框四角可通行',()=>{
  const {g,me,enemy}=street();
  const [{x,y,radius:r}]=Port.circles;
  Object.assign(me,{x:x-160,y});
  Object.assign(enemy,{x:x+160,y});
  assert.equal(center(g,me),160-r);
  assert.equal(Tactics.canSee(g,me,enemy),false);
  assert.equal(Nav.free(x+r,y,0),false);
  for (const dx of [-1,1]) for (const dy of [-1,1]) {
    const a={x:x+dx*52,y:y+dy*62}, b={x:x+dx*62,y:y+dy*52};
    assert.ok(Nav.free(a.x,a.y,12) && Nav.clear(a,b,12));
    assert.ok(!Nav.clear(a,b,18));
  }
  let p=me;
  for (const q of Nav.path(me,enemy)) {
    assert.ok(Nav.clear(p,q,12));
    p=q;
  }
  assert.equal(p,enemy);
});
