'use strict';

const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

async function check(browser, file) {
  const context = await browser.newContext({ viewport:{width:1366,height:768}, offline:true });
  const page = await context.newPage();
  const errors = [], requests = [];
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', req => {
    if (req.url().startsWith('file:') || req.url().startsWith('http')) requests.push(req.url());
  });
  const action = name => page.locator('[data-action="'+name+'"]').first().click();
  const stored = () => page.evaluate(async()=>{
    const key = 'rift-tide:league-v1';
    // 等待已排队的跨页写入完成，仍直接检查持久化结果。
    if (navigator.locks) await navigator.locks.request(key,()=>{});
    return JSON.parse(localStorage.getItem(key));
  });
  await page.goto(pathToFileURL(path.resolve(__dirname,'..',file)).href+'?dev=1');
  await page.waitForSelector('.pilot');
  assert.equal(await page.locator('.pilot').count(),10);
  if (file.startsWith('dist/')) assert.equal(requests.length,1);
  else {
    for (const asset of ['pilots.png','canopies.webp','interiors.webp','prone.webp','props.webp','crew.webp','floors.webp','mist.webp']) {
      assert.ok(requests.some(url=>url.endsWith('/assets/'+asset)),asset);
    }
    assert.ok(!requests.some(url=>url.endsWith('/assets/port.png')));
  }
  await page.keyboard.press('Space');
  assert.equal(await page.textContent('#phase'),'已暂停');
  // 本地文件的画布允许显示但可能禁止读取像素。仅截取地图中央，检查没有停留在空白底色。
  await page.waitForFunction(()=>document.readyState==='complete');
  const center = await page.screenshot({clip:{x:513,y:250,width:340,height:260}});
  assert.ok(center.length>15000);
  await page.keyboard.press('KeyH');
  const roofs=page.locator('[data-action="rooms"]');
  assert.equal(await roofs.getAttribute('aria-pressed'),'true');
  assert.equal((await stored()).openRooms,true);
  await action('rooms');
  assert.equal(await roofs.getAttribute('aria-pressed'),'false');
  await page.keyboard.press('KeyM');
  await page.waitForSelector('[data-action="sound"].on');
  await page.keyboard.press('KeyM');
  await page.waitForSelector('[data-action="sound"]:not(.on)');
  await page.click('[data-id="0"]');
  await page.waitForSelector('#spotlight');
  assert.match(await page.textContent('#spotlight'),/货运站|市政厅/);
  await action('reset');
  assert.ok(await page.isHidden('#spotlight'));
  await action('stats');
  assert.equal(await page.locator('#panel tbody tr').count(),10);
  assert.ok((await page.locator('#panel').boundingBox()).height>300);
  await page.click('#panel [data-action="ladder"]');
  assert.ok(await page.isVisible('.metrics'));
  await page.keyboard.press('Escape');
  await action('settings');
  await page.click('[data-level="4"]');
  await page.check('#routes');
  await page.uncheck('#continuous');
  await action('apply');
  assert.equal((await stored()).skill,4);
  await page.click('[data-id="0"]');
  await page.waitForSelector('#spotlight');
  const assignment=await page.textContent('#spotlight');
  const approaches=await page.evaluate(()=>Object.values(Port.lanes).flat().map(r=>r.title));
  assert.ok(approaches.some(name=>assignment.includes('开局 · '+name)),assignment);
  await action('reset');
  await page.click('[data-speed="8"]');
  await action('next');
  await action('restart');
  assert.equal(await page.textContent('#round'),'第 02 回合');
  await page.keyboard.press('Space');
  for (let i=0;i<13;i++) {
    if ((await stored()).profiles[4].games) break;
    await action('next');
  }
  const first = (await stored()).profiles[4];
  assert.equal(first.games,1);
  assert.equal(first.recent.length,1);
  await action('next');
  await action('rooms');
  assert.equal((await stored()).openRooms,true);
  await page.reload();
  assert.equal(await roofs.getAttribute('aria-pressed'),'true');
  assert.equal((await stored()).profiles[4].rating,first.rating);
  await action('settings');
  await page.click('[data-level="2"]');
  await action('apply');
  assert.equal((await stored()).profiles[2].games,0);
  assert.equal((await stored()).profiles[4].games,1);
  await action('settings');
  await page.click('[data-pick="1"]');
  assert.ok(await page.isDisabled('[data-action="apply"]'));
  await page.click('[data-pick="7"]');
  await action('apply');
  assert.deepEqual((await stored()).squad,[0,2,3,4,7]);
  await action('next');
  await action('restart');
  await page.reload();
  await page.click('#left [data-id="7"]');
  assert.ok(await page.isVisible('#right [data-id="1"]'));
  assert.match(await page.textContent('#spotlight'),/霜序.*冰哨.*寒锁.*霜环/);
  await action('stats');
  assert.match(await page.textContent('tbody:first-of-type'),/霜序/);
  await action('roles');
  assert.match(await page.textContent('#detail'),/霜序/);
  assert.equal(await page.locator('[data-guide]').count(),10);
  for (let i=0;i<10;i++) {
    await page.click('[data-guide="'+i+'"]');
    assert.ok((await page.textContent('#detail .bio')).length>18);
    assert.match(await page.textContent('#detail .counter'),/应对/);
    assert.equal(await page.locator('.ability').count(),4);
  }
  assert.match(await page.textContent('#detail'),/黑潮/);
  assert.equal(await page.locator('.ability').count(),4);
  const folder=path.resolve(__dirname,'../tmp/观战验证');
  require('node:fs').mkdirSync(folder,{recursive:true});
  await page.screenshot({path:path.join(folder,'职业图鉴.png')});
  await page.setViewportSize({width:360,height:780});
  await page.screenshot({path:path.join(folder,'窄屏图鉴.png')});
  await page.keyboard.press('Escape');
  await action('settings');
  await action('defaults');
  await page.screenshot({path:path.join(folder,'窄屏换阵.png')});
  assert.ok(await page.evaluate(()=>document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth));
  await action('apply');
  assert.deepEqual((await stored()).squad,[0,1,2,3,4]);
  assert.deepEqual(errors,[]);
  await context.close();
  console.log('离线加载、屋顶、音效开关、观战操作、设置、结算、刷新和档案隔离通过',file);
}

async function run() {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    await check(browser,'index.html');
    await check(browser,'dist/裂潮行动.html');
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
