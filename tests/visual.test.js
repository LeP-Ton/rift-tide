'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
for (const name of ['port','navigation','league','match','paint','fall','motion','actors','field','roofs','architecture']) require('../src/'+name);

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
    motion.update(m,Actors.bodyScale);
  }
  for (const [w,h,edge,zoom] of [[1440,900,151.765625,1],[1440,900,151.765625,2.65],[390,844,0,1]]) {
    const {fit}=Field.framing(w,h,edge);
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
  const camera=Object.assign(Object.create(Field.prototype),Field.framing(1440,900,151.765625),{w:1440,zoom:1});
  const {fit,size:k}=camera;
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
      const labels=Actors.layout(live,camera.labelSize,game.carrier,null,true,k,game.time);
      if (labels.some((p,i)=>labels.some((q,j)=>i<j && Math.abs(p.x-q.x)<(p.w+q.w)/2 && Math.abs(p.y-q.y)<20))) labelOverlap++;
    }
    rounds+=game.rounds.length;
    assert.deepEqual(game.rounds,control.rounds);
    assert.deepEqual(League.settle(profile,game),League.settle(profile,control));
    profile=League.settle(profile,game);
  }
  t.diagnostic(JSON.stringify({rounds,steps,samples,before,after,labelOverlap}));
  assert.equal(abilities.size,10);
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
  assert.equal(show(0,[]),Port.rooms.length);
  show(.15,[p]);
  assert.equal(roofs.alpha[1],.5);
  assert.equal(show(.3,[p]),Port.rooms.length-1);
  assert.equal(show(.45,[p],true),0);
  p.unit.hp=0;
  p.fallen=.46;
  assert.equal(show(4,[p]),Port.rooms.length-1);
  assert.equal(show(7,[p],false,0),Port.rooms.length-1);
  assert.equal(show(7.32,[p]),Port.rooms.length);
  assert.equal(roofs.alpha[1],1);
  let time=8;
  for (const room of Port.rooms.filter(r=>r.yard)) {
    const pose=([x,y,w,h])=>{
      const q=Port.point(x+w/2,y+h/2);
      return {id:1,...q,unit:{...q,hp:100}};
    };
    assert.equal(show(++time,[pose(room.yard)]),Port.rooms.length,room.title);
    assert.equal(show(++time,[pose(room.zones[1].box)]),Port.rooms.length-1,room.title);
    assert.equal(show(++time,[pose(room.yard)]),Port.rooms.length,room.title);
  }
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

test('全景、跟随、手动和精瞄共用世界尺寸，窄屏仍保留可读姓名',()=>{
  const field=Object.create(Field.prototype);
  const screens=[[390,844,0],[844,390,0],[1024,768,142.59],[1280,720,144.75],
    [1366,768,145.47],[1440,900,151.77],[1920,1080,202.36],[2560,1440,235.5]];
  const shoulder=Math.max(...Actors.torsoWidths);
  for (const [w,h,edge] of screens) {
    Object.assign(field,{w,h},Field.framing(w,h,edge));
    assert.ok(Port.height*field.fit<h);
    assert.ok(Port.width*field.fit<=w-2*edge);
    for (const zoom of [1,2.65,4.5,.83/field.fit,.83*1.17/field.fit]) {
      field.zoom=zoom;
      const pixels=field.fit*zoom;
      const body=shoulder*field.size*pixels;
      assert.ok(Math.abs(body/pixels-32)<1e-9);
      assert.ok(field.labelSize*pixels>=.71);
      for (const room of Port.rooms) for (const {box:[,,a,b]} of room.entries) {
        assert.ok(Math.max(a,b)*Port.scale*pixels>=2*body);
      }
      for (const [,,a,b,id] of Port.props) {
        if (id==='parasol') assert.ok(Math.min(a,b)*Port.scale*pixels>2*body);
      }
    }
  }
});

function gaitSample() {
  const u={id:0,manual:true,x:500,y:300,angle:-Math.PI/2,hp:100,cooldown:0};
  const m={human:true,time:0,round:1,units:[u]}, motion=new Motion();
  const scale=Actors.bodyScale;
  motion.update(m,scale);
  function step(dx,dy,n=1) {
    for (let i=0;i<n;i++) {
      u.x+=dx;
      u.y+=dy;
      m.time+=Arena.DT;
      motion.update(m,scale);
    }
    return motion.poses[0];
  }
  return {step,u,motion,scale};
}

test('固定朝上瞄准时，八向步伐沿真实位移交替落脚，支撑脚保持在原地',()=>{
  for (let i=0;i<8;i++) {
    const {step,scale}=gaitSample();
    const dx=4.32*Math.cos(i*Math.PI/4),dy=4.32*Math.sin(i*Math.PI/4);
    step(dx,dy,35);
    const previous=[],contacts=[0,0];
    for (let j=0;j<40;j++) {
      const p=step(dx,dy);
      assert.equal(p.angle,-Math.PI/2);
      const legs=[Motion.leg(p,-1),Motion.leg(p,1)];
      assert.ok(legs[1].x-legs[0].x>9);
      assert.ok(legs.some(leg=>leg.lift<1e-6));
      legs.forEach(({x,y,lift},side)=>{
        const a=p.hips+Math.PI/2;
        const sole={x:p.x+scale*(x*Math.cos(a)-y*Math.sin(a)),y:p.y+scale*(x*Math.sin(a)+y*Math.cos(a))};
        if (lift<1e-6 && previous[side]) {
          assert.ok(Nav.dist(sole,previous[side])<.01);
          contacts[side]++;
        }
        previous[side]=lift<1e-6?sole:null;
      });
    }
    assert.ok(contacts.every(n=>n>=10));
  }
});

test('横移有侧跨，斜行转胯，静步与后退步幅更短，急停和突进不空蹬',()=>{
  const stride=(x,y)=>gaitSample().step(x,y,25);
  const front=stride(0,-4.32),back=stride(0,4.32),walk=stride(0,-2.3);
  assert.ok(back.stride<front.stride && walk.stride<front.stride);
  assert.ok(walk.phase<front.phase);
  assert.ok(stride(3,-3).hips>front.hips && stride(-3,-3).hips<front.hips);
  const {step}=gaitSample(),right=step(4.32,0,25);
  assert.ok(Motion.leg(right,1).toe>Motion.leg(front,1).toe);
  const stopped=step(0,0,12);
  assert.ok(stopped.run<.001);
  assert.equal(stopped.phase,right.phase);
  assert.equal(step(85,0).phase,stopped.phase);
});

test('急转准星时上身即时转向，腰胯平滑跟进，插值不写回对局坐标',()=>{
  const {step,u,motion}=gaitSample();
  const before=step(4,0,12);
  u.angle=0;
  const after=step(4,0),pos={x:u.x,y:u.y};
  const mid=motion.sample(.5)[0];
  assert.equal(mid.angle,0);
  assert.ok(before.hips<mid.hips && mid.hips<after.hips && after.hips<0);
  assert.ok(mid.x===pos.x-2 && mid.y===pos.y);
  assert.deepEqual({x:u.x,y:u.y},pos);
});
