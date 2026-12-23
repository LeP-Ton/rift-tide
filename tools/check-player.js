'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const {mkdirSync}=require('node:fs');
const assert=require('node:assert/strict');
const out=resolve(__dirname,'../tmp/手动验证');
mkdirSync(out,{recursive:true});

async function check(browser) {
  const page=await browser.newPage({viewport:{width:1366,height:768},offline:true});
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message); console.error(e.stack)});
  const shot=name=>page.screenshot({path:out+'/'+name+'.png'});
  const key=page.keyboard,mouse=page.mouse;
  await page.addInitScript(()=>{
    Object.defineProperty(crypto,'getRandomValues',{value(a){a[0]=1630860450;return a}});
  });
  async function load(file,dev=false) {
    await page.goto(pathToFileURL(resolve(__dirname,'..',file)).href+(dev?'?dev=1':''));
    await page.evaluate(()=>{
      const render=Field.prototype.render;
      Field.prototype.render=function(m,t){
        window.g=m;
        window.view=this;
        render.call(this,m,t);
      };
    });
    await page.waitForFunction(()=>window.g && view.poses.length===10,null,{timeout:6000});
  }
  await load('index.html');
  await shot('开局');
  assert.ok(await page.evaluate(()=>g.human && g.time===0 && view.follow===0 && view.poses[5].hidden));
  const y=await page.evaluate(()=>g.units[0].y);
  await key.down('KeyW');
  await page.waitForFunction(y=>g.units[0].y<y-15,y);
  await key.up('KeyW');
  await mouse.move(780,214);
  await mouse.down({button:'right'});
  await mouse.down();
  await page.waitForFunction(()=>g.player.mag[0]<23 && g.player.aim);
  await mouse.up();
  await shot('精瞄');
  await mouse.up({button:'right'});
  await key.press('KeyR');
  await page.waitForFunction(()=>g.player.reload);
  await page.waitForFunction(()=>g.player.mag[0]===24);
  await key.press('Digit2');
  await page.waitForFunction(()=>g.player.slot===1 && g.player.draw<g.time);
  await mouse.click(813,206);
  await page.waitForFunction(()=>g.player.mag[1]===11);
  await key.press('Digit3');
  await page.waitForFunction(()=>g.player.slot===2);
  await key.press('Digit1');
  await key.press('KeyE');
  await page.waitForFunction(()=>g.units[0].used===1 && g.units[0].nextCast<=g.time);
  await key.press('KeyQ');
  await page.waitForFunction(()=>g.units[0].used===3);
  await key.press('KeyT');
  await key.press('KeyN');
  await key.press('Space');
  const t=await page.evaluate(()=>g.time);
  await page.waitForTimeout(200);
  assert.ok(await page.evaluate(t=>g.human && g.time===t && g.round===1,t));
  await key.press('Space');
  await key.press('Tab');
  assert.ok(await page.locator('dialog').isVisible());
  await key.press('Tab');
  await key.press('Escape');
  assert.ok(await page.locator('dialog').isVisible());
  await key.press('Escape');
  console.log('实时时钟键鼠操作通过');
  await load('index.html',true);
  assert.ok(await page.evaluate(()=>!g.human));
  await key.press('Space');
  await key.press('KeyH');
  await page.waitForFunction(()=>view.openRooms);
  await shot('港区全图');
  await key.press('Space');
  await key.press('KeyT');
  assert.ok(await page.evaluate(()=>g.human && g.units[0].manual));
  await key.press('KeyT');
  assert.ok(await page.evaluate(()=>!g.human && !g.units[0].manual));
  assert.deepEqual(errors,[]);
  console.log('开发观战和接管通过');
  // 在独立离线版布置近距离靶场和中继场景，仍通过浏览器事件完成射击和交互。
  await load('dist/裂潮行动.html');
  await mouse.click(870,384);
  await page.waitForFunction(()=>g.player.mag[0]===23);
  await page.evaluate(()=>{
    for (const u of g.units) u.wait=999;
    Object.assign(g.units[0],{x:820,y:612,energy:5});
    Object.assign(g.units[5],{x:1055,y:612});
  });
  await page.waitForFunction(()=>!view.poses[5].hidden && g.units[0].cooldown<=0);
  // 队友能看到目标时，背身玩家只在小地图得到情报，转身后才看见实体和姓名。
  await page.evaluate(()=>Object.assign(g.units[1],{x:885,y:632,angle:0}));
  await mouse.move(500,384);
  await page.waitForFunction(()=>view.poses[5].hidden && Player.onRadar(g,g.units[5]));
  assert.ok(await page.evaluate(()=>!view.rects.some(r=>r.p.id===5)));
  await shot('背身与报点');
  await mouse.move(879,384);
  await page.waitForFunction(()=>!view.poses[5].hidden);
  await shot('转身发现');
  await mouse.down();
  await page.waitForFunction(()=>g.units[0].damage>0);
  await mouse.up();
  await shot('交火');
  // 拉远镜头后，验证普通视野和精瞄都能发现并命中跨越整条街的目标。
  await page.evaluate(()=>{
    Object.assign(g.units[0],{x:1700,y:2010});
    Object.assign(g.units[5],{x:2840,y:2010,hp:100});
  });
  await mouse.wheel(0,630);
  await page.waitForFunction(()=>view.playerZoom<.5 && !view.poses[5].hidden && !g.player.aim);
  await mouse.down({button:'right'});
  await page.waitForFunction(()=>g.player.aim && !view.poses[5].hidden && g.units[0].cooldown<=0);
  await shot('长街远望');
  await mouse.click(1100,384);
  await page.waitForFunction(()=>g.units[5].hp<100);
  await mouse.up({button:'right'});
  await mouse.wheel(0,-900);
  await page.evaluate(()=>Object.assign(g.units[0],{x:820,y:612}));
  console.log('1140 单位长街远望、精瞄命中和滚轮缩放通过');
  await key.press('KeyX');
  await page.waitForFunction(()=>g.units[0].used===4 && !g.units[0].energy);
  await key.press('KeyG');
  await page.waitForFunction(()=>g.dropped && g.time>g.player.dropLock);
  await key.press('KeyF');
  await page.waitForFunction(()=>g.carrier===0);
  await page.evaluate(()=>{
    const u=g.units[0];
    u.x=g.site.x;u.y=g.site.y;
  });
  await page.waitForFunction(()=>document.querySelector('#prompt').textContent.includes('接入中继'));
  assert.ok(await page.evaluate(()=>!g.action));
  await key.down('Digit4');
  await page.waitForFunction(()=>g.action?.spent>.45);
  await key.up('Digit4');
  await page.waitForFunction(()=>!g.action && !g.link);
  await key.down('Digit4');
  await page.waitForFunction(()=>g.action?.spent>1);
  await shot('接入');
  await page.waitForFunction(()=>g.phase==='linked');
  await key.up('Digit4');
  await page.evaluate(()=>g.damage(g.units[5],g.units[0],500));
  await page.waitForFunction(()=>view.follow>0 && g.units[view.follow].team===0);
  const first=await page.evaluate(()=>view.follow);
  await mouse.click(643,351);
  await page.waitForFunction(first=>view.follow!==first && g.units[view.follow].team===0,first);
  await shot('阵亡');
  await page.evaluate(()=>g.finish(1,'测试结束回合'));
  await page.waitForFunction(()=>g.round===2 && view.follow===0 && g.units[0].manual);
  await page.evaluate(()=>{
    g.rounds.length=6;
    g.startRound();
    for (const u of g.units) u.wait=999;
    const me=g.units[0];
    me.x=g.site.x;me.y=g.site.y;
    Object.assign(g,{phase:'linked',link:{...g.site},clock:13,carrier:null});
  });
  await page.waitForFunction(()=>document.querySelector('#prompt').textContent.includes('断开中继'));
  await key.down('Digit4');
  await page.waitForFunction(()=>g.action?.spent>1);
  await shot('断开');
  await page.waitForFunction(()=>g.score[0]===1);
  await key.up('Digit4');
  assert.ok(await page.evaluate(()=>g.rounds.at(-1).reason==='中继已断开'));
  console.log('靶场命中、终结技、丢拾、取消和完成接入、阵亡切换、次回合接管、断开通过');
  await page.route('https://example.invalid/**',route=>route.fulfill({
    path:resolve(__dirname,'../dist/裂潮行动.html'),contentType:'text/html'
  }));
  await page.goto('https://example.invalid/rift-tide/?dev=1');
  await page.waitForSelector('#combat');
  await key.press('KeyT');
  assert.ok(await page.locator('#combat').isVisible());
  assert.ok(!await page.locator('.speeds').isVisible());
  await page.setViewportSize({width:844,height:390});
  await shot('窄屏');
  assert.deepEqual(errors,[]);
  console.log('模拟非本机来源，开发参数无效');

}

