'use strict';

const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {resolve} = require('node:path');
const {mkdirSync} = require('node:fs');
const output = resolve(__dirname,'../tmp/观战验证');
mkdirSync(output,{recursive:true});

async function check(browser, file) {
  const context = await browser.newContext({offline:true, viewport:{width:1280,height:720}});
  const errors = [];
  const key = 'rift-tide:league-v1';
  async function open(seed) {
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(seed=>{
      Object.defineProperty(crypto,'getRandomValues',{value(a){a[0]=seed++;return a;}});
    },seed);
    await page.goto(pathToFileURL(resolve(__dirname,'..',file)).href+'?dev=1');
    await page.waitForSelector('.pilot');
    return page;
  }
  const stored = p=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  const click = (p,action)=>p.locator('[data-action="'+action+'"]').first().click();
  // 在一轮浏览器任务里完成本场，确保并发测试不被动画帧或自动匹配打断。
  const finish = p=>p.evaluate(()=>{
    for (let i=0;i<13 && !document.querySelector('[data-action=restart]').disabled;i++) {
      document.querySelector('[data-action=next]').click();
    }
  });
  const waitGames = (p,n)=>p.waitForFunction(([k,n])=>JSON.parse(localStorage.getItem(k))?.profiles[3].games===n,[key,n]);
  const p = await open(202238), q = await open(187122);
  await p.bringToFront();
  await click(p,'settings');
  await p.click('[data-level="3"]');
  await p.uncheck('#continuous');
  await p.check('#routes');
  await click(p,'apply');
  await finish(p);
  await waitGames(p,1);
  const first = await stored(p);
  assert.match(await p.textContent('#banner small'),/胜负.*个人表现.*定级/);
  await p.screenshot({path:resolve(output,'结算.png')});
  await q.bringToFront();
  await q.keyboard.press('KeyH');
  await q.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).openRooms,key);
  const after = await stored(q);
  assert.deepEqual(after.profiles,first.profiles);
  assert.equal(after.skill,3);
  assert.equal(after.continuous,false);
  await Promise.all([p.reload(),q.reload()]);
  await Promise.all([finish(p),finish(q)]);
  await waitGames(p,3);
  const saved = (await stored(p)).profiles[3];
  assert.equal(new Set(saved.recent.map(r=>r.seed)).size,3);
  assert.equal(saved.rating,1400+saved.recent.reduce((s,r)=>s+r.change,0));
  await p.bringToFront();
  await p.reload();
  await click(p,'ladder');
  assert.equal(await p.locator('.breakdown').count(),3);
  await p.screenshot({path:resolve(output,'天梯.png')});
  await p.keyboard.press('Escape');
  await p.keyboard.press('Space');
  await p.click('[data-id="0"]');
  for (const width of [320,360,390,430,600]) {
    await p.setViewportSize({width,height:844});
    // 等待视口变化传到画布与合成层，避免截图混入上一种尺寸的内容。
    await p.waitForFunction(w=>document.querySelector('#field').width===w,width);
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const boxes = await p.evaluate(()=>['#spotlight','.stats-button','.control'].map(s=>{
      const node=document.querySelector(s);
      const {left,right,top,bottom}=node.getBoundingClientRect();
      return {left,right,top,bottom,overflow:node.scrollWidth-node.clientWidth};
    }));
    const [card,stats,controls]=boxes;
    assert.ok(boxes.every(b=>b.right<=width && b.left>=0 && b.overflow<=1 && b.bottom<=844),JSON.stringify(boxes));
    assert.ok(card.bottom<=stats.top && card.bottom<=controls.top && controls.right<=stats.left,JSON.stringify(boxes));
    assert.ok(await p.locator('.stats-button').isVisible());
    assert.match(await p.textContent('#spotlight'),/¥\d+.*开局/);
    if (width===390) await p.screenshot({path:resolve(output,'竖屏跟随.png')});
  }
  assert.deepEqual(errors,[]);
  await context.close();
  console.log(file,'旧标签切换室内、两页同时结算、积分明细和五档窄屏检查通过');
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    for (const file of ['index.html','dist/裂潮行动.html']) await check(browser,file);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
