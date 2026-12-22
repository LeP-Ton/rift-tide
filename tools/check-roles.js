'use strict';

// 用同一工具对比任意两个本地源码版本。实力统一到 1400，保留原有随机调用次序。
const assert = require('node:assert/strict');
const path = require('node:path');
const [mode='full', count='400', source='src', start='0'] = process.argv.slice(2);
for (const name of ['port','navigation','league','match']) require(path.resolve(source,name));
const lineup = League.lineup;
League.lineup = (...args)=>{
  const pair = lineup(...args);
  pair.values.fill(1400);
  return pair;
};
const make = seed=>new Arena.Match(League.fresh(),2,seed);
const n = Number(count), offset = Number(start);
assert.ok(Number.isInteger(n) && n>0 && Number.isInteger(offset) && offset>=0);

function full() {
  const pilots = Arena.names.map(name=>({name,kills:0,deaths:0,damage:0,first:0,casts:[0,0,0],
    used:0,ally:0,selfHeal:0,heal:0,blockedHeal:0,links:0,cuts:0,coast:0,attacks:0,carrier:0}));
  const stats = {n,offset,triggers:0,markedHits:0,slowedHits:0,operatorHelp:0,rounds:0,blue:0,attackWins:0,linked:0,late:0,reasons:{},pilots};
  const probe=globalThis.Roles && require("./role-probes").observe(stats);
  for (let i=offset;i<offset+n;i++) {
    const game = make(137101+7919*i);
    const emit = game.emit.bind(game);
    let first, used;
    probe?.event(game,"round");
    game.emit = (type,e)=>{
      probe?.event(game,type,e);
      if (type==='trigger') stats.triggers++;
      if (type==='beam' && e.hit) {
        const enemy=game.units[e.to];
        if (enemy.marked>0) stats.markedHits++;
        if (enemy.slowed>game.time) stats.slowedHits++;
      }
      if (type==='ability') {
        const p = pilots[e.unit];
        p.casts[e.slot??0]++;
        used.add(e.unit);
        const u=game.units[e.unit], v=game.units[e.to];
        if (v && v!==u && u.team===v.team) {
          p.ally++;
          if (game.action?.id===v.id) stats.operatorHelp++;
        }
        if (e.heal || (e.slot===undefined && u.role===3)) {
          p.heal++;
          if (v===u) p.selfHeal++;
          else if (!Nav.clear(u,v)) p.blockedHeal++;
        }
      }
      if (type==='out' && !first) { first=true; pilots[e.unit].first++; }
      if (type==='link') pilots[e.unit].links++;
      if (type==='win' && e.reason==='中继已断开') pilots[game.runner.id].cuts++;
      emit(type,e);
    };
    while (game.phase!=='done') {
      const round = game.round;
      first=false;
      used=new Set();
      stats.rounds++;
      pilots[game.carrier].carrier++;
      for (const u of game.units) if (u.team===game.attack) {
        pilots[u.id].attacks++;
        if (u.lastApproach.coast) pilots[u.id].coast++;
      }
      while (game.round===round && game.phase!=='done') {
        game.step();
        probe?.step(game);
        if (game.link && game.action?.spent===Arena.DT && game.clock<3.6) stats.late++;
        assert.ok(game.time<1400,'对局超时 '+game.seed);
      }
      for (const id of used) pilots[id].used++;
      const r=game.rounds.at(-1);
      stats.attackWins+=Number(r.team===r.attack);
      stats.linked+=Number(r.linked);
      stats.reasons[r.reason]=(stats.reasons[r.reason]||0)+1;
    }
    stats.blue+=Number(game.score[0]===7);
    for (const u of game.units) for (const key of ['kills','deaths','damage']) pilots[u.id][key]+=u[key];
  }
  return stats;
}

function paired() {
  // 与前次评审相同，每三次交换被测队，三个装备档各一次。保留职业被动和选路。
  const pilots=Arena.names.map(name=>({name,trials:0,normal:0,disabled:0,gain:0,loss:0}));
  for (let i=offset;i<offset+n;i++) {
    const seed=Math.imul(i+314159,2654435761)>>>0;
    const team=Math.floor(i/3)%2, grade=i%3;
    function run(id) {
      const game=make(seed);
      for (const u of game.units) { u.grade=grade; u.shield+=grade ? 20 : 0; }
      if (id!==null) game.units[id].ready=false;
      while (!game.rounds.length) game.step();
      return Number(game.rounds[0].team===team);
    }
    const base=run(null);
    for (let id=team*5;id<team*5+5;id++) {
      const off=run(id), p=pilots[id];
      p.trials++;
      p.normal+=base;
      p.disabled+=off;
      p.gain+=Number(base>off);
      p.loss+=Number(base<off);
    }
  }
  return {n,offset,pilots};
}
// 固定玩家，从其余九人中选四人，覆盖全部 126 套首发阵容。
function teams() {
  const pilots=Arena.names.map(name=>({name,wins:0,kills:0,deaths:0,roundWins:0}));
  const stats={combinations:0,offset,repeats:n,games:0,rounds:0,pilots};
  for (let mask=0;mask<512;mask++) {
    const ids=[0];
    for (let j=1;j<10;j++) if (mask & (1<<(j-1))) ids.push(j);
    if (ids.length!==5) continue;
    stats.combinations++;
    for (let i=offset;i<offset+n;i++) {
      const seed=972901+7919*stats.games+19997*offset;
      const game=new Arena.Match(League.fresh(),2,seed,false,ids);
      while (game.phase!=='done') {
        game.step();
        assert.ok(game.time<1400,'换阵超时 '+seed);
      }
      stats.games++;
      stats.rounds+=game.rounds.length;
      for (const u of game.units) {
        const p=pilots[u.id];
        p.wins+=Number(game.score[u.team]===7);
        p.roundWins+=game.score[u.team];
        p.kills+=u.kills;
        p.deaths+=u.deaths;
      }
    }
  }
  assert.equal(stats.combinations,126);
  return stats;
}
const modes={full,paired,teams,
  timing:()=>require('./role-probes').timing(make,n,offset),
  skills:()=>require('./role-probes').skills(make,n,offset),
  focus:()=>require('./role-probes').skills(make,n,offset,true)
};
assert.ok(Object.hasOwn(modes,mode));
console.log(JSON.stringify(modes[mode](),null,2));
