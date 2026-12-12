'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
require('../src/league');

const [gameDir, screenDir] = process.argv.slice(2);
if (!gameDir || !screenDir) throw Error('请传入批量模拟结果目录和浏览器观战结果目录');
const preview = process.argv.includes('--preview');
const read = (dir,name) => fs.readFileSync(path.join(dir,name),'utf8');
const info = JSON.parse(read(gameDir,preview?'环境.json':'汇总.json'));
const browser = JSON.parse(read(screenDir,'浏览器.json'));
const lines = read(gameDir,'逐场.csv').trim().split(/\r?\n/);
const columns = lines.shift().split(',');
const data = lines.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[columns[i],i===2 || i===3 ? v : Number(v)])));
const batches = Math.floor(data.length/500);
// 仅对完整的五十场序列做分析，不能把等待中的试次补零。
const games = data.slice(0,batches*500);
const sum = (a,f) => a.reduce((s,v)=>s+f(v),0);
const mean = (a,f) => sum(a,f)/a.length;
const round = x => Math.round(x*100)/100;
const sampleEnd = browser.samples.at(-1);
const live = sampleEnd.archive;
if (!preview) {
  assert.equal(games.length,info.matches);
  assert.equal(games.length,data.length);
  assert.equal(batches,16);
  assert.ok(info.elapsedMs>=1200000 && sampleEnd.elapsedMs>=1200000);
  assert.equal(browser.errors.length,0);
  assert.ok(browser.samples.every(s=>s.speed==='1×' && s.players===10));
}
assert.ok(batches>0);

const seen = new Set();
for (let i=0; i<games.length; i+=2) {
  const a=games[i], b=games[i+1];
  assert.equal(a.模式,'自适应');
  assert.equal(b.模式,'固定');
  assert.equal(b.对手均值,1400);
  assert.equal(a.档位,b.档位);
  assert.equal(a.种子,b.种子);
  assert.equal(a.场次,b.场次);
  assert.equal(a.试次,b.试次);
  assert.ok(!seen.has(a.种子));
  seen.add(a.种子);
  for (const item of [a,b]) {
    assert.equal(item.胜利,Number(item.己分>item.对方分));
    assert.equal(item.回合,item.己分+item.对方分);
    assert.equal(item.匹配前名次,League.rankOf(item.匹配前积分));
    if (item.场次===1) assert.equal(item.匹配前积分,1400);
  }
  if (a.场次===1) {
    assert.equal(a.对手均值,1400);
    assert.equal(a.己分,b.己分);
    assert.equal(a.对方分,b.对方分);
  }
}

function metrics(list) {
  const rounds = sum(list,g=>g.回合);
  return {
    n:list.length, rounds, wins:sum(list,g=>g.胜利), win:round(100*mean(list,g=>g.胜利)),
    avg:round(mean(list,g=>g.对手均值)), err:round(mean(list,g=>Math.abs(g.对手均值-g.预设能力))),
    rating:round(mean(list,g=>g.赛后积分)), rank:round(mean(list,g=>g.匹配前名次)),
    base:round(mean(list,g=>1400+Math.round(.82*(g.匹配前积分-1400)))),
    byRank:round(mean(list,g=>g.排名修正)), byWin:round(mean(list,g=>g.胜率修正)),
    byForm:round(mean(list,g=>g.表现修正)),
    boundary:round(100*mean(list,g=>Number(g.对手均值===800 || g.对手均值===2000))),
    same:round(100*mean(list,g=>Number(Math.abs(g.对手均值-g.预设能力)<=140))),
    attack:round(100*sum(list,g=>g.进攻胜)/rounds), links:sum(list,g=>g.接入),
    cut:sum(list,g=>g.断开), finish:sum(list,g=>g.传输完成), timeout:sum(list,g=>g.守住目标),
    gameSeconds:round(mean(list,g=>g.模拟秒))
  };
}

const adaptive = games.filter(g=>g.模式==='自适应');
const ranges = [[1,10],[11,25],[26,50],[1,50]];
const groups = League.levels.map((name,idx)=>{
  const matches = games.filter(g=>g.档位===name);
  const ability = League.strengths[idx];
  const variety = matches.filter(g=>g.模式==='自适应');
  const seq = Array.from({length:50},(_,i)=>{
    const rows = variety.filter(g=>g.场次===i+1);
    assert.equal(rows.length,batches);
    return round(mean(rows,g=>g.对手均值));
  });
  const first = seq.findIndex((_,i)=> i<=45 && seq.slice(i,i+5).every(v=>Math.abs(v-ability)<=140));
  const phases = ranges.map(([a,b])=>{
    const phase = matches.filter(g=>g.场次>=a && g.场次<=b);
    const active = phase.filter(g=>g.模式==='自适应');
    const control = phase.filter(g=>g.模式==='固定');
    return { active:metrics(active), control:metrics(control) };
  });
  return {name,ability,seq,entry:first<0 ? null : first+1,phases};
});

const stages = ranges.map(([a,b])=>{
  const phase = games.filter(g=>g.场次>=a && g.场次<=b);
  return {active:metrics(phase.filter(g=>g.模式==='自适应')), control:metrics(phase.filter(g=>g.模式==='固定'))};
});
const runs = Array.from({length:batches},(_,i)=>{
  const late = games.filter(g=>g.场次>25 && g.试次===i+1);
  const pairs = League.levels.map(name=>{
    const sub = late.filter(g=>g.档位===name);
    return ['自适应','固定'].map(mode=>metrics(sub.filter(g=>g.模式===mode)));
  });
  return {
    ordered:pairs.every(([a],j)=>j===0 || a.avg>pairs[j-1][0].avg),
    reduced:sum(pairs,([a,b])=>a.err-b.err)<0
  };
});
if (!preview) {
  for (const group of info.groups) {
    const target = groups.find(g=>g.name===group.level).phases[2][group.mode==='自适应'?'active':'control'];
    assert.equal(target.avg,group.last25.meanOpponent);
    assert.equal(target.win,group.last25.winPct);
    assert.equal(target.err,group.last25.meanError);
  }
}
const report = {
  matches:games.length, batches, start:info.start, end:info.end||browser.end, elapsed:info.elapsedMs||0, slow:info.slow||0,
  browser:{elapsed:sampleEnd.elapsedMs,version:browser.browser,errors:browser.errors.length,games:live?.games||0,wins:live?.wins||0,
    rating:live?.rating||1400,samples:browser.samples.length,folder:path.basename(screenDir)},
  groups, stages, all:metrics(games), adjustable:metrics(adaptive),
  ordered:runs.filter(g=>g.ordered).length, reduced:runs.filter(g=>g.reduced).length
};
const file = preview ? path.resolve('tmp','报告预览.html') : path.join(gameDir,'匹配分析.html');
const tpl = read(__dirname,'analysis.html');
fs.writeFileSync(file,tpl.replace('/*分析结果*/null',()=>JSON.stringify(report).replaceAll('<','\\u003c')));
console.log('输出',file,report.matches,'场，总回合',report.all.rounds,'后段逐档递增试次',report.ordered,'误差改善试次',report.reduced);
console.table(groups.map(g=>({档位:g.name,预设:g.ability,首次连续五场接近:g.entry,均值:g.phases[2].active.avg,
  误差:g.phases[2].active.err,自适应胜率:g.phases[2].active.win,固定胜率:g.phases[2].control.win})));
console.log('自适应全程',report.adjustable,'前段',stages[0].active,'后段',stages[2].active);
