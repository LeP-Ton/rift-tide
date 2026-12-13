'use strict';

// 按回合记录实际站过的网格。仅采样存活队员，单个网格在同一回合不因多人经过而重复。
const assert=require('node:assert/strict');
for (const name of ['port','navigation','league','match']) require('../src/'+name);
const count=Number(process.argv[2] || 100), start=Number(process.argv[3] || 0);
assert.ok(Number.isInteger(count) && count>0 && Number.isInteger(start) && start>=0);
const pitch=40, cols=Math.ceil(Port.width/pitch), rows=Math.ceil(Port.height/pitch);
const counts=()=>Array(cols*rows).fill(0);
const summary={比赛数:count,样本起始编号:start,回合数:0,每格边长:pitch,列数:cols,行数:rows,
  采样间隔秒:5*Arena.DT,任一方:counts(),进攻方:counts(),防守方:counts()};
for (let i=start;i<start+count;i++) {
  const m=new Arena.Match(League.fresh(),i%5,715091+i*37813);
  const seen=new Uint8Array(cols*rows);
  let round=0;
  while (m.phase!=='done') {
    if (round!==m.round) {
      round=m.round;
      summary.回合数++;
      seen.fill(0);
    }
    if ((m.phase==='live'||m.phase==='linked') && m.tick%5===0) {
      for (const u of m.units) {
        if (!u.hp) continue;
        const index=Math.floor(u.y/pitch)*cols+Math.floor(u.x/pitch);
        const side=u.team===m.attack?1:2;
        if (!seen[index]) summary.任一方[index]++;
        if (!(seen[index]&side)) (side===1?summary.进攻方:summary.防守方)[index]++;
        seen[index]|=side;
      }
    }
    m.step();
    assert.ok(m.time<1400);
  }
}
console.log(JSON.stringify(summary));
