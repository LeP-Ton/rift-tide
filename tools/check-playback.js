'use strict';

const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const assert=require('node:assert/strict');

// 只替换隔离测试页的帧时钟，保留实际的对局推进、画布、音效和结算逻辑。
async function check(page) {
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    let seed=1630860450;
    Object.defineProperty(crypto,'getRandomValues',{value(a){a[0]=seed++;return a}});
    const raf=requestAnimationFrame;
    window.requestAnimationFrame=fn=>fn.name==='frame'?(window.tick=fn,1):raf(fn);
  });
  await page.goto(pathToFileURL(resolve(__dirname,'../dist/裂潮行动.html')).href+'?dev=1');
  await page.evaluate(()=>{
    const render=Field.prototype.render;
    Field.prototype.render=function(m,t){
      window.viewTest=this;
      window.gameTest=m;
      render.call(this,m,t);
    };
    window.roomAudio={};
    const output=Acoustics.prototype.output;
    Acoustics.prototype.output=function(unit,view,room){
      const id=room?.title||'室外';
      roomAudio[id]=(roomAudio[id]||0)+1;
      if (this.audio.state!=='running' || !this.echo.buffer.length) throw Error('混响异常');
      return output.call(this,unit,view,room);
    };
    window.tick(0);
  });
  await page.keyboard.press('KeyM');
  await page.waitForSelector('[data-action="sound"].on');
  const result=await page.evaluate(async()=>{
    let ms=0,steps=0,games=0,rounds=0,frames=0,landing=0,raises=0,fade=0;
    const rooms=new Set(),grades=new Set();
    for (let pass=0;pass<7000 && steps*Arena.DT<1200;pass++) {
      if (gameTest.phase==='done') {
        document.querySelector('[data-action=next]').click();
        tick(ms);
      }
      if (pass===150) document.querySelector('[data-speed="8"]').click();
      const old=gameTest.time, round=gameTest.round;
      tick(ms+=pass<150?200:120);
      const passed=Math.round((gameTest.time-old)/Arena.DT);
      if (passed<=0) throw Error('模拟停止 '+gameTest.phase+' '+gameTest.round);
      steps+=passed;
      frames++;
      if (gameTest.phase==='done') {games++;rounds++}
      if (gameTest.round!==round) rounds++;
      if (viewTest.art.failed || viewTest.poses.length!==10) throw Error('渲染异常');
      for (const p of viewTest.poses) {
        const room=Port.roomAt(p.unit);
        if (room && p.unit.hp) rooms.add(room.title);
        if (p.raise>.9) raises++;
        const age=gameTest.time-p.fallen;
        if (p.fallen!==null && age>.6 && age<Actors.bodyLife) landing++;
        const q=Actors.emission(p,viewTest.size,gameTest.time);
        if (!Number.isFinite(q.x+q.y)) throw Error('光效位置异常');
        grades.add(p.unit.grade);
      }
      if (viewTest.scene.roofs.alpha.some(a=>a>0&&a<1)) fade++;
      if (pass%24===0) await new Promise(r=>setTimeout(r,1));
    }
    if (steps*Arena.DT<1200 || rooms.size!==Port.rooms.length || grades.size!==3 ||
        !roomAudio['室外'] || !roomAudio['货运站'] || !landing || !raises || !fade) {
      throw Error('未覆盖预期场景');
    }
    return {
      模式:'离线单文件，浏览器加速推进模拟时钟，前 30 秒一倍速打开音效，随后八倍速',
      模拟秒数:steps*Arena.DT,模拟步数:steps,浏览器抽样帧:frames,完整场数:games,结束回合数:rounds,
      进入室内:[...rooms],装备档位数:grades.size,屋顶过渡采样帧:fade,举起动作人次采样:raises,
      倒地人次采样:landing,音效输出节点按区域:roomAudio
    };
  });
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({...result,页面异常:errors},null,2));
}

async function run() {
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    await check(await browser.newPage({viewport:{width:1440,height:900},offline:true}));
  } finally {
    await browser.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});
