'use strict';

// 独立于日常档案的跨档抽样。采样种子与设计阶段用于调试的序列分开。
const assert=require('node:assert/strict');
for (const name of ['port','navigation','league','match']) require('../src/'+name);

const count=Number(process.argv[2] || 200);
const offset=Number(process.argv[3] || 0);
assert.ok(Number.isInteger(count) && count>0 && Number.isInteger(offset) && offset>=0);
const section=()=>({回合:0,进攻获胜:0,穿过前厅内门:0,穿过侧廊内门:0,两门都用:0,进入目标区:0});
// 只记录实际走出原边界的存活队员，按回合去重，不依赖开局的选路名称。
const wingEvents=['西侧扩建带','东侧扩建带','任一扩建带','西北角','东北角','西南角','东南角'];
const stats={
  比赛数:count,样本起始编号:offset,回合数:0,进攻获胜:0,完成接入:0,交战总秒数:0,
  区域:{A:section(),B:section()},
  扩建带到访:Object.fromEntries(wingEvents.map(k=>[k,{任一方:0,进攻方:0,防守方:0}])),
  进入房间的回合数:Object.fromEntries(Port.rooms.map(room=>[room.title,0])),
  各房间可走采样数:Object.fromEntries(Port.rooms.map(room=>[room.title,0])),
  结束原因:{},分路次数:{},预设末段:{A:{},B:{}},
  分档:Object.fromEntries(League.levels.map(name=>[name,{场数:0,A:{回合:0,进攻获胜:0},B:{回合:0,进攻获胜:0}}]))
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
// 经过门洞中线才算使用。沿墙经过、停在前厅或同回合多人过同一门都不重复计数。
function crosses(p,q,[x,y,w,h]) {
  const flat=w>h;
  const mid=flat ? y+h/2 : x+w/2;
  const a=flat?p.y:p.x, b=flat?q.y:q.x;
  if ((a<mid)===(b<mid)) return false;
  const ratio=(mid-a)/(b-a);
  const along=flat ? p.x+(q.x-p.x)*ratio : p.y+(q.y-p.y)*ratio;
  return flat ? along>=x && along<=x+w : along>=y && along<=y+h;
}
const doors={};
for (const [side,id] of [['A','market'],['B','depot']]) {
  const room=Port.rooms.find(r=>r.id===id);
  doors[side]=room.passages.map(({box,side})=>({
    key:side==='S'?'穿过前厅内门':'穿过侧廊内门',box:box.map(n=>n*Port.scale)
  }));
}
const firstContact=[],arrival=[],durations=[];
const formations={A:new Set(),B:new Set()};
const lastStreet=Object.fromEntries(Object.entries(Port.lanes).map(([site,routes])=>
  [site,new Map(routes.map(route=>[route.title,route.exit]))]));
for (let i=offset;i<offset+count;i++) {
  const game=new Arena.Match(League.fresh(),i%5,715091+i*37813);
  const level=stats.分档[League.levels[i%5]];
  level.场数++;
  let round=0,prior,seen,visited;
  while (game.phase!=='done') {
    if (game.round!==round) {
      round=game.round;
      prior=game.units.map(u=>({x:u.x,y:u.y}));
      seen=new Set();
      visited=new Set();
      const lineup=game.units.filter(u=>u.team===game.attack && u.approach);
      if (lineup.length===5) formations[game.site.name].add(lineup.map(u=>u.approach).sort().join('/'));
      for (const u of lineup) {
        const id=game.site.name+' · '+u.approach;
        stats.分路次数[id]=(stats.分路次数[id]||0)+1;
        const end=lastStreet[game.site.name].get(u.approach);
        const assigned=stats.预设末段[game.site.name];
        assigned[end]=(assigned[end]||0)+1;
      }
    }
    const live=game.phase==='live'||game.phase==='linked';
    game.step();
    assert.ok(game.time<1400,'比赛未能正常结束 '+game.seed);
    if (!live) continue;
    const site=stats.区域[game.site.name];
    for (const u of game.units) {
      if (!u.hp) continue;
      const p=prior[u.id];
      for (const {box,key} of doors[game.site.name]) {
        if (!seen.has(key) && crosses(p,u,box)) {
          seen.add(key);
          site[key]++;
          if (seen.has('穿过前厅内门') && seen.has('穿过侧廊内门')) site.两门都用++;
        }
      }
      p.x=u.x;
      p.y=u.y;
      if (u.target && !seen.has('相遇')) {
        firstContact.push(game.age);
        seen.add('相遇');
      }
      if (u.team===game.attack && !seen.has('到达') &&
          Math.abs(u.x-game.site.x)<178 && Math.abs(u.y-game.site.y)<158) {
        arrival.push(game.age);
        site.进入目标区++;
        seen.add('到达');
      }
      if (game.tick%5) continue;
      assert.ok(Nav.free(u.x,u.y,10));
      const side=u.x<400?'西':u.x>Port.width-400?'东':'';
      if (side) {
        const countVisit=key=>{
          const team=u.team===game.attack?'进攻方':'防守方';
          const record=stats.扩建带到访[key];
          if (!seen.has(key)) {seen.add(key);record.任一方++}
          if (!seen.has(key+team)) {seen.add(key+team);record[team]++}
        };
        countVisit(side+'侧扩建带');
        countVisit('任一扩建带');
        if (u.y<500 || u.y>Port.height-400) countVisit(side+(u.y<500?'北角':'南角'));
      }
      const room=Port.roomAt(u);
      if (room && !visited.has(room)) {
        visited.add(room);
        stats.进入房间的回合数[room.title]++;
      }
    }
  }
  for (const r of game.rounds) {
    const win=Number(r.attack===r.team);
    level[r.site].回合++;
    level[r.site].进攻获胜+=win;
    stats.回合数++;
    stats.进攻获胜+=win;
    stats.完成接入+=Number(r.linked);
    stats.区域[r.site].回合++;
    stats.区域[r.site].进攻获胜+=win;
    stats.交战总秒数+=r.seconds;
    durations.push(r.seconds);
    stats.结束原因[r.reason]=(stats.结束原因[r.reason]||0)+1;
  }
}
const [a,b]=Port.sites;
let at=a,length=0;
for (const q of Nav.path(a,b)) {
  length+=Nav.dist(at,q);
  at=q;
}
stats.两区直线距离=+Nav.dist(a,b).toFixed(2);
stats.两区步行最短距离=+length.toFixed(2);
function median(list) {
  if (!list.length) return null;
  list.sort((a,b)=>a-b);
  return +((list[(list.length-1)>>1]+list[list.length>>1])/2).toFixed(2);
}
stats.时间中位数秒={首次相遇:median(firstContact),首次进入目标区:median(arrival),回合:median(durations)};
const percent=(n,total)=>total?(100*n/total).toFixed(2)+'%':'无样本';
stats.室内可走采样数=indoor;
stats.全部可走采样数=walkable;
stats.室内占比=percent(indoor,walkable);
stats.交战总秒数=Number(stats.交战总秒数.toFixed(1));
stats.进攻胜率=percent(stats.进攻获胜,stats.回合数);
for (const [name,site] of Object.entries(stats.区域)) {
  if (formations[name].size) site.不同的五人分路组合数=formations[name].size;
  site.进攻胜率=percent(site.进攻获胜,site.回合);
  site.前厅内门使用率=percent(site.穿过前厅内门,site.回合);
  site.侧廊内门使用率=percent(site.穿过侧廊内门,site.回合);
}
for (const level of Object.values(stats.分档)) {
  for (const side of [level.A,level.B]) side.进攻胜率=percent(side.进攻获胜,side.回合);
}
const {A,B}=stats.区域;
if (A.回合 && B.回合) {
  // 先用原始胜场算差，再四舍五入。正数表示 B 区的进攻胜率较高。
  stats.B减A进攻胜率差百分点=+(100*(B.进攻获胜/B.回合-A.进攻获胜/A.回合)).toFixed(2);
}
console.log(JSON.stringify(stats,null,2));
