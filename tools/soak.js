'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const assert = require('node:assert/strict');
const root = path.join(__dirname,'..');
const modules = ['port','navigation','league','match'];
for (const file of modules) require('../src/'+file);

const quick = process.argv.includes('--quick');
const duration = quick ? 3000 : 1200000;
const interval = 1500;
const total = duration / interval;
const seedBase = 26121201;
const names = ['自适应','固定'];
const nowText = () => new Date().toLocaleString('sv-SE',{ timeZone: 'Asia/Shanghai' });
const stamp = nowText().replace(/\D/g,'');
const dir = path.join(root,quick?'tmp':'reports',stamp+'-模拟');
fs.mkdirSync(dir,{recursive:true});
const write = (file, data) => fs.writeFileSync(path.join(dir,file),JSON.stringify(data,null,2)+'\n');
const log = (file, data) => fs.appendFileSync(path.join(dir,file),data+'\n');
const digest = () => Object.fromEntries(modules.map(file=>[file,createHash('sha256').update(fs.readFileSync(path.join(root,'src',file+'.js'))).digest('hex')]));
const meta = { start: nowText(), seconds:duration/1000, seedBase, node:process.version, sources:digest() };
write('环境.json',meta);
log('逐场.csv','\uFEFF试次,场次,模式,档位,预设能力,种子,匹配前积分,匹配前名次,近期胜场,胜率修正,排名修正,表现修正,对手均值,己分,对方分,胜利,赛后积分,淘汰,阵亡,助攻,回合,进攻胜,接入,断开,传输完成,守住目标,模拟秒');
const groups = [];
for (let skill = 0; skill < 5; skill++) for (const mode of names) groups.push({
  skill,mode,profile:League.fresh(),games:[],reasons:{},bySite:{A:[0,0],B:[0,0]}
});

function sample(g, index) {
  const trial = Math.floor(index/50)+1;
  const order = index%50+1;
  if (order === 1) g.profile = League.fresh();
  // 同一档位的两种模式使用完全相同的种子序列。除队友和对手的选取外，共用全部对局逻辑。
  const seed = (seedBase+index*747796405+g.skill*17088931)>>>0;
  const match = new Arena.Match(g.profile,g.skill,seed,g.mode==='固定');
  let ticks = 0;
  while (match.phase !== 'done') {
    match.step();
    if (++ticks > 35000) throw Error('对局超过时限，种子 '+seed);
    if (ticks%25) continue;
    for (const u of match.units) {
      if (!Nav.free(u.x,u.y,10) || !(u.hp>=0 && u.hp<=100) || !(u.credits>=0 && u.credits<=9000)) {
        throw Error('队员状态异常，种子 '+seed+'，队员 '+u.id+'，步数 '+ticks);
      }
    }
    assert.equal(match.alive[0]+match.alive[1],match.units.filter(u=>u.hp>0).length);
    assert.equal(Number(match.carrier!==null)+Number(!!match.dropped)+Number(!!match.link),1);
  }
  const center = match.units.slice(5).reduce((s,u)=>s+u.value,0)/5;
  assert.equal(center,match.pair.center);
  assert.equal(Math.max(...match.score),7);
  assert.equal(match.rounds.length,match.score[0]+match.score[1]);
  assert.equal(match.units.reduce((s,u)=>s+u.kills-u.deaths,0),0);
  const after = League.settle(g.profile,match);
  const r = after.recent.at(-1), e = match.pair.estimate;
  const rounds = match.rounds.length;
  let attack = 0, linked = 0, cut = 0, transfer = 0, timeout = 0;
  for (const item of match.rounds) {
    g.reasons[item.reason] = (g.reasons[item.reason] || 0)+1;
    g.bySite[item.site][0]++;
    g.bySite[item.site][1] += Number(item.attack===item.team);
    attack += Number(item.attack===item.team);
    linked += Number(item.linked);
    cut += Number(item.reason==='中继已断开');
    transfer += Number(item.reason==='中继传输完成');
    timeout += Number(item.reason==='守住目标');
  }
  const ability = League.strengths[g.skill];
  g.games.push({order,center,won:Number(r.won),err:Math.abs(ability-center),attack,rounds,linked,seconds:match.time});
  const record = [trial,order,g.mode,League.levels[g.skill],ability,seed,g.profile.rating,e.rank,e.won,e.winBonus,e.rankBonus,e.formBonus,
    center,r.left,r.right,Number(r.won),after.rating,r.kills,r.deaths,r.assists,rounds,attack,linked,cut,transfer,timeout,match.time.toFixed(2)];
  g.profile = after;
  return record.join(',');
}

function summarize(games) {
  const n = games.length;
  if (!n) return null;
  const sum = k => games.reduce((s,item)=>s+item[k],0);
  const rounds = sum('rounds');
  const round = x => Math.round(x*100)/100;
  return {games:n, wins:sum('won'),winPct:round(100*sum('won')/n),meanOpponent:round(sum('center')/n),
    meanError:round(sum('err')/n),rounds,attackPct:round(100*sum('attack')/rounds),linked:sum('linked'),seconds:round(sum('seconds'))};
}

function summary() {
  return groups.map(g=>({
    level:League.levels[g.skill],ability:League.strengths[g.skill],mode:g.mode,
    all:summarize(g.games),first10:summarize(g.games.filter(v=>v.order<=10)),
    last25:summarize(g.games.filter(v=>v.order>25)),reasons:g.reasons,bySite:g.bySite
  }));
}

async function run() {
  console.log('开始',meta.start,dir);
  const start = performance.now();
  let batch = 0, slow = 0;
  const intervalLog = quick ? 1 : 40;
  while (batch < total) {
    const wait = batch*interval - (performance.now()-start);
    if (wait > 0) await delay(wait);
    const mark = performance.now();
    const lines = groups.map(g=>sample(g,batch));
    log('逐场.csv',lines.join('\n'));
    if (performance.now()-mark>interval) slow++;
    batch++;
    if (batch%intervalLog===0) {
      const checkpoint = { time:nowText(),elapsed:Math.round((performance.now()-start)/10)/100,matches:batch*groups.length,
        heapMB:Math.round(process.memoryUsage().heapUsed/1048576),slow,stats:summary() };
      log('观测.jsonl',JSON.stringify(checkpoint));
      const detail=quick ? '场，各档短测平均对手实力' : '场，各档后 25 场的平均对手实力';
      console.log('进度',checkpoint.time,checkpoint.matches,detail,
        checkpoint.stats.filter(g=>g.mode==='自适应').map(g=>(quick?g.all:g.last25).meanOpponent));
    }
  }
  while (performance.now()-start < duration) await delay(Math.max(1,duration-(performance.now()-start)));
  const elapsedMs = Math.round(performance.now()-start);
  assert.deepEqual(digest(),meta.sources,'观测期间引擎有变动');
  const result = {...meta,end:nowText(),elapsedMs,slow,matches:batch*groups.length,groups:summary()};
  write('汇总.json',result);
  console.log('完成',result.end,result.elapsedMs,'毫秒，共',result.matches,'场，运行检查通过');
}
run().catch(e=>{
  write('失败.json',{time:nowText(),error:e.stack});
  console.error(e);
  process.exitCode = 1;
});
