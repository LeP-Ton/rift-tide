'use strict';

// 复用试玩时的三组种子。可将本文件复制到基线的 tools/ 目录，按相同口径复测。
const assert = require('node:assert/strict');
for (const name of ['port','navigation','league','match']) require('../src/'+name);

const samples = {
  mixed: { count:300, seed:i=>715091+(31000+i)*37813 },
  ladder: { count:250, seed:i=>187122+i*5039 },
  elite: { count:400, seed:i=>930715+i*7919 }
};
const group = process.argv[2];
const sample = samples[group];
assert.ok(sample,'请指定 mixed（五档新档）、ladder（连续天梯）或 elite（精英新档）');
const section = () => ({
  回合:0, 攻胜:0, 进区:0, 未进区攻胜:0, 尝试接入:0, 接入:0, 过晚断开:0,
  全员压制:0, 中继传输完成:0, 中继已断开:0, 守住目标:0
});
const summary = {组别:group, 场数:sample.count, A:section(), B:section(), 赢扣分:0, 输加分:0};
const profiles = League.levels.map(League.fresh);

function observeRound(game) {
  const {round, site, attack} = game;
  const stats = summary[site.name];
  let entered = false, attempted = false, late = false;
  while (game.phase !== 'done' && game.round === round) {
    game.step();
    assert.ok(game.time < 1400,'超时种子 '+game.seed);
    if (game.round !== round) break;
    // 与 check-map.js 使用相同的目标区矩形，排除已阵亡队员。
    if (!entered) entered = game.units.some(u=>u.team===attack && u.hp &&
      Math.abs(u.x-site.x)<178 && Math.abs(u.y-site.y)<158);
    if (game.action && !game.link) attempted = true;
    if (game.link && game.action?.spent === Arena.DT && game.clock < 3.6) late = true;
  }
  const r = game.rounds.at(-1);
  stats.回合++;
  stats.攻胜 += Number(r.team === attack);
  stats.进区 += Number(entered);
  stats.未进区攻胜 += Number(!entered && r.team === attack);
  stats.尝试接入 += Number(attempted);
  stats.接入 += Number(r.linked);
  stats.过晚断开 += Number(late);
  stats[r.reason]++;
}

for (let i=0; i<sample.count; i++) {
  const skill = group==='elite' ? 2 : i%5;
  const profile = group==='ladder' ? profiles[skill] : League.fresh();
  const game = new Arena.Match(profile, skill, sample.seed(i));
  while (game.phase !== 'done') observeRound(game);
  const after = League.settle(profile,game);
  const r = after.recent.at(-1);
  if (r.won && r.change<0) summary.赢扣分++;
  if (!r.won && r.change>0) summary.输加分++;
  if (group==='ladder') profiles[skill] = after;
}
if (group==='ladder') summary.档案 = profiles.map(({rating,games,wins})=>({rating,games,wins}));
console.log(JSON.stringify(summary,null,2));