// 固定种子和绘制时钟，从实际出生点沿导航线移动，输入只通过网页键鼠事件送入。
async function round(browser) {
  const page=await browser.newPage({viewport:{width:1366,height:768},offline:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    Object.defineProperty(crypto,'getRandomValues',{value(a){a[0]=1630860450;return a}});
    const raf=requestAnimationFrame;
    window.requestAnimationFrame=fn=>fn.name==='frame'?(window.tick=fn,1):raf(fn);
  });
  await page.goto(pathToFileURL(resolve(__dirname,'../index.html')).href);
  await page.evaluate(()=>{
    const render=Field.prototype.render;
    Field.prototype.render=function(m,t){
      window.g=m;
      window.view=this;
      render.call(this,m,t);
    };
    tick(performance.now());
  });
  await page.waitForFunction(()=>!view.art.pending);
  await page.keyboard.down('KeyW');
  const held=new Set(['KeyW']);
  await page.evaluate(()=>window.ms=performance.now());
  let contact=false,fire=false;
  // 门柱拐点只比角色的碰撞半径多留 2 单位。每步更新按键，避免长按越过拐点后反复折返。
  for (let i=0;i<2450;i++) {
    const state=await page.evaluate(()=>{
      tick(ms+=Arena.DT*1000);
      const me=g.units[0],scale=view.fit*view.zoom;
      const enemy=g.parties[1].filter(a=>a.hp && Player.canSee(g,me,a))
        .sort((a,b)=>Nav.dist(me,a)-Nav.dist(me,b))[0];
      const q=Nav.path(me,g.site)[0],dx=q.x-me.x,dy=q.y-me.y;
      const keys=[];
      if (g.carrier===0 && Player.canOperate(g,me)) keys.push('Digit4');
      else if (!g.link && me.hp) {
        if (Math.abs(dx)>2) keys.push(dx>0?'KeyD':'KeyA');
        if (Math.abs(dy)>2) keys.push(dy>0?'KeyS':'KeyW');
      }
      const a=enemy?Math.atan2(enemy.y-me.y,enemy.x-me.x):Math.atan2(dy,dx);
      const r=enemy?Math.min(260,Nav.dist(me,enemy)*scale):185;
      return {keys,mx:view.w/2+r*Math.cos(a),my:view.h/2+r*Math.sin(a),fire:!!(enemy && me.hp),
        kills:me.kills,damage:me.damage,last:g.rounds.at(-1)};
    });
    if (state.last) {
      await page.screenshot({path:out+'/实战结果.png'});
      console.log('出生点至结算',state.last,'淘汰',state.kills,'伤害',state.damage);
      assert.ok(state.damage>0 && state.last.linked);
      assert.deepEqual(errors,[]);
      return;
    }
    if (i===225) await page.screenshot({path:out+'/实战推进.png'});
    if (!contact && state.fire) {
      contact=true;
      await page.screenshot({path:out+'/实战接敌.png'});
    }
    for (const k of held) if (!state.keys.includes(k)) {
      await page.keyboard.up(k);
      held.delete(k);
    }
    for (const k of state.keys) if (!held.has(k)) {
      await page.keyboard.down(k);
      held.add(k);
    }
    await page.mouse.move(state.mx,state.my);
    if (state.fire!==fire) {
      fire=state.fire;
      if (fire) await page.mouse.down();
      else await page.mouse.up();
    }
  }
  assert.fail('超出回合时间');
}

async function touch(browser) {
  const p=await browser.newPage({hasTouch:true,viewport:{width:844,height:390},offline:true});
  await p.goto(pathToFileURL(resolve(__dirname,'../index.html')).href);
  await p.waitForSelector('#touch');
  await p.screenshot({path:out+'/触屏.png'});
  const session=await p.context().newCDPSession(p);
  const send=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
  await send('touchStart',[{x:250,y:210,id:1},{x:550,y:245,id:2}]);
  await send('touchMove',[{x:250,y:160,id:1},{x:590,y:215,id:2}]);
  await p.waitForFunction(()=>Number(document.querySelector('#mag').textContent)<24,null,{timeout:4000});
  await send('touchEnd',[]);
  await p.tap('[data-key=Digit3]');
  await p.waitForFunction(()=>document.querySelector('#mag').textContent==='近战',null,{timeout:4000});
  console.log('浏览器多点触控射击和切刀通过');
}

async function run(){
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    await check(browser);
    await round(browser);
    await touch(browser);
  } finally {
    await browser.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});
