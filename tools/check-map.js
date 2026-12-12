'use strict';

// 独立于日常档案的跨档抽样。采样种子与设计阶段用于调试的序列分开。
const assert=require('node:assert/strict');
for (const name of ['port','navigation','league','match']) require('../src/'+name);

const count=Number(process.argv[2] || 200);
assert.ok(Number.isInteger(count) && count>0);
const stats={
  比赛数:count,回合数:0,进攻获胜:0,完成接入:0,交战总秒数:0,
  区域:{A:{回合:0,进攻获胜:0},B:{回合:0,进攻获胜:0}},
  进入房间的回合数:Object.fromEntries(Port.rooms.map(room=>[room.title,0])),
  各房间可走采样数:Object.fromEntries(Port.rooms.map(room=>[room.title,0])),
  结束原因:{}
};
let indoor=0,walkable=0;
for (let x=1;x<Port.width;x+=2) for (let y=1;y<Port.height;y+=2) {
  if (!Nav.free(x,y)) continue;
  walkable++;
  const room=Port.roomAt({x,y});
  if (room) {
    indoor++;
    stats.各房间可走采样数[room.title]++;
  }
}
for (let i=0;i<count;i++) {
  const game=new Arena.Match(League.fresh(),i%5,715091+i*37813);
  const visited=new Set();
  while (game.phase!=='done') {
    game.step();
    if (game.tick%5 || game.phase==='buy') continue;
    for (const u of game.units) {
      if (!u.hp) continue;
      assert.ok(Nav.free(u.x,u.y,10));
      const room=Port.roomAt(u);
      if (!room) continue;
      const key=room.id+game.round;
      if (!visited.has(key)) {
        visited.add(key);
        stats.进入房间的回合数[room.title]++;
      }
    }
  }
  for (const r of game.rounds) {
    const win=Number(r.attack===r.team);
    stats.回合数++;
    stats.进攻获胜+=win;
    stats.完成接入+=Number(r.linked);
    stats.区域[r.site].回合++;
    stats.区域[r.site].进攻获胜+=win;
    stats.交战总秒数+=r.seconds;
    stats.结束原因[r.reason]=(stats.结束原因[r.reason]||0)+1;
  }
}
const percent=(n,total)=>total?(100*n/total).toFixed(2)+'%':'无样本';
stats.室内可走采样数=indoor;
stats.全部可走采样数=walkable;
stats.室内占比=percent(indoor,walkable);
stats.交战总秒数=Number(stats.交战总秒数.toFixed(1));
stats.进攻胜率=percent(stats.进攻获胜,stats.回合数);
for (const site of Object.values(stats.区域)) site.进攻胜率=percent(site.进攻获胜,site.回合);
console.log(JSON.stringify(stats,null,2));
