'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
for (const name of ['port','navigation','league','match','paint','motion','actors','field']) require('../src/'+name);

test('保留原始队员头像图集',()=>{
  const original='4364a23c1579476f4891cb216c4739d9e5cef50e30e910c94bb75033e7b3c182';
  const bytes=readFileSync(join(__dirname,'../assets/pilots.png'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),original);
});

test('全景、跟随和窄屏都能按显示位置选择队员及姓名',()=>{
  const m=new Arena.Match(League.fresh(),2,1630860450);
  const field=Object.create(Field.prototype);
  const motion=new Motion();
  while (m.time<10.67) {
    m.step();
    motion.update(m,1/.907);
  }
  for (const [w,h,fit,zoom] of [[1440,900,.907,1],[1440,900,.907,1.76],[390,844,390/1070,1]]) {
    Object.assign(field,{w,h,fit,zoom,cx:600,cy:400});
    motion.update(m,field.size);
    field.poses=motion.sample(1);
    field.rects=Actors.layout(field.poses,field.labelSize,m.carrier,null,true);
    const at=(x,y)=>field.pick(w/2+(x-600)*fit*zoom,h/2+(y-400)*fit*zoom);
    for (const p of field.poses) assert.equal(at(p.x,p.y),p.id);
    for (const r of field.rects) assert.equal(at(r.x*field.labelSize,r.y*field.labelSize),r.p.id);
    const hidden=Actors.layout(field.poses,field.labelSize,m.carrier,0,false);
    assert.ok(hidden.every(r=>r.p.id===0 || r.wide));
  }
});

test('重放首版五场观战记录，显示避让不穿墙、不改结算',t=>{
  const history=require('../reports/20261212204606-观战/浏览器.json').samples.at(-1).archive.recent;
  const fit=.9070677570093458;
  let profile=League.fresh(), steps=0, rounds=0, samples=0, labelOverlap=0;
  const before=[0,0], after=[0,0], abilities=new Set();
  for (const record of history) {
    const game=new Arena.Match(profile,2,record.seed), motion=new Motion();
    while (game.phase!=='done') {
      game.step();
      motion.update(game,1/fit);
      if (game.phase!=='live' && game.phase!=='linked') continue;
      steps++;
      for (const e of game.events) {
        if (e.time!==game.time || e.type!=='ability') continue;
        const u=game.units[e.unit];
        abilities.add(u.role);
        if (u.role===3) assert.equal(game.units[e.to].team,u.team);
      }
      let a=Infinity,b=Infinity;
      const live=motion.poses.filter(p=>p.unit.hp);
      for (let i=0;i<live.length;i++) {
        const p=live[i];
        samples++;
        assert.ok(Nav.dist(p.unit,p)<=35.00001);
        assert.ok(Nav.free(p.x,p.y,8) && Nav.clear(p.unit,p,8));
        for (let j=0;j<i;j++) {
          a=Math.min(a,Nav.dist(p.unit,live[j].unit)*fit);
          b=Math.min(b,Nav.dist(p,live[j])*fit);
        }
      }
      for (const [i,r] of [34,17].entries()) {
        if (a<r) before[i]++;
        if (b<r) after[i]++;
      }
      const labels=Actors.layout(live,1/fit,game.carrier,null,true);
      if (labels.some((p,i)=>labels.some((q,j)=>i<j && Math.abs(p.x-q.x)<(p.w+q.w)/2 && Math.abs(p.y-q.y)<20))) labelOverlap++;
    }
    rounds+=game.rounds.length;
    profile=League.settle(profile,game);
    assert.deepEqual(profile.recent.at(-1),record);
  }
  t.diagnostic(JSON.stringify({rounds,steps,samples,before,after,labelOverlap}));
  assert.equal(abilities.size,5);
  assert.equal(labelOverlap,0);
  assert.ok(after[0]<before[0]*.01);
  assert.equal(after[1],0);
});
