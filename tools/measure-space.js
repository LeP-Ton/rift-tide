'use strict';

// 以 1440 × 900 的桌面全景为准。绘制框包含图集留白，不能用作寻路碰撞直径。
for (const name of ['port','navigation','league','match','paint','actors','field']) require('../src/'+name);
const view=Object.assign(Object.create(Field.prototype),Field.framing(1440,900,151.765625),{zoom:1});
const widths=Actors.torsoWidths;
const frame=view.size*widths.reduce((a,b)=>a+b)/widths.length;
const round=n=>Number(n.toFixed(2));
const [a,b]=Port.sites;
function center(side) {
  const p={x:0,y:0};
  for (let i=0;i<5;i++) {
    const q=Port.spawn(side,i);
    p.x+=q.x/5;
    p.y+=q.y/5;
  }
  return p;
}
const attack=center(true), defense=center(false);
let prev=a,distance=0;
for (const q of Nav.path(a,b)) {
  distance+=Nav.dist(prev,q);
  prev=q;
}

// 沿用地图抽样的前 50 场。只记完整的室内停留，避免把倒地和回合结束当作离开房间。
const visits=new Map(Port.rooms.map(r=>[r,[]]));
let rounds=0;
for (let i=0;i<50;i++) {
  const game=new Arena.Match(League.fresh(),i%5,715091+i*37813);
  const current=[];
  while (game.phase!=='done') {
    game.step();
    if (game.phase==='buy') current.length=0;
    if (game.phase!=='live' && game.phase!=='linked') continue;
    for (const u of game.units) {
      const last=current[u.id], room=u.hp?Port.roomAt(u):undefined;
      if (last?.room===room) continue;
      if (last && u.hp) visits.get(last.room).push(game.time-last.entered);
      current[u.id]=room ? {room,entered:game.time} : null;
    }
  }
  rounds+=game.rounds.length;
}
const report={
  场地:[Port.width,Port.height],回合数:rounds,上身平均绘制框宽:round(frame),全景上身像素宽:round(frame*view.fit),
  出生区间距与目标间距比:round(Nav.dist(attack,defense)/Nav.dist(a,b)),
  进攻方到两个目标的平均直线距离与目标间距比:round((Nav.dist(attack,a)+Nav.dist(attack,b))/(2*Nav.dist(a,b))),
  目标间寻路距离:round(distance),各房间:[]
};
for (const [room,records] of visits) {
  const [, ,w,h]=room.box;
  const inside=[w,h].map(v=>(v-2*Port.thickness)*Port.scale);
  records.sort((a,b)=>a-b);
  const mid=Math.floor(records.length/2);
  // 凹形建筑的总宽度和总进深不能相乘当作面积，另列各分区尺寸和露天部分。
  const measure=([,,a,b])=>[a*Port.scale,b*Port.scale];
  const zones=room.zones?.map(z=>({名称:z.title,净宽与进深:measure(z.box)}));
  report.各房间.push({名称:room.title,最大内宽与进深:inside,相对上身宽度:inside.map(n=>round(n/frame)),
    露天退台:room.yard && measure(room.yard),室内分区:zones,
    室内门洞:room.passages.length,完整停留次数:records.length,离开用时中位秒数:round((records[mid]+records[Math.floor((records.length-1)/2)])/2)});
}
console.log(JSON.stringify(report,null,2));
