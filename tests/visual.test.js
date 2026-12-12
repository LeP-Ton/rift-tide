'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
for (const name of ['port','navigation','league','match','paint','fall','motion','actors','field','architecture']) require('../src/'+name);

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
    motion.update(m,.64/.4535);
  }
  for (const [w,h,fit,zoom] of [[1440,900,.4535,1],[1440,900,.4535,2.65],[390,844,390/2140,1]]) {
    Object.assign(field,{w,h,fit,zoom,cx:Port.width/2,cy:Port.height/2});
    motion.update(m,field.size);
    field.poses=motion.sample(1);
    field.rects=Actors.layout(field.poses,field.labelSize,m.carrier,null,true,field.size,m.time);
    const at=(x,y)=>field.pick(w/2+(x-field.cx)*fit*zoom,h/2+(y-field.cy)*fit*zoom);
    for (const p of field.poses) assert.equal(at(p.x,p.y),p.id);
    for (const r of field.rects) assert.equal(at(r.x*field.labelSize,r.y*field.labelSize),r.p.id);
    const hidden=Actors.layout(field.poses,field.labelSize,m.carrier,0,false,field.size,m.time);
    assert.ok(hidden.every(r=>r.p.id===0 || r.wide));
  }
});

test('使用首版五个种子分别运行带显示和无显示的新版地图，显示避让不穿墙、不改结算',t=>{
  const history=require('../reports/20261212204606-观战/浏览器.json').samples.at(-1).archive.recent;
  const fit=.9070677570093458/Port.scale, k=.64/fit;
  let profile=League.fresh(), steps=0, rounds=0, samples=0, labelOverlap=0;
  const before=[0,0], after=[0,0], abilities=new Set();
  for (const record of history) {
    const game=new Arena.Match(profile,2,record.seed), motion=new Motion();
    const control=new Arena.Match(profile,2,record.seed);
    while (control.phase!=='done') control.step();
    while (game.phase!=='done') {
      game.step();
      motion.update(game,k);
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
      for (const [i,r] of [34*k*fit,17*k*fit].entries()) {
        if (a<r) before[i]++;
        if (b<r) after[i]++;
      }
      const labels=Actors.layout(live,.895/fit,game.carrier,null,true,k,game.time);
      if (labels.some((p,i)=>labels.some((q,j)=>i<j && Math.abs(p.x-q.x)<(p.w+q.w)/2 && Math.abs(p.y-q.y)<20))) labelOverlap++;
    }
    rounds+=game.rounds.length;
    assert.deepEqual(game.rounds,control.rounds);
    assert.deepEqual(League.settle(profile,game),League.settle(profile,control));
    profile=League.settle(profile,game);
  }
  t.diagnostic(JSON.stringify({rounds,steps,samples,before,after,labelOverlap}));
  assert.equal(abilities.size,5);
  assert.equal(labelOverlap,0);
  assert.ok(after[0]<before[0]*.01);
  assert.equal(after[1],0);
});

test('各屋顶独立淡出、恢复，常显室内和跟随倒地队员均能保持内部可见',()=>{
  const roofs=new Architecture.Roofs();
  const c={save(){},restore(){},fillText(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},
    drawImage(){this.count++}};
  const m={round:1};
  const p={id:0,...Port.spawn(true,0),unit:{...Port.spawn(true,0),hp:100}};
  const show=(t,poses,open=false,focus=null)=>{
    c.count=0;
    roofs.draw(c,m,poses,t,open,focus);
    return c.count;
  };
  assert.equal(show(0,[]),6);
  show(.15,[p]);
  assert.equal(roofs.alpha[1],.5);
  assert.equal(show(.3,[p]),5);
  assert.equal(show(.45,[p],true),0);
  p.unit.hp=0;
  p.fallen=.46;
  assert.equal(show(4,[p]),5);
  assert.equal(show(7,[p],false,0),5);
  assert.equal(show(7.32,[p]),6);
  assert.equal(roofs.alpha[1],1);
});

test('十名队员倒地后双腿保持独立姿势，髋到靴尖的投影约占全身一半',()=>{
  assert.equal(Fall.footprint.length,Arena.names.length);
  for (const [id,name] of Arena.names.entries()) {
    const p=Fall.pose(id,.7);
    const length=Math.max(...p.legs.map(l=>l.toeY-p.hip));
    const share=length/(p.size+length);
    assert.ok(share>=.49 && share<=.53,name+' 腿长占比 '+share);
    assert.ok(Math.abs(p.legs[0].toeY-p.legs[1].toeY)>1,name+' 双脚需错开');
    assert.deepEqual(Fall.pose(id,5),p,name+' 落定后不应漂移');
    for (const foot of p.legs) {
      assert.ok(Fall.footprint[id].some(([x,y])=>x===foot.toeX && y===foot.toeY));
    }
  }
});

test('逐帧检查十种姿势，膝踝投影不超过骨长，交接时双脚不突跳',()=>{
  for (const [id,name] of Arena.names.entries()) {
    let prior=Fall.pose(id,0);
    for (let frame=1;frame<=48;frame++) {
      const p=Fall.pose(id,frame/60);
      for (const [i,l] of p.legs.entries()) {
        assert.ok(Math.hypot(l.kneeX-l.x,l.kneeY-l.hip)<=p.size*.47);
        assert.ok(Math.hypot(l.ankleX-l.kneeX,l.ankleY-l.kneeY)<=p.size*.40);
        const prev=prior.legs[i];
        assert.ok(Math.hypot(l.toeX-prev.toeX,l.toeY-prev.toeY)<3,name+' 第 '+frame+' 帧');
      }
      prior=p;
    }
  }
});
