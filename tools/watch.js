'use strict';

// 可选的桌面浏览器持续观测。需要本地可用的 Playwright（浏览器自动化库）和 Chrome。
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
const { setTimeout: delay } = require('node:timers/promises');
const stamp = () => new Date().toLocaleString('sv-SE',{timeZone:'Asia/Shanghai'});

async function watch() {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    const report = { browser:browser.version(), errors:[], samples:[] };
    const dir = path.join(__dirname,'..','reports',stamp().replace(/\D/g,'')+'-观战');
    fs.mkdirSync(dir,{recursive:true});
    const capture = name => page.screenshot({path:path.join(dir,name+'.png')});
    page.on('pageerror',e=>report.errors.push(e.message));
    page.on('console',e=>{ if (e.type()==='error') report.errors.push(e.text()); });
    await page.goto(pathToFileURL(path.join(__dirname,'..','index.html')).href+'?dev=1');
    await page.waitForSelector('.pilot');
    report.start = stamp();
    const start = performance.now();
    console.log('开始观战',report.start,dir);
    await capture('开局');
    for (const sec of [10,...Array.from({length:20},(_,i)=>(i+1)*60)]) {
      while (performance.now()-start < sec*1000) await delay(Math.max(1,sec*1000-(performance.now()-start)));
      const sample = await page.evaluate(()=>{
        const text = id => document.getElementById(id).textContent;
        const data = JSON.parse(localStorage.getItem('rift-tide:league-v1'));
        return { round:text('round'),score:[text('score0'),text('score1')],phase:text('phase'),timer:text('time'),
          speed:document.querySelector('[data-speed].chosen').textContent,players:document.querySelectorAll('.pilot').length,
          archive:data?.profiles[data.skill] || null };
      });
      sample.elapsedMs = Math.round(performance.now()-start);
      report.samples.push(sample);
      report.end = stamp();
      fs.writeFileSync(path.join(dir,'浏览器.json'),JSON.stringify(report,null,2)+'\n');
      console.log(report.end,sample.elapsedMs,sample.round,sample.score.join('比'),sample.phase,'已结算',sample.archive?.games||0);
      if ([10,300,600,900,1200].includes(sec)) await capture('观战-'+sec+'秒');
      if (sample.speed!=='1×' || sample.players!==10 || report.errors.length) throw Error('观战异常 '+report.errors.join(' '));
    }
    console.log('正常结束，共观测',report.samples.at(-1).elapsedMs,'毫秒');
  } finally { await browser.close(); }
}
watch().catch(e=>{ console.error(e); process.exitCode=1; });
